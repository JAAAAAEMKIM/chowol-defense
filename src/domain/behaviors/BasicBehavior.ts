import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { ENEMY_STATE } from '../constants/BalanceConstants';

// GDD §4.7: total cooldown = windup (400ms in attacking state) + this recovery (walking).
// onTick only runs during walking, so this constant measures walking-time from attack start.
const MELEE_RECOVERY_MS = ENEMY_STATE.meleeAttackCooldownMs - ENEMY_STATE.attackWindupMs; // 600ms

export class BasicBehavior implements IEnemyBehavior {
  protected elapsedTime = 0;
  protected lastAttackTime: number;

  constructor() {
    // Initialize so first attack is immediately eligible once in range.
    this.lastAttackTime = -this.getRecoveryMs();
  }

  /** Recovery time (walking) after attack start. Subclasses override for ranged. */
  protected getRecoveryMs(): number {
    return MELEE_RECOVERY_MS;
  }

  /** Trigger the attack action. Subclasses override for ranged/special. */
  protected performAttack(state: BehaviorState, actions: IEnemyActionContext): void {
    actions.beginMeleeAttack(state.enemyId, state.atk);
  }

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

    if (this.elapsedTime - this.lastAttackTime >= this.getRecoveryMs()) {
      this.lastAttackTime = this.elapsedTime;
      // GDD §4.7: windup-based attack. Damage lands on last windup frame (400ms later).
      this.performAttack(state, actions);
    }
  }

  onDamaged(_state: BehaviorState, _damage: number, _actions: IEnemyActionContext): void {
    // no-op
  }

  onDeath(_state: BehaviorState, _actions: IEnemyActionContext): void {
    // no-op
  }
}
