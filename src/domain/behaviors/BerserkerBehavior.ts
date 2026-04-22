import type { IEnemyBehavior, BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface BerserkerBehaviorData {
  tickTime: number;
  berserkActivated: boolean;
}

export class BerserkerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    const data = state.behaviorData as unknown as BerserkerBehaviorData;
    if (data.berserkActivated) return;

    const { berserkThreshold, berserkSpeedMult, berserkAtkMult } = SPECIAL_MECHANICS.berserker;
    if (state.hp / state.maxHp <= berserkThreshold) {
      data.berserkActivated = true;
      actions.activateBerserk(state.enemyId, berserkSpeedMult, berserkAtkMult);
    }
  }
}
