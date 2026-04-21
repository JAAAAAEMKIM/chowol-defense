import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class TunnelerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    // Initialize on first tick
    if (state.behaviorData.distanceTraveled === undefined) {
      state.behaviorData.distanceTraveled = 0;
      state.behaviorData.spawnX = state.position.x;
      state.behaviorData.portalCreated = false;
    }

    const baseActions = super.onTick(state, context);
    const extraActions: EnemyAction[] = [];

    // Track movement distance
    for (const action of baseActions) {
      if (action.type === 'move') {
        const traveled = state.behaviorData.distanceTraveled as number;
        state.behaviorData.distanceTraveled = traveled + Math.abs(action.dx);
      }
    }

    // Create portal once threshold is reached
    if (
      !state.behaviorData.portalCreated &&
      (state.behaviorData.distanceTraveled as number) >= SPECIAL_MECHANICS.tunneler.portalDistance
    ) {
      state.behaviorData.portalCreated = true;
      extraActions.push({
        type: 'create_portal',
        position: { x: state.position.x, y: state.position.y },
        lane: state.lane,
      });
    }

    return [...extraActions, ...baseActions];
  }

  override onDeath(_state: BehaviorState): EnemyAction[] {
    return [];
  }
}
