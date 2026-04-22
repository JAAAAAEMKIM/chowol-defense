import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type MagicChainEffect = Extract<AugmentEffect, { type: 'magic_chain' }>;

export const MagicChainHandler: IAugmentHandler<MagicChainEffect> = {
  type: 'magic_chain',
  applyAttackModifiers(effect: MagicChainEffect, _augmentId: string, target: AttackModifiers): void {
    target.chainTargets = { maxTargets: effect.chainCount, damageRatio: effect.chainRatio, chance: effect.chance };
  },
};
