import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { ENEMY_STATE } from '../constants/BalanceConstants';

// GDD §4.7: total cooldown = windup (400ms in attacking state) + this recovery (walking).
// onTick only runs during walking, so this constant measures walking-time from attack start.
const ATTACK_RECOVERY_MS = ENEMY_STATE.meleeAttackCooldownMs - ENEMY_STATE.attackWindupMs; // 600ms

export class BasicBehavior implements IEnemyBehavior {
  protected elapsedTime = 0;
  protected lastAttackTime = -ATTACK_RECOVERY_MS;

  onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    if (state.isFrozen) return;

    const { deltaMs, gateX } = context;
    const attackThreshold = gateX + state.atkRange;

    if (state.position.x > attackThreshold) {
      actions.moveEnemy(state.enemyId, deltaMs);
      return;
    }

    // In attack range — accumulate walking-time and check recovery cooldown.
    this.elapsedTime += deltaMs;

    if (this.elapsedTime - this.lastAttackTime >= ATTACK_RECOVERY_MS) {
      this.lastAttackTime = this.elapsedTime;
      // GDD §4.7: windup-based attack. Damage lands on last windup frame (400ms later).
      actions.beginMeleeAttack(state.enemyId, state.atk);
    }
  }

  onDamaged(_state: BehaviorState, _damage: number, _actions: IEnemyActionContext): void {
    // no-op
  }

  onDeath(_state: BehaviorState, _actions: IEnemyActionContext): void {
    // no-op
  }
}
