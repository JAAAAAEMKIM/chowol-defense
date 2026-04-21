import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';

const ATTACK_COOLDOWN_MS = 1000;

export class BasicBehavior implements IEnemyBehavior {
  onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    if (state.isFrozen) return [];

    const { deltaMs, gateX } = context;
    const attackThreshold = gateX + state.atkRange;

    if (state.position.x > attackThreshold) {
      return [{ type: 'move', dx: -(state.speed * deltaMs / 1000) }];
    }

    // In attack range — accumulate elapsed time and check cooldown
    const elapsed: number = ((state.behaviorData.elapsedTime as number) ?? 0) + deltaMs;
    state.behaviorData.elapsedTime = elapsed;

    const lastAttackTime: number = (state.behaviorData.lastAttackTime as number) ?? -ATTACK_COOLDOWN_MS;

    if (elapsed - lastAttackTime >= ATTACK_COOLDOWN_MS) {
      state.behaviorData.lastAttackTime = elapsed;
      return [{ type: 'attack_gate', damage: state.atk }];
    }

    return [];
  }

  onDamaged(_state: BehaviorState, _damage: number): EnemyAction[] {
    return [];
  }

  onDeath(_state: BehaviorState): EnemyAction[] {
    return [];
  }
}
