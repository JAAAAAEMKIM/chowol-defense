import type { IAugmentHandler } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

type ProjectileMultiEffect = Extract<AugmentEffect, { type: 'projectile_multi' }>;

export const ProjectileMultiHandler: IAugmentHandler<ProjectileMultiEffect> = {
  type: 'projectile_multi',
  applyAttackModifiers(effect: ProjectileMultiEffect, augmentId: string, target: AttackModifiers): void {
    for (let i = 0; i < effect.count; i++) {
      target.additionalProjectiles.push({
        id: `${augmentId}_multi_${i}`,
        position: { x: 0, y: 0 },
        targetPosition: { x: 100, y: 0 },
        speed: 400,
        damage: effect.damageRatio,
        isCrit: false,
        lane: 'mid',
      });
    }
  },
};
