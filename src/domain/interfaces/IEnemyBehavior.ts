import type { Lane, Position } from './types';
import type { IEnemyActionContext } from './IEnemyActionContext';

export interface EnemyTickContext {
  deltaMs: number;
  gateX: number;
}

export interface IEnemyBehavior {
  /** Called every game tick */
  onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void;
  /** Called when enemy takes damage */
  onDamaged(state: BehaviorState, damage: number, actions: IEnemyActionContext): void;
  /** Called when enemy dies */
  onDeath(state: BehaviorState, actions: IEnemyActionContext): void;
  /** Optional: returns true if this enemy currently reflects damage back to gate */
  isReflecting?(behaviorData: Record<string, unknown>): boolean;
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
  // For tracking internal behavior state
  behaviorData: Record<string, unknown>;
}
