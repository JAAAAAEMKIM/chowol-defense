import { BasicBehavior } from './BasicBehavior';
import { ENEMY_BASE_STATS } from '../constants/BalanceConstants';
import type { BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';

export class SplitBehavior extends BasicBehavior {
  override onDeath(state: BehaviorState, actions: IEnemyActionContext): void {
    const childStats = ENEMY_BASE_STATS.split_child;
    actions.splitEnemy(state.enemyId, [
      { type: 'split_child', stats: childStats, lane: state.lane, position: { ...state.position } },
      { type: 'split_child', stats: childStats, lane: state.lane, position: { ...state.position } },
    ]);
  }
}
