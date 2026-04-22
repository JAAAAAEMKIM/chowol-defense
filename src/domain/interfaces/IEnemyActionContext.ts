import type { Lane, Position, EnemyType, EnemyBaseStats } from './types';

export interface CloneConfig {
  position: Position;
  lane: Lane;
}

export interface ChildConfig {
  type: EnemyType;
  stats: EnemyBaseStats;
  lane: Lane;
  position: Position;
}

/**
 * Action context for Behavior strategies to execute side effects.
 * Each method takes enemyId to identify the actor.
 * GameController provides the concrete implementation.
 */
export interface IEnemyActionContext {
  moveEnemy(enemyId: string, deltaMs: number): void;
  /** Instant gate damage (legacy / internal). For windup-based attacks use beginMeleeAttack. */
  attackGate(enemyId: string, damage: number): void;
  /** GDD §4.7: Start a melee attack with windup. Enemy enters 'attacking' state,
   *  gate damage is applied on the last frame (windup end). Cancelled if enemy is hit. */
  beginMeleeAttack(enemyId: string, damage: number): void;
  /** GDD §4.6: Start a ranged attack with windup. Projectile spawns at windup end
   *  and travels toward the gate at projectileSpeed. Cancelled if enemy is hit. */
  beginRangedAttack(enemyId: string, damage: number, projectileSpeed: number): void;
  shiftLane(enemyId: string, toLane: Lane): void;
  activateBerserk(enemyId: string, speedMult: number, atkMult: number): void;
  spawnClone(enemyId: string, config: CloneConfig): void;
  emitReflectStart(enemyId: string): void;
  emitReflectEnd(enemyId: string): void;
  createPortal(enemyId: string, position: Position, lane: Lane): void;
  splitEnemy(enemyId: string, children: ChildConfig[]): void;
}
