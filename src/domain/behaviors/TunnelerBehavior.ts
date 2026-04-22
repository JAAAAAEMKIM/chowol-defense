import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface TunnelerBehaviorData {
  distanceTraveled: number;
  spawnX: number;
  portalCreated: boolean;
}

export class TunnelerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    const data = state.behaviorData as unknown as TunnelerBehaviorData;

    // Initialize on first tick
    if (data.distanceTraveled === undefined) {
      data.distanceTraveled = 0;
      data.spawnX = state.position.x;
      data.portalCreated = false;
    }

    const baseActions = super.onTick(state, context);
    const extraActions: EnemyAction[] = [];

    // Track movement distance
    for (const action of baseActions) {
      if (action.type === 'move') {
        data.distanceTraveled = data.distanceTraveled + Math.abs(action.dx);
      }
    }

    // Create portal once threshold is reached
    if (!data.portalCreated && data.distanceTraveled >= SPECIAL_MECHANICS.tunneler.portalDistance) {
      data.portalCreated = true;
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
