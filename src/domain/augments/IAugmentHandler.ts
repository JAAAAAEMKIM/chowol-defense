import type { AugmentEffect, Position } from '../interfaces/types';
import type { HeroModel } from '../models/HeroModel';
import type { GateModel } from '../models/GateModel';
import { TurretModel } from '../models/TurretModel';
import { AuraModel } from '../models/AuraModel';
import type { AttackModifiers } from '../services/AugmentEffectProcessor';

/** Passive state delta returned by handlers during rebuild. */
export interface PassiveStateDelta {
  xpMultiplier?: number;
  cooldownReduction?: number;
  gateRegenPerSec?: number;
  gateReflectRatio?: number;
  statBoosts?: { stat: string; value: number; isPercent: boolean }[];
  gateHpBonus?: number;
  gateDamageReduction?: number;
  maxMomentumStacks?: number;
  momentumValuePerStack?: number;
}

/** Shared context passed to handlers for side-effect creation. */
export interface AugmentHandlerContext {
  augmentId: string;
  hero?: HeroModel;
  gate?: GateModel;
  heroPosition: Position;
  gatePosition: Position;
  addTurret(turret: TurretModel): void;
  addAura(aura: AuraModel): void;
  rng: () => number;
}

/**
 * Handler for a specific AugmentEffect type.
 */
export interface IAugmentHandler<T extends AugmentEffect = AugmentEffect> {
  readonly type: T['type'];
  /** Called when augment is added; perform side effects (create turrets, apply to hero/gate). */
  onAdd?(effect: T, ctx: AugmentHandlerContext): void;
  /** Delta to accumulate into passive state during rebuild. */
  getPassiveStateDelta?(effect: T): PassiveStateDelta;
  /** Merge into attack modifiers (called per augment in getAttackModifiers). */
  applyAttackModifiers?(effect: T, augmentId: string, target: AttackModifiers): void;
}
