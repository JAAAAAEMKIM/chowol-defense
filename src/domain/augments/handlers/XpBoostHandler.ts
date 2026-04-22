import type { IAugmentHandler, PassiveStateDelta } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type XpBoostEffect = Extract<AugmentEffect, { type: 'xp_boost' }>;

export const XpBoostHandler: IAugmentHandler<XpBoostEffect> = {
  type: 'xp_boost',
  getPassiveStateDelta(effect: XpBoostEffect): PassiveStateDelta {
    return { xpMultiplier: effect.value };
  },
};
