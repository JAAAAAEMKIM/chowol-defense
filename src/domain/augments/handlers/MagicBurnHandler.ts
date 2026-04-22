import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type MagicBurnEffect = Extract<AugmentEffect, { type: 'magic_burn' }>;

export const MagicBurnHandler: IAugmentHandler<MagicBurnEffect> = {
  type: 'magic_burn',
  applyAttackModifiers(effect: MagicBurnEffect, _augmentId: string, target: AttackModifiers): void {
    target.burnEffect = { dps: effect.dps, duration: effect.duration, spreadable: effect.spreadable };
  },
};
