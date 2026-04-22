import type { Lane, Position, EnemyAnimState } from './types';
import type { IEnemyActionContext } from './IEnemyActionContext';

export interface EnemyTickContext {
  deltaMs: number;
  gateX: number;
}

export interface IEnemyBehavior {
  /** Called every game tick (only while state === 'walking') */
  onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void;
  /** Called when enemy takes damage (even in attacking/attacked states) */
  onDamaged(state: BehaviorState, damage: number, actions: IEnemyActionContext): void;
  /** Called when enemy HP drops to 0 — fires BEFORE dying state is entered */
  onDeath(state: BehaviorState, actions: IEnemyActionContext): void;
  /** Optional: returns true if this enemy currently reflects damage back to gate */
  isReflecting?(): boolean;
}

export interface BehaviorState {
  enemyId: string;
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number;
  atk: number;
  atkRange: number;
  position: Position;
  lane: Lane;
  isFrozen: boolean;
  animState: EnemyAnimState;
  isDying: boolean;
}
