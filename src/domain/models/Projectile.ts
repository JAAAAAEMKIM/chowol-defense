import type { Lane } from '../interfaces/types';

interface ProjectileBase {
  readonly id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  readonly lane: Lane;
  readonly damage: number;
  bornAtMs: number;
}

export type Projectile =
  | (ProjectileBase & { readonly kind: 'hero_to_enemy'; readonly targetId: string; readonly isCrit: boolean })
  | (ProjectileBase & { readonly kind: 'enemy_to_gate'; readonly fromEnemyId: string });

export type ProjectileKind = Projectile['kind'];
