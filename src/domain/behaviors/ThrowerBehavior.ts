import type { BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { BasicBehavior } from './BasicBehavior';
import { ENEMY_STATE, RANGED_ENEMY_MECHANICS } from '../constants/BalanceConstants';

// GDD §4.6: Thrower — heavier ranged attacker, longer cooldown + slower projectile, higher damage.
// Total cooldown 2000ms = windup 400ms + recovery 1600ms.
const THROWER_RECOVERY_MS = RANGED_ENEMY_MECHANICS.thrower.attackCooldown - ENEMY_STATE.attackWindupMs;

export class ThrowerBehavior extends BasicBehavior {
  protected override getRecoveryMs(): number {
    return THROWER_RECOVERY_MS;
  }

  protected override performAttack(state: BehaviorState, actions: IEnemyActionContext): void {
    actions.beginRangedAttack(
      state.enemyId,
      state.atk,
      RANGED_ENEMY_MECHANICS.thrower.projectileSpeed,
    );
  }
}
