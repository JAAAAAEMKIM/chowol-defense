import type { IAugmentHandler, PassiveStateDelta } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type CooldownReductionEffect = Extract<AugmentEffect, { type: 'cooldown_reduction' }>;

export const CooldownReductionHandler: IAugmentHandler<CooldownReductionEffect> = {
  type: 'cooldown_reduction',
  getPassiveStateDelta(effect: CooldownReductionEffect): PassiveStateDelta {
    return { cooldownReduction: effect.value };
  },
};
