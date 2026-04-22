import type { BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { BasicBehavior } from './BasicBehavior';
import { ENEMY_STATE, RANGED_ENEMY_MECHANICS } from '../constants/BalanceConstants';

// GDD §4.6: Archer walks to max atkRange, stops, fires a projectile toward the gate.
// Total cooldown 1500ms = windup 400ms + recovery 1100ms.
const ARCHER_RECOVERY_MS = RANGED_ENEMY_MECHANICS.archer.attackCooldown - ENEMY_STATE.attackWindupMs;

export class ArcherBehavior extends BasicBehavior {
  protected override getRecoveryMs(): number {
    return ARCHER_RECOVERY_MS;
  }

  protected override performAttack(state: BehaviorState, actions: IEnemyActionContext): void {
    actions.beginRangedAttack(
      state.enemyId,
      state.atk,
      RANGED_ENEMY_MECHANICS.archer.projectileSpeed,
    );
  }
}
