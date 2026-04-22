import type { IEnemyBehavior, BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface PhantomBehaviorData {
  tickTime: number;
  lastCloneTime: number | undefined;
}

export class PhantomBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    const data = state.behaviorData as unknown as PhantomBehaviorData;
    const now = data.tickTime || 0;
    const cooldown = SPECIAL_MECHANICS.phantom.cloneCooldown;

    if (data.lastCloneTime !== undefined && now - data.lastCloneTime < cooldown) {
      return;
    }

    data.lastCloneTime = now;

    actions.spawnClone(state.enemyId, {
      position: { x: state.position.x, y: state.position.y },
      lane: state.lane,
    });
  }
}
