import type { EnemyModel } from '../models/EnemyModel';
import type { Lane } from '../interfaces/types';

export interface DamageContext {
  primaryTarget: { id: string; model: EnemyModel };
  baseDamage: number;
  heroLane: Lane;
  // Callback to get enemies — avoids exposing internal Map structure
  getEnemiesInLane: (lane: Lane) => Iterable<[string, { model: EnemyModel }]>;
  getAllEnemies: () => Iterable<[string, { model: EnemyModel }]>;
  // Callback for kill processing
  onKill: (model: EnemyModel) => void;
  // Events accumulator
  events: Array<{ type: 'enemy_damaged'; enemyId: string; damage: number; isCrit: boolean; remainingHp: number }>;
}

export interface IDamageModifier {
  apply(context: DamageContext): void;
}
