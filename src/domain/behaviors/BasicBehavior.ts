import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';

const ATTACK_COOLDOWN_MS = 1000;

export interface BasicBehaviorData {
  elapsedTime: number;
  lastAttackTime: number;
}

export class BasicBehavior implements IEnemyBehavior {
  onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    if (state.isFrozen) return;

    const { deltaMs, gateX } = context;
    const attackThreshold = gateX + state.atkRange;

    if (state.position.x > attackThreshold) {
      actions.moveEnemy(state.enemyId, deltaMs);
      return;
    }

    // In attack range — accumulate elapsed time and check cooldown
    const data = state.behaviorData as unknown as BasicBehaviorData;
    const elapsed = (data.elapsedTime ?? 0) + deltaMs;
    data.elapsedTime = elapsed;

    const lastAttackTime = data.lastAttackTime ?? -ATTACK_COOLDOWN_MS;

    if (elapsed - lastAttackTime >= ATTACK_COOLDOWN_MS) {
      data.lastAttackTime = elapsed;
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
