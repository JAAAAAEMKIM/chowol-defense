import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface TunnelerBehaviorData {
  distanceTraveled: number;
  spawnX: number;
  portalCreated: boolean;
}

export class TunnelerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    const data = state.behaviorData as unknown as TunnelerBehaviorData;

    // Initialize on first tick
    if (data.distanceTraveled === undefined) {
      data.distanceTraveled = 0;
      data.spawnX = state.position.x;
      data.portalCreated = false;
    }

    // Track movement distance: only if moving (not in attack range and not frozen)
    const attackThreshold = context.gateX + state.atkRange;
    if (!state.isFrozen && state.position.x > attackThreshold) {
      const dx = state.speed * context.deltaMs / 1000;
      data.distanceTraveled = data.distanceTraveled + dx;
    }

    // Delegate movement/attack to BasicBehavior
    super.onTick(state, context, actions);

    // Create portal once threshold is reached
    if (!data.portalCreated && data.distanceTraveled >= SPECIAL_MECHANICS.tunneler.portalDistance) {
      data.portalCreated = true;
      actions.createPortal(state.enemyId, { x: state.position.x, y: state.position.y }, state.lane);
    }
  }

  override onDeath(_state: BehaviorState, _actions: IEnemyActionContext): void {
    // no-op
  }
}
