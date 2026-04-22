import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';

const ATTACK_COOLDOWN_MS = 1000;

export class BasicBehavior implements IEnemyBehavior {
  protected elapsedTime = 0;
  protected lastAttackTime = -ATTACK_COOLDOWN_MS;

  onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    if (state.isFrozen) return;

    const { deltaMs, gateX } = context;
    const attackThreshold = gateX + state.atkRange;

    if (state.position.x > attackThreshold) {
      actions.moveEnemy(state.enemyId, deltaMs);
      return;
    }

    // In attack range — accumulate elapsed time and check cooldown
    this.elapsedTime += deltaMs;

    if (this.elapsedTime - this.lastAttackTime >= ATTACK_COOLDOWN_MS) {
      this.lastAttackTime = this.elapsedTime;
      actions.attackGate(state.enemyId, state.atk);
    }
  }

  onDamaged(_state: BehaviorState, _damage: number, _actions: IEnemyActionContext): void {
    // no-op
  }

  onDeath(_state: BehaviorState, _actions: IEnemyActionContext): void {
    // no-op
  }
}
