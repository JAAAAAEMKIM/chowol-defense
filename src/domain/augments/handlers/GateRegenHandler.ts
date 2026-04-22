import type { IAugmentHandler, PassiveStateDelta } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type GateRegenEffect = Extract<AugmentEffect, { type: 'gate_regen' }>;

export const GateRegenHandler: IAugmentHandler<GateRegenEffect> = {
  type: 'gate_regen',
  getPassiveStateDelta(effect: GateRegenEffect): PassiveStateDelta {
    return { gateRegenPerSec: effect.hpPerSec };
  },
};
