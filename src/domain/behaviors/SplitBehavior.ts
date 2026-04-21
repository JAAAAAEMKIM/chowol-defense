import { BasicBehavior } from './BasicBehavior';
import { ENEMY_BASE_STATS } from '../constants/BalanceConstants';
import type { BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';

export class SplitBehavior extends BasicBehavior {
  onDeath(state: BehaviorState): EnemyAction[] {
    const childStats = ENEMY_BASE_STATS.split_child;
    return [{
      type: 'split',
      children: [
        { type: 'split_child', stats: childStats, lane: state.lane, position: { ...state.position } },
        { type: 'split_child', stats: childStats, lane: state.lane, position: { ...state.position } },
      ],
    }];
  }
}
