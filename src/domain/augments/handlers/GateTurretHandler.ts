import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { TurretModel } from '../../models/TurretModel';

type GateTurretEffect = Extract<AugmentEffect, { type: 'gate_turret' }>;

export const GateTurretHandler: IAugmentHandler<GateTurretEffect> = {
  type: 'gate_turret',
  onAdd(effect: GateTurretEffect, ctx: AugmentHandlerContext): void {
    const turret = new TurretModel({
      id: `${ctx.augmentId}_turret`,
      position: { x: ctx.gatePosition.x + 20, y: ctx.gatePosition.y },
      damage: effect.damage,
      attackInterval: effect.interval,
      range: 400,
      knockback: effect.knockback,
    });
    ctx.addTurret(turret);
  },
};
