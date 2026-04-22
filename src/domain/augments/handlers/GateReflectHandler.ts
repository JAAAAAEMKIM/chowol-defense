import type { IAugmentHandler, PassiveStateDelta } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type GateReflectEffect = Extract<AugmentEffect, { type: 'gate_reflect' }>;

export const GateReflectHandler: IAugmentHandler<GateReflectEffect> = {
  type: 'gate_reflect',
  getPassiveStateDelta(effect: GateReflectEffect): PassiveStateDelta {
    return { gateReflectRatio: effect.damage };
  },
};
