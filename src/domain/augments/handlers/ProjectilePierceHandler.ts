import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type ProjectilePierceEffect = Extract<AugmentEffect, { type: 'projectile_pierce' }>;

export const ProjectilePierceHandler: IAugmentHandler<ProjectilePierceEffect> = {
  type: 'projectile_pierce',
  applyAttackModifiers(effect: ProjectilePierceEffect, _augmentId: string, target: AttackModifiers): void {
    target.projectilePierce = { count: effect.pierceCount, decay: effect.damageDecay };
  },
};
