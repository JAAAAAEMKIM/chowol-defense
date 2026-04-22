import type { Augment, Position, Lane } from '../interfaces/types';
import type { ProjectileConfig } from '../models/ProjectileModel';
import type { HeroModel } from '../models/HeroModel';
import type { GateModel } from '../models/GateModel';
import { TurretModel } from '../models/TurretModel';
import { AuraModel } from '../models/AuraModel';
import { GroundEffectModel, GroundEffectConfig } from '../models/GroundEffectModel';
import { getAugmentHandler } from '../augments/AugmentHandlerRegistry';
import type { AugmentHandlerContext } from '../augments/IAugmentHandler';

export interface AttackModifiers {
  additionalProjectiles: ProjectileConfig[];
  chainTargets: { maxTargets: number; damageRatio: number; chance: number } | null;
  burnEffect: { dps: number; duration: number; spreadable?: boolean } | null;
  projectilePierce: { count: number; decay: number } | null;
  projectileExplosive: { radius: number; splashRatio: number } | null;
  projectileSplit: { count: number; ratio: number } | null;
  magicPeriodic: { interval: number; effect: string; damage: number }[];
}

export interface TickResult {
  turretAttacks: { turretId: string; damage: number; targetPosition: Position }[];
  gateHeal: number;
  gateReflectDamage: number;
  groundEffectDamage: Map<string, number>;
  auraEffects: { enemyId: string; slow?: number; freeze?: boolean }[];
}

export class AugmentEffectProcessor {
  private augments: Augment[] = [];
  private turrets: TurretModel[] = [];
  private auras: AuraModel[] = [];
  private groundEffects: GroundEffectModel[] = [];
  private baseMomentumStacks: number = 0;
  private augmentMomentumStacks: number = 0;
  private maxMomentumStacks: number = 0;
  private static readonly BASE_MOMENTUM_MAX = 20;
  private momentumValuePerStack: number = 0;
  private xpMultiplier: number = 1;
  private cooldownMultiplier: number = 1;
  private gateRegenPerSec: number = 0;
  private gateReflectRatio: number = 0;
  private statBoosts: Array<{ stat: string; value: number; isPercent: boolean }> = [];
  private gateHpBonus: number = 0;
  private gateDamageReduction: number = 0;
  private rng: () => number = Math.random;

  constructor(rng?: () => number) {
    if (rng) this.rng = rng;
  }

  addAugment(augment: Augment, heroPosition: Position, gatePosition: Position, _heroAtk: number, hero?: HeroModel, gate?: GateModel): void {
    this.augments.push(augment);
    const effect = augment.effect;

    const handler = getAugmentHandler(effect.type);
    if (handler?.onAdd) {
      const ctx: AugmentHandlerContext = {
        augmentId: augment.id,
        hero,
        gate,
        heroPosition,
        gatePosition,
        addTurret: (t) => this.turrets.push(t),
        addAura: (a) => this.auras.push(a),
        rng: this.rng,
      };
      handler.onAdd(effect as never, ctx);
    }

    this.rebuildPassiveState();
  }

  removeAugment(id: string): void {
    const idx = this.augments.findIndex(a => a.id === id);
    if (idx !== -1) this.augments.splice(idx, 1);
    this.turrets = this.turrets.filter(t => !t.id.startsWith(id));
    this.auras = this.auras.filter(a => !a.id.startsWith(id));
    this.groundEffects = this.groundEffects.filter(ge => !ge.id.startsWith(id));
    this.rebuildPassiveState();
  }

  private rebuildPassiveState(): void {
    this.xpMultiplier = 1;
    this.cooldownMultiplier = 1;
    this.gateRegenPerSec = 0;
    this.gateReflectRatio = 0;
    this.statBoosts = [];
    this.gateHpBonus = 0;
    this.gateDamageReduction = 0;
    this.maxMomentumStacks = 0;
    this.momentumValuePerStack = 0;
    this.augmentMomentumStacks = 0;

    for (const augment of this.augments) {
      const handler = getAugmentHandler(augment.effect.type);
      if (!handler?.getPassiveStateDelta) continue;
      const delta = handler.getPassiveStateDelta(augment.effect as never);

      if (delta.xpMultiplier !== undefined) this.xpMultiplier += delta.xpMultiplier;
      if (delta.cooldownReduction !== undefined) this.cooldownMultiplier = Math.max(0, this.cooldownMultiplier - delta.cooldownReduction);
      if (delta.gateRegenPerSec !== undefined) this.gateRegenPerSec += delta.gateRegenPerSec;
      if (delta.gateReflectRatio !== undefined) this.gateReflectRatio += delta.gateReflectRatio;
      if (delta.statBoosts) this.statBoosts.push(...delta.statBoosts);
      if (delta.gateHpBonus !== undefined) this.gateHpBonus += delta.gateHpBonus;
      if (delta.gateDamageReduction !== undefined) this.gateDamageReduction = Math.min(0.9, this.gateDamageReduction + delta.gateDamageReduction);
      if (delta.maxMomentumStacks !== undefined) this.maxMomentumStacks = delta.maxMomentumStacks;
      if (delta.momentumValuePerStack !== undefined) this.momentumValuePerStack = delta.momentumValuePerStack;
    }
  }

  getAttackModifiers(): AttackModifiers {
    const result: AttackModifiers = {
      additionalProjectiles: [],
      chainTargets: null,
      burnEffect: null,
      projectilePierce: null,
      projectileExplosive: null,
      projectileSplit: null,
      magicPeriodic: [],
    };

    for (const aug of this.augments) {
      const handler = getAugmentHandler(aug.effect.type);
      handler?.applyAttackModifiers?.(aug.effect as never, aug.id, result);
    }

    return result;
  }

  tick(
    deltaMs: number,
    currentTimeMs: number,
    enemies: Array<{ id: string; position: Position; lane: Lane }>,
    heroAtk: number,
  ): TickResult {
    const result: TickResult = {
      turretAttacks: [],
      gateHeal: 0,
      gateReflectDamage: 0,
      groundEffectDamage: new Map(),
      auraEffects: [],
    };

    // Gate regen
    result.gateHeal = this.gateRegenPerSec * deltaMs / 1000;

    // Turret attacks — use simple distance check since we have position only (not EnemyModel)
    for (const turret of this.turrets) {
      if (!turret.canAttack(currentTimeMs)) continue;

      let nearestEnemy: { id: string; position: Position; lane: Lane } | null = null;
      let minDist = Infinity;
      const tPos = turret.getPosition();

      for (const enemy of enemies) {
        const dx = enemy.position.x - tPos.x;
        const dy = enemy.position.y - tPos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= turret.getRange() && dist < minDist) {
          minDist = dist;
          nearestEnemy = enemy;
        }
      }

      if (nearestEnemy) {
        turret.onAttack(currentTimeMs);
        result.turretAttacks.push({
          turretId: turret.id,
          damage: turret.getAttackDamage(heroAtk),
          targetPosition: { ...nearestEnemy.position },
        });
      }
    }

    // Ground effects
    const toRemove: GroundEffectModel[] = [];
    for (const ge of this.groundEffects) {
      ge.tick(deltaMs);
      if (ge.isExpired()) {
        toRemove.push(ge);
        continue;
      }
      for (const enemy of enemies) {
        if (ge.isInArea(enemy.position, enemy.lane)) {
          const dmg = ge.getDPS() * deltaMs / 1000;
          if (dmg > 0) {
            const existing = result.groundEffectDamage.get(enemy.id) ?? 0;
            result.groundEffectDamage.set(enemy.id, existing + dmg);
          }
        }
      }
    }
    this.groundEffects = this.groundEffects.filter(ge => !toRemove.includes(ge));

    // Aura effects
    for (const aura of this.auras) {
      for (const enemy of enemies) {
        if (aura.isInRange(enemy.position)) {
          const effect = aura.getEffect();
          const entry: { enemyId: string; slow?: number; freeze?: boolean } = { enemyId: enemy.id };
          if (effect.type === 'slow') entry.slow = effect.value;
          if (effect.type === 'freeze_chance') entry.freeze = this.rng() < effect.value;
          result.auraEffects.push(entry);
        }
      }
    }

    return result;
  }

  onKill(): void {
    this.baseMomentumStacks = Math.min(this.baseMomentumStacks + 1, AugmentEffectProcessor.BASE_MOMENTUM_MAX);
    if (this.maxMomentumStacks > 0) {
      this.augmentMomentumStacks = Math.min(this.augmentMomentumStacks + 1, this.maxMomentumStacks);
    }
  }

  getBaseMomentumStacks(): number {
    return this.baseMomentumStacks;
  }

  getXPMultiplier(): number {
    return this.xpMultiplier;
  }

  getCooldownMultiplier(): number {
    return this.cooldownMultiplier;
  }

  getMomentumAtkBonus(): number {
    return this.augmentMomentumStacks * this.momentumValuePerStack;
  }

  processGateReflect(incomingDamage: number): number {
    return incomingDamage * this.gateReflectRatio;
  }

  addGroundEffect(config: GroundEffectConfig): void {
    this.groundEffects.push(new GroundEffectModel(config));
  }

  getTurretCount(): number {
    return this.turrets.length;
  }

  getAuraCount(): number {
    return this.auras.length;
  }

  getGroundEffectCount(): number {
    return this.groundEffects.length;
  }

  getStatBoosts(): Array<{ stat: string; value: number; isPercent: boolean }> {
    return [...this.statBoosts];
  }

  getGateHpBonus(): number {
    return this.gateHpBonus;
  }

  getGateDamageReduction(): number {
    return this.gateDamageReduction;
  }

  getAuraEffects(enemyPosition: Position): Array<{ slow?: number; freeze?: boolean }> {
    const results: Array<{ slow?: number; freeze?: boolean }> = [];
    for (const aura of this.auras) {
      if (aura.isInRange(enemyPosition)) {
        const effect = aura.getEffect();
        const entry: { slow?: number; freeze?: boolean } = {};
        if (effect.type === 'slow') entry.slow = effect.value;
        if (effect.type === 'freeze_chance') entry.freeze = this.rng() < effect.value;
        results.push(entry);
      }
    }
    return results;
  }

  reset(): void {
    this.augments = [];
    this.turrets = [];
    this.auras = [];
    this.groundEffects = [];
    this.baseMomentumStacks = 0;
    this.augmentMomentumStacks = 0;
    this.maxMomentumStacks = 0;
    this.momentumValuePerStack = 0;
    this.xpMultiplier = 1;
    this.cooldownMultiplier = 1;
    this.gateRegenPerSec = 0;
    this.gateReflectRatio = 0;
    this.statBoosts = [];
    this.gateHpBonus = 0;
    this.gateDamageReduction = 0;
  }
}
