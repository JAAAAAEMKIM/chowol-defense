import type { IEnemyBehavior, BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class BerserkerBehavior extends BasicBehavior implements IEnemyBehavior {
  private berserkActivated = false;

  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    if (this.berserkActivated) return;

    const { berserkThreshold, berserkSpeedMult, berserkAtkMult } = SPECIAL_MECHANICS.berserker;
    if (state.hp / state.maxHp <= berserkThreshold) {
      this.berserkActivated = true;
      actions.activateBerserk(state.enemyId, berserkSpeedMult, berserkAtkMult);
    }
  }
}
