import type { IEnemyBehavior, BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class BerserkerBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number): EnemyAction[] {
    if (state.behaviorData.berserkActivated) return [];

    const { berserkThreshold, berserkSpeedMult, berserkAtkMult } = SPECIAL_MECHANICS.berserker;
    if (state.hp / state.maxHp <= berserkThreshold) {
      state.behaviorData.berserkActivated = true;
      return [{ type: 'berserk_activate', speedMult: berserkSpeedMult, atkMult: berserkAtkMult }];
    }

    return [];
  }
}
