import { LAYOUT, HERO_ATTACK, HERO_CONFIGS } from '../../constants/BalanceConstants';
import { CombatPipeline } from '../../combat/CombatPipeline';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { GameEvent } from '../GameController';
import type { SystemContext } from './SystemContext';
import type { AttackModifiers } from '../AugmentEffectProcessor';
import type { DamageContext } from '../../combat/IDamageModifier';
import type { Lane, EnemyType } from '../../interfaces/types';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';
import type { CloneConfig } from '../../interfaces/IEnemyActionContext';
import type { ProjectileSystem } from './ProjectileSystem';

// Pending hero attack (windup state).
interface PendingHeroAttack {
  targetId: string;
  damage: number;
  isCrit: boolean;
  applyAtMs: number;
  kind: 'melee' | 'ranged';
  lane: Lane;
}

/**
 * HeroCombatSystem owns:
 *  - pendingHeroAttack state
 *  - lastAttackMs state
 *  - tick(ctx): windup resolution + new attack start
 *
 * hero_attack legacy emit is preserved here (R4 removal).
 * processKill + beginDyingFor are invoked via ctx.killEnemy.
 */
export class HeroCombatSystem {
  private pendingHeroAttack: PendingHeroAttack | null = null;
  private lastAttackMs: number = 0;
  private totalDamageDealt: number = 0;

  private readonly projectileSystem: ProjectileSystem;

  // Callbacks wired by GameController
  private _processKillFn!: (enemy: EnemyModel, events: GameEvent[]) => void;
  private _beginDyingForFn!: (id: string, events: GameEvent[], elapsedMs: number) => void;

  constructor(projectileSystem: ProjectileSystem) {
    this.projectileSystem = projectileSystem;
  }

  wireProcessKill(fn: (enemy: EnemyModel, events: GameEvent[]) => void): void {
    this._processKillFn = fn;
  }

  wireBeginDyingFor(fn: (id: string, events: GameEvent[], elapsedMs: number) => void): void {
    this._beginDyingForFn = fn;
  }

  getTotalDamageDealt(): number { return this.totalDamageDealt; }
  resetDamageTracking(): void { this.totalDamageDealt = 0; }
  trackDamage(damage: number): void { this.totalDamageDealt += damage; }

  // ─── Main tick ────────────────────────────────────────────────────────────

  tick(ctx: SystemContext): void {
    // 1) Resolve pending windup if elapsed.
    if (this.pendingHeroAttack && ctx.elapsedMs >= this.pendingHeroAttack.applyAtMs) {
      this._resolvePendingHeroAttack(ctx);
    }

    // 2) Start new windup if cooldown ready.
    const attackInterval = ctx.hero.getAttackInterval();
    if (ctx.elapsedMs - this.lastAttackMs < attackInterval) return;
    if (this.pendingHeroAttack) return;

    const heroLane = ctx.hero.getLane();
    const heroStats = ctx.hero.getStats();
    const heroX = LAYOUT.wallX + LAYOUT.heroXOffset;

    const nearest = this._findNearestTarget(heroLane, heroX, heroStats.range, ctx);
    if (!nearest) return;

    this.lastAttackMs = ctx.elapsedMs;

    const momentumBonus = ctx.augment.getMomentumAtkBonus();
    const effectiveAtk = ctx.hero.getEffectiveAtk() + Math.floor(ctx.hero.getEffectiveAtk() * momentumBonus);

    const result = ctx.combat.calculate({
      atk: effectiveAtk,
      critChance: heroStats.critChance,
      critDamage: heroStats.critDamage,
      targetHpPercent: nearest.model.getHpPercent(),
      momentumStacks: ctx.augment.getBaseMomentumStacks(),
    });

    const attackType = HERO_CONFIGS[ctx.hero.heroType].attackType;
    const kind: 'melee' | 'ranged' = attackType === 'ranged_single' ? 'ranged' : 'melee';

    const windupMs = Math.max(
      HERO_ATTACK.windupMinMs,
      Math.min(HERO_ATTACK.windupMaxMs, Math.floor(attackInterval * HERO_ATTACK.windupRatio)),
    );

    this.pendingHeroAttack = {
      targetId: nearest.id,
      damage: result.damage,
      isCrit: result.isCrit,
      applyAtMs: ctx.elapsedMs + windupMs,
      kind,
      lane: heroLane,
    };

    ctx.events.push({ type: 'hero_attack_windup', targetId: nearest.id, windupMs, kind });
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private _findNearestTarget(
    heroLane: Lane,
    heroX: number,
    range: number,
    ctx: SystemContext,
  ): { id: string; model: EnemyModel } | null {
    let nearest: { id: string; model: EnemyModel } | null = null;
    let nearestDist = Infinity;

    for (const [id, entry] of ctx.laneManager.getEnemiesInLane(heroLane)) {
      const { model } = entry;
      if (!model.isTargetable()) continue;
      const dist = Math.abs(model.getPosition().x - heroX);
      if (dist <= range && dist < nearestDist) {
        nearestDist = dist;
        nearest = { id, model };
      }
    }

    return nearest;
  }

  private _resolvePendingHeroAttack(ctx: SystemContext): void {
    const p = this.pendingHeroAttack;
    if (!p) return;
    this.pendingHeroAttack = null;

    const entry = ctx.laneManager.getAllEnemies().get(p.targetId);
    if (!entry || !entry.model.isTargetable()) return;

    if (p.kind === 'ranged') {
      const heroX = LAYOUT.wallX + LAYOUT.heroXOffset;
      const spawnY = ctx.laneManager.laneY(p.lane) + HERO_ATTACK.handOffsetY;
      const targetPos = entry.model.getPosition();
      const targetBodyY = targetPos.y + HERO_ATTACK.enemyBodyOffsetY;
      const dx = targetPos.x - heroX;
      const dy = targetBodyY - spawnY;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const vx = (dx / dist) * HERO_ATTACK.rangedProjectileSpeed;
      const vy = (dy / dist) * HERO_ATTACK.rangedProjectileSpeed;

      this.projectileSystem.spawnHeroProjectile(
        heroX, spawnY, vx, vy,
        p.damage, p.isCrit, p.lane, p.targetId, ctx.events, ctx,
      );
      return;
    }

    // Melee: apply damage + AoE immediately.
    const nearest = { id: p.targetId, model: entry.model };
    const attackMods = ctx.augment.getAttackModifiers();
    const reflected = this.applyDamageToTarget(nearest, p.damage, p.isCrit, ctx);
    if (reflected) return;

    this.applyAttackAugmentEffects(nearest, attackMods, p.damage, p.lane, ctx);
    this.processTargetReactions(nearest, p.damage, ctx);

    const aoeRadius = ctx.hero.getAoeRadius();
    if (aoeRadius > 0) {
      const primaryX = nearest.model.getPosition().x;
      for (const [otherId, otherEntry] of ctx.laneManager.getEnemiesInLane(p.lane)) {
        if (otherId === nearest.id) continue;
        if (!otherEntry.model.isTargetable()) continue;
        if (Math.abs(otherEntry.model.getPosition().x - primaryX) > aoeRadius) continue;
        otherEntry.model.takeDamage(p.damage);
        this.totalDamageDealt += p.damage;
        ctx.events.push({
          type: 'enemy_damaged', enemyId: otherId, damage: p.damage, isCrit: p.isCrit,
          remainingHp: otherEntry.model.getHp(),
        });
        if (!otherEntry.model.isAlive()) {
          this._processKillFn(otherEntry.model, ctx.events);
          this._beginDyingForFn(otherId, ctx.events, ctx.elapsedMs);
        }
      }
    }

    if (!nearest.model.isAlive()) {
      this._processKillFn(nearest.model, ctx.events);
      this._beginDyingForFn(nearest.id, ctx.events, ctx.elapsedMs);
    }
  }

  applyDamageToTarget(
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
    this.totalDamageDealt += damage;
    ctx.events.push({
      type: 'enemy_damaged',
      enemyId: nearest.id,
      damage,
      isCrit,
      remainingHp: nearest.model.getHp(),
    });
    return false;
  }

  applyAttackAugmentEffects(
    nearest: { id: string; model: EnemyModel },
    attackMods: AttackModifiers,
    baseDamage: number,
    heroLane: Lane,
    ctx: SystemContext,
  ): void {
    const pipeline = CombatPipeline.fromAttackModifiers(attackMods);
    const context: DamageContext = {
      primaryTarget: nearest,
      baseDamage,
      heroLane,
      getEnemiesInLane: (lane) => ctx.laneManager.getEnemiesInLane(lane),
      getAllEnemies: () => ctx.laneManager.getAllEnemies(),
      onKill: (model) => {
        this._processKillFn(model, ctx.events);
        this._beginDyingForFn(model.id, ctx.events, ctx.elapsedMs);
      },
      events: ctx.events as DamageContext['events'],
    };
    pipeline.execute(context);
  }

  processTargetReactions(
    nearest: { id: string; model: EnemyModel },
    damage: number,
    ctx: SystemContext,
  ): void {
    const entry = ctx.laneManager.getAllEnemies().get(nearest.id);
    if (!entry) return;

    const dmgState: BehaviorState = {
      enemyId: nearest.id,
      hp: nearest.model.getHp(),
      maxHp: nearest.model.getMaxHp(),
      speed: nearest.model.getSpeed(),
      baseSpeed: nearest.model.getBaseSpeed(),
      atk: nearest.model.getAtk(),
      atkRange: nearest.model.getAtkRange(),
      position: { ...nearest.model.getPosition() },
      lane: nearest.model.getLane(),
      isFrozen: nearest.model.isFrozen(),
      animState: nearest.model.getAnimState(),
      isDying: nearest.model.isDying(),
    };

    // Build a minimal action context for onDamaged callback
    const actionContext = {
      moveEnemy: () => {},
      attackGate: () => {},
      beginMeleeAttack: () => {},
      beginRangedAttack: () => {},
      shiftLane: (id: string, toLane: Lane) => {
        if (ctx.laneManager.getLaneOfEnemy(id) === null) return;
        ctx.laneManager.moveEnemyToLane(id, toLane);
        ctx.events.push({ type: 'lane_shift', enemyId: id, toLane });
      },
      activateBerserk: (id: string, speedMult: number, atkMult: number) => {
        const e = ctx.laneManager.getAllEnemies().get(id);
        if (e) {
          e.model.applyBerserk(speedMult, atkMult);
          ctx.events.push({ type: 'berserk', enemyId: id });
        }
      },
      spawnClone: (id: string, config: CloneConfig) => {
        const parent = ctx.laneManager.getAllEnemies().get(id);
        if (!parent) return;
        const cloneId = `clone_${id}_${ctx.elapsedMs}`;
        const cloneModel = new EnemyModel({
          id: cloneId, type: 'basic' as EnemyType,
          stats: { hp: 1, speed: parent.model.getSpeed(), atk: 0, atkRange: 0, xp: 0, score: 0 },
          lane: config.lane, position: config.position, isElite: false,
        });
        ctx.laneManager.addEnemy({ id: cloneId, model: cloneModel, behavior: new BasicBehavior() });
        ctx.events.push({ type: 'clone_spawned', parentId: id, cloneId });
      },
      emitReflectStart: (id: string) => { ctx.events.push({ type: 'reflect_start', enemyId: id }); },
      emitReflectEnd: (id: string) => { ctx.events.push({ type: 'reflect_end', enemyId: id }); },
      createPortal: () => {},
      splitEnemy: () => {},
    };

    entry.behavior.onDamaged(dmgState, damage, actionContext);

    if (nearest.model.isAlive() && !nearest.model.isDying()) {
      nearest.model.enterAttacked(ctx.elapsedMs);
    }
  }
}
