import { LAYOUT, HERO_ATTACK } from '../../constants/BalanceConstants';
import type { EnemyModel } from '../../models/EnemyModel';
import type { GameEvent } from '../GameController';
import type { SystemContext } from './SystemContext';
import type { AttackModifiers } from '../AugmentEffectProcessor';
import type { Projectile } from '../../models/Projectile';
import type { Lane } from '../../interfaces/types';

// View types for public getters (backward-compat)
interface EnemyProjectileView {
  id: string;
  x: number;
  y: number;
  speed: number;
  damage: number;
  lane: Lane;
  fromEnemyId: string;
}

interface HeroProjectileView {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  isCrit: boolean;
  lane: Lane;
  bornAtMs: number;
}

const PROJECTILE_HIT_RADIUS = 42;
const PROJECTILE_MAX_LIFETIME_MS = 2500;

/**
 * ProjectileSystem owns a single Map<string, Projectile> (kind discriminator).
 *  - tickEnemy(ctx): move enemy_to_gate projectiles, apply gate damage on impact
 *  - tickHero(ctx): move hero_to_enemy projectiles, collide with enemies
 *  - spawnEnemyProjectile / spawnHeroProjectile: spawn helpers
 *  - getEnemyProjectiles / getHeroProjectiles: filtered views (BC)
 */
export class ProjectileSystem {
  private projectiles: Map<string, Projectile> = new Map();
  private nextProjectileId: number = 0;

  // Callbacks wired by GameController (avoid circular deps)
  private _processKillFn!: (enemy: EnemyModel, events: GameEvent[]) => void;
  private _beginDyingForFn!: (id: string, events: GameEvent[], elapsedMs: number) => void;
  private _applyAttackAugmentEffectsFn!: (
    nearest: { id: string; model: EnemyModel },
    attackMods: AttackModifiers,
    baseDamage: number,
    lane: Lane,
    events: GameEvent[],
  ) => void;
  private _processTargetReactionsFn!: (
    nearest: { id: string; model: EnemyModel },
    damage: number,
    events: GameEvent[],
  ) => void;
  private _trackDamageFn: (damage: number) => void = () => {};

  wireProcessKill(fn: (enemy: EnemyModel, events: GameEvent[]) => void): void {
    this._processKillFn = fn;
  }

  wireBeginDyingFor(fn: (id: string, events: GameEvent[], elapsedMs: number) => void): void {
    this._beginDyingForFn = fn;
  }

  wireDamageTracker(fn: (damage: number) => void): void {
    this._trackDamageFn = fn;
  }

  wireApplyAttackAugmentEffects(fn: (
    nearest: { id: string; model: EnemyModel },
    attackMods: AttackModifiers,
    baseDamage: number,
    lane: Lane,
    events: GameEvent[],
  ) => void): void {
    this._applyAttackAugmentEffectsFn = fn;
  }

  wireProcessTargetReactions(fn: (
    nearest: { id: string; model: EnemyModel },
    damage: number,
    events: GameEvent[],
  ) => void): void {
    this._processTargetReactionsFn = fn;
  }

  // ─── Public accessors (filtered views for BC) ─────────────────────────────

  getEnemyProjectiles(): ReadonlyArray<Readonly<EnemyProjectileView>> {
    const result: EnemyProjectileView[] = [];
    for (const p of this.projectiles.values()) {
      if (p.kind === 'enemy_to_gate') {
        result.push({ id: p.id, x: p.x, y: p.y, speed: Math.abs(p.vx), damage: p.damage, lane: p.lane, fromEnemyId: p.fromEnemyId });
      }
    }
    return result;
  }

  getHeroProjectiles(): ReadonlyArray<Readonly<HeroProjectileView>> {
    const result: HeroProjectileView[] = [];
    for (const p of this.projectiles.values()) {
      if (p.kind === 'hero_to_enemy') {
        result.push({ id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, damage: p.damage, isCrit: p.isCrit, lane: p.lane, bornAtMs: p.bornAtMs });
      }
    }
    return result;
  }

  getNextProjectileId(): number {
    return this.nextProjectileId;
  }

  consumeNextProjectileId(): number {
    return this.nextProjectileId++;
  }

  // ─── Spawn helpers ────────────────────────────────────────────────────────

  spawnEnemyProjectile(enemyId: string, damage: number, speed: number, events: GameEvent[], ctx: SystemContext): void {
    const entry = ctx.laneManager.getAllEnemies().get(enemyId);
    if (!entry) return;
    const pos = entry.model.getPosition();
    const lane = entry.model.getLane();
    const pid = `eproj_${this.nextProjectileId++}`;
    const vx = -speed;
    const p: Projectile = {
      id: pid, x: pos.x, y: pos.y, vx, vy: 0,
      lane, damage, bornAtMs: ctx.elapsedMs,
      kind: 'enemy_to_gate', fromEnemyId: enemyId,
    };
    this.projectiles.set(pid, p);
    events.push({
      type: 'projectile_spawned',
      projectileId: pid,
      kind: 'enemy_to_gate',
      x: pos.x, y: pos.y, vx, vy: 0,
      lane, damage,
      fromEnemyId: enemyId,
    });
  }

  /** Spawn a straight-line hero projectile. Called by HeroCombatSystem. */
  spawnHeroProjectile(
    heroX: number,
    spawnY: number,
    vx: number,
    vy: number,
    damage: number,
    isCrit: boolean,
    lane: Lane,
    targetId: string,
    events: GameEvent[],
    ctx: SystemContext,
  ): void {
    const pid = `hproj_${this.nextProjectileId++}`;
    const p: Projectile = {
      id: pid, x: heroX, y: spawnY, vx, vy,
      lane, damage, bornAtMs: ctx.elapsedMs,
      kind: 'hero_to_enemy', targetId, isCrit,
    };
    this.projectiles.set(pid, p);
    events.push({
      type: 'projectile_spawned',
      projectileId: pid,
      kind: 'hero_to_enemy',
      x: heroX, y: spawnY, vx, vy,
      lane, damage,
      targetId, isCrit,
    });
  }

  // ─── Tick methods ─────────────────────────────────────────────────────────

  tickEnemy(ctx: SystemContext): void {
    const toRemove: string[] = [];
    const gateDamageReduction = ctx.augment.getGateDamageReduction();

    for (const [pid, p] of this.projectiles) {
      if (p.kind !== 'enemy_to_gate') continue;
      p.x += (p.vx * ctx.deltaMs) / 1000;
      if (p.x <= LAYOUT.wallX) {
        const dmg = ctx.gate.takeDamage(p.damage, gateDamageReduction);
        if (dmg > 0) {
          ctx.events.push({ type: 'gate_damaged', damage: dmg, remainingHp: ctx.gate.getHp() });
        }
        ctx.events.push({ type: 'projectile_hit_gate', projectileId: pid, damage: dmg });
        toRemove.push(pid);
      } else if (p.x > LAYOUT.width + 100) {
        ctx.events.push({ type: 'projectile_expired', projectileId: pid });
        toRemove.push(pid);
      }
    }
    for (const pid of toRemove) this.projectiles.delete(pid);
  }

  tickHero(ctx: SystemContext): void {
    const toRemove: string[] = [];

    for (const [pid, proj] of this.projectiles) {
      if (proj.kind !== 'hero_to_enemy') continue;
      proj.x += (proj.vx * ctx.deltaMs) / 1000;
      proj.y += (proj.vy * ctx.deltaMs) / 1000;
      const traveledMs = ctx.elapsedMs - proj.bornAtMs;

      const collisionY = proj.y - HERO_ATTACK.enemyBodyOffsetY;
      const hitEntry = ctx.laneManager.findBodyCollision(
        proj.lane,
        proj.x,
        collisionY,
        PROJECTILE_HIT_RADIUS,
        true,
      );
      const hitEnemy: { id: string; model: EnemyModel } | null = hitEntry
        ? { id: hitEntry.id, model: hitEntry.model }
        : null;

      if (hitEnemy) {
        const reflected = this._applyDamageToTarget(hitEnemy, proj.damage, proj.isCrit, ctx);
        if (!reflected) {
          this._applyAttackAugmentEffectsFn(hitEnemy, ctx.augment.getAttackModifiers(), proj.damage, proj.lane, ctx.events);
          this._processTargetReactionsFn(hitEnemy, proj.damage, ctx.events);
          if (!hitEnemy.model.isAlive()) {
            this._processKillFn(hitEnemy.model, ctx.events);
            this._beginDyingForFn(hitEnemy.id, ctx.events, ctx.elapsedMs);
          }
        }
        ctx.events.push({ type: 'projectile_hit_enemy', projectileId: pid, targetId: hitEnemy.id, x: proj.x, y: proj.y, damage: proj.damage });
        toRemove.push(pid);
        continue;
      }

      if (traveledMs > PROJECTILE_MAX_LIFETIME_MS || proj.x < -50 || proj.x > LAYOUT.width + 50) {
        toRemove.push(pid);
      }
    }
    for (const pid of toRemove) this.projectiles.delete(pid);
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private _applyDamageToTarget(
    nearest: { id: string; model: EnemyModel },
    damage: number,
    isCrit: boolean,
    ctx: SystemContext,
  ): boolean {
    const entry = ctx.laneManager.getAllEnemies().get(nearest.id);
    if (entry && entry.behavior.isReflecting?.() === true) {
      // task-005: gate_boost 증강 damage reduction 을 reflector 반사 경로에도 일관 적용.
      const gateDmg = ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction());
      ctx.events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: ctx.gate.getHp() });
      ctx.events.push({ type: 'enemy_damaged', enemyId: nearest.id, damage: 0, isCrit: false, remainingHp: nearest.model.getHp() });
      return true;
    }

    nearest.model.takeDamage(damage);
    this._trackDamageFn(damage);
    ctx.events.push({
      type: 'enemy_damaged',
      enemyId: nearest.id,
      damage,
      isCrit,
      remainingHp: nearest.model.getHp(),
    });
    return false;
  }
}
