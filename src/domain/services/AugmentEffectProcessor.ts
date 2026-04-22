import type { Augment, Position, Lane } from '../interfaces/types';
import type { ProjectileConfig } from '../models/ProjectileModel';
import type { HeroModel } from '../models/HeroModel';
import type { GateModel } from '../models/GateModel';
import { TurretModel } from '../models/TurretModel';
import { AuraModel } from '../models/AuraModel';
import { GroundEffectModel, GroundEffectConfig } from '../models/GroundEffectModel';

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

    switch (effect.type) {
      case 'xp_boost':
        this.xpMultiplier += effect.value;
        break;

      case 'cooldown_reduction':
        this.cooldownMultiplier = Math.max(0, this.cooldownMultiplier - effect.value);
        break;

      case 'gate_regen':
        this.gateRegenPerSec += effect.hpPerSec;
        break;

      case 'gate_reflect':
        this.gateReflectRatio += effect.damage;
        break;

      case 'gate_turret': {
        const turret = new TurretModel({
          id: `${augment.id}_turret`,
          position: { x: gatePosition.x + 20, y: gatePosition.y },
          damage: effect.damage,
          attackInterval: effect.interval,
          range: 400,
          knockback: effect.knockback,
        });
        this.turrets.push(turret);
        break;
      }

      case 'secondary_drone': {
        for (let i = 0; i < effect.count; i++) {
          const drone = new TurretModel({
            id: `${augment.id}_drone_${i}`,
            position: { ...heroPosition },
            damage: effect.damage,
            attackInterval: effect.interval,
            range: 300,
            followTarget: { ...heroPosition },
          });
          this.turrets.push(drone);
        }
        break;
      }

      case 'secondary_melee': {
        for (let i = 0; i < effect.count; i++) {
          const melee = new TurretModel({
            id: `${augment.id}_melee_${i}`,
            position: { ...heroPosition },
            damage: effect.damage,
            attackInterval: effect.interval ?? 1000,
            range: effect.range,
            followTarget: { ...heroPosition },
          });
          this.turrets.push(melee);
        }
        break;
      }

      case 'secondary_mirror': {
        const mirror = new TurretModel({
          id: `${augment.id}_mirror`,
          position: { ...heroPosition },
          damage: effect.damageRatio,
          attackInterval: Math.round(1000 / effect.atkSpeedRatio),
          range: 400,
          followTarget: { ...heroPosition },
        });
        this.turrets.push(mirror);
        break;
      }

      case 'aura': {
        const aura = new AuraModel({
          id: `${augment.id}_aura`,
          center: { ...heroPosition },
          radius: 150,
          effectType: effect.effect,
          value: effect.value,
        });
        this.auras.push(aura);
        break;
      }

      case 'gate_aura': {
        const gateAura = new AuraModel({
          id: `${augment.id}_gate_aura`,
          center: { ...gatePosition },
          radius: effect.range,
          effectType: effect.effect,
          value: effect.value,
          interval: effect.interval,
        });
        this.auras.push(gateAura);
        break;
      }

      case 'on_kill':
        if (effect.effect === 'atk_stack') {
          this.maxMomentumStacks = effect.maxStack;
          this.momentumValuePerStack = effect.value;
        }
        break;

      case 'stat_boost':
        this.statBoosts.push({ stat: effect.stat, value: effect.value, isPercent: effect.isPercent });
        if (effect.cooldownReduction) {
          this.cooldownMultiplier = Math.max(0, this.cooldownMultiplier - effect.cooldownReduction);
        }
        // Apply stat boost directly to hero if provided
        if (hero) {
          hero.applyStat(effect.stat, effect.value, effect.isPercent);
        }
        break;

      case 'gate_boost':
        this.gateHpBonus += effect.value;
        if (effect.damageReduction) {
          this.gateDamageReduction = Math.min(0.9, this.gateDamageReduction + effect.damageReduction);
        }
        // Apply gate boost directly if gate provided
        if (gate) {
          gate.addMaxHp(effect.value);
        }
        break;

      default:
        break;
    }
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
      const effect = augment.effect;
      switch (effect.type) {
        case 'xp_boost':
          this.xpMultiplier += effect.value;
          break;
        case 'cooldown_reduction':
          this.cooldownMultiplier = Math.max(0, this.cooldownMultiplier - effect.value);
          break;
        case 'gate_regen':
          this.gateRegenPerSec += effect.hpPerSec;
          break;
        case 'gate_reflect':
          this.gateReflectRatio += effect.damage;
          break;
        case 'on_kill':
          if (effect.effect === 'atk_stack') {
            this.maxMomentumStacks = effect.maxStack;
            this.momentumValuePerStack = effect.value;
          }
          break;
        case 'stat_boost':
          this.statBoosts.push({ stat: effect.stat, value: effect.value, isPercent: effect.isPercent });
          if (effect.cooldownReduction) {
            this.cooldownMultiplier = Math.max(0, this.cooldownMultiplier - effect.cooldownReduction);
          }
          break;
        case 'gate_boost':
          this.gateHpBonus += effect.value;
          if (effect.damageReduction) {
            this.gateDamageReduction = Math.min(0.9, this.gateDamageReduction + effect.damageReduction);
          }
          break;
      }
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
      const effect = aug.effect;
      switch (effect.type) {
        case 'projectile_multi': {
          for (let i = 0; i < effect.count; i++) {
            result.additionalProjectiles.push({
              id: `${aug.id}_multi_${i}`,
              position: { x: 0, y: 0 },
              targetPosition: { x: 100, y: 0 },
              speed: 400,
              damage: effect.damageRatio,
              isCrit: false,
              lane: 'mid',
            });
          }
          break;
        }
        case 'projectile_pierce':
          result.projectilePierce = { count: effect.pierceCount, decay: effect.damageDecay };
          break;
        case 'projectile_explosive':
          result.projectileExplosive = { radius: effect.radius, splashRatio: effect.splashRatio };
          break;
        case 'projectile_split':
          result.projectileSplit = { count: effect.splitCount, ratio: effect.splitRatio };
          break;
        case 'magic_chain':
          result.chainTargets = { maxTargets: effect.chainCount, damageRatio: effect.chainRatio, chance: effect.chance };
          break;
        case 'magic_burn':
          result.burnEffect = { dps: effect.dps, duration: effect.duration, spreadable: effect.spreadable };
          break;
        case 'magic_periodic':
          result.magicPeriodic.push({ interval: effect.interval, effect: effect.effect, damage: effect.damage });
          break;
      }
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
