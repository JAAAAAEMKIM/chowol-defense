import type { Lane, Position, EnemyType, EnemyBaseStats } from './types';

export interface EnemyTickContext {
  deltaMs: number;
  gateX: number;
}

export type EnemyAction =
  | { type: 'move'; dx: number }
  | { type: 'attack_gate'; damage: number }
  | { type: 'shift_lane'; toLane: Lane }
  | { type: 'berserk_activate'; speedMult: number; atkMult: number }
  | { type: 'spawn_clone'; position: Position; lane: Lane }
  | { type: 'reflect_start'; duration: number }
  | { type: 'reflect_end' }
  | { type: 'create_portal'; position: Position; lane: Lane }
  | { type: 'split'; children: Array<{ type: EnemyType; stats: EnemyBaseStats; lane: Lane; position: Position }> };

export interface IEnemyBehavior {
  /** Called every game tick */
  onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[];
  /** Called when enemy takes damage */
  onDamaged(state: BehaviorState, damage: number): EnemyAction[];
  /** Called when enemy dies */
  onDeath(state: BehaviorState): EnemyAction[];
  /** Optional: returns true if this enemy currently reflects damage back to gate */
  isReflecting?(behaviorData: Record<string, unknown>): boolean;
}

export interface BehaviorState {
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number;
  atk: number;
  atkRange: number;
  position: Position;
  lane: Lane;
  isFrozen: boolean;
  // For tracking internal behavior state
  behaviorData: Record<string, unknown>;
}
