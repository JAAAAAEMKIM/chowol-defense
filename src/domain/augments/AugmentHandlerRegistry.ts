import type { IAugmentHandler } from './IAugmentHandler';
import type { AugmentEffect } from '../interfaces/types';
import { XpBoostHandler } from './handlers/XpBoostHandler';
import { CooldownReductionHandler } from './handlers/CooldownReductionHandler';
import { GateRegenHandler } from './handlers/GateRegenHandler';
import { GateReflectHandler } from './handlers/GateReflectHandler';
import { OnKillHandler } from './handlers/OnKillHandler';
import { StatBoostHandler } from './handlers/StatBoostHandler';
import { GateBoostHandler } from './handlers/GateBoostHandler';
import { GateTurretHandler } from './handlers/GateTurretHandler';
import { SecondaryDroneHandler } from './handlers/SecondaryDroneHandler';
import { SecondaryMeleeHandler } from './handlers/SecondaryMeleeHandler';
import { SecondaryMirrorHandler } from './handlers/SecondaryMirrorHandler';
import { AuraHandler } from './handlers/AuraHandler';
import { GateAuraHandler } from './handlers/GateAuraHandler';
import { ProjectileMultiHandler } from './handlers/ProjectileMultiHandler';
import { ProjectilePierceHandler } from './handlers/ProjectilePierceHandler';
import { ProjectileExplosiveHandler } from './handlers/ProjectileExplosiveHandler';
import { ProjectileSplitHandler } from './handlers/ProjectileSplitHandler';
import { MagicChainHandler } from './handlers/MagicChainHandler';
import { MagicBurnHandler } from './handlers/MagicBurnHandler';
import { MagicPeriodicHandler } from './handlers/MagicPeriodicHandler';

const HANDLERS: IAugmentHandler[] = [
  XpBoostHandler,
  CooldownReductionHandler,
  GateRegenHandler,
  GateReflectHandler,
  OnKillHandler,
  StatBoostHandler,
  GateBoostHandler,
  GateTurretHandler,
  SecondaryDroneHandler,
  SecondaryMeleeHandler,
  SecondaryMirrorHandler,
  AuraHandler,
  GateAuraHandler,
  ProjectileMultiHandler,
  ProjectilePierceHandler,
  ProjectileExplosiveHandler,
  ProjectileSplitHandler,
  MagicChainHandler,
  MagicBurnHandler,
  MagicPeriodicHandler,
];

const REGISTRY = new Map<string, IAugmentHandler>(
  HANDLERS.map(h => [h.type, h])
);

export function getAugmentHandler(type: AugmentEffect['type']): IAugmentHandler | undefined {
  return REGISTRY.get(type);
}
