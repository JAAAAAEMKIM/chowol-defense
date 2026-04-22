import type { IEnemyBehavior, BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface PhantomBehaviorData {
  tickTime: number;
  lastCloneTime: number | undefined;
}

export class PhantomBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number): EnemyAction[] {
    const data = state.behaviorData as unknown as PhantomBehaviorData;
    const now = data.tickTime || 0;
    const cooldown = SPECIAL_MECHANICS.phantom.cloneCooldown;

    if (data.lastCloneTime !== undefined && now - data.lastCloneTime < cooldown) {
      return [];
    }

    data.lastCloneTime = now;

    return [{
      type: 'spawn_clone',
      position: { x: state.position.x, y: state.position.y },
      lane: state.lane,
    }];
  }
}
