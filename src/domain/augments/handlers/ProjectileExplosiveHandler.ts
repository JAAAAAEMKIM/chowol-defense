import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type ProjectileExplosiveEffect = Extract<AugmentEffect, { type: 'projectile_explosive' }>;

export const ProjectileExplosiveHandler: IAugmentHandler<ProjectileExplosiveEffect> = {
  type: 'projectile_explosive',
  applyAttackModifiers(effect: ProjectileExplosiveEffect, _augmentId: string, target: AttackModifiers): void {
    target.projectileExplosive = { radius: effect.radius, splashRatio: effect.splashRatio };
  },
};
