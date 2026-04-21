import type { IEnemyBehavior, BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class PhantomBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number): EnemyAction[] {
    const now = (state.behaviorData.tickTime as number) || 0;
    const lastClone = state.behaviorData.lastCloneTime as number | undefined;
    const cooldown = SPECIAL_MECHANICS.phantom.cloneCooldown;

    if (lastClone !== undefined && now - lastClone < cooldown) {
      return [];
    }

    state.behaviorData.lastCloneTime = now;

    return [{
      type: 'spawn_clone',
      position: { x: state.position.x, y: state.position.y },
      lane: state.lane,
    }];
  }
}
