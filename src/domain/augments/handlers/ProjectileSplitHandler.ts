import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type ProjectileSplitEffect = Extract<AugmentEffect, { type: 'projectile_split' }>;

export const ProjectileSplitHandler: IAugmentHandler<ProjectileSplitEffect> = {
  type: 'projectile_split',
  applyAttackModifiers(effect: ProjectileSplitEffect, _augmentId: string, target: AttackModifiers): void {
    target.projectileSplit = { count: effect.splitCount, ratio: effect.splitRatio };
  },
};
