import type { IEnemyBehavior, BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface BerserkerBehaviorData {
  tickTime: number;
  berserkActivated: boolean;
}

export class BerserkerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number): EnemyAction[] {
    const data = state.behaviorData as unknown as BerserkerBehaviorData;
    if (data.berserkActivated) return [];

    const { berserkThreshold, berserkSpeedMult, berserkAtkMult } = SPECIAL_MECHANICS.berserker;
    if (state.hp / state.maxHp <= berserkThreshold) {
      data.berserkActivated = true;
      return [{ type: 'berserk_activate', speedMult: berserkSpeedMult, atkMult: berserkAtkMult }];
    }

    return [];
  }
}
