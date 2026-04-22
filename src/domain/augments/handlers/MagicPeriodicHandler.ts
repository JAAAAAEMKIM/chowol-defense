import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type MagicPeriodicEffect = Extract<AugmentEffect, { type: 'magic_periodic' }>;

export const MagicPeriodicHandler: IAugmentHandler<MagicPeriodicEffect> = {
  type: 'magic_periodic',
  applyAttackModifiers(effect: MagicPeriodicEffect, _augmentId: string, target: AttackModifiers): void {
    target.magicPeriodic.push({ interval: effect.interval, effect: effect.effect, damage: effect.damage });
  },
};
