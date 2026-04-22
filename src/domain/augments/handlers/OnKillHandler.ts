import type { IAugmentHandler, PassiveStateDelta } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type OnKillEffect = Extract<AugmentEffect, { type: 'on_kill' }>;

export const OnKillHandler: IAugmentHandler<OnKillEffect> = {
  type: 'on_kill',
  getPassiveStateDelta(effect: OnKillEffect): PassiveStateDelta {
    if (effect.effect === 'atk_stack') {
      return {
        maxMomentumStacks: effect.maxStack,
        momentumValuePerStack: effect.value,
      };
    }
    return {};
  },
};
