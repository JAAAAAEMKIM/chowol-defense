import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';

const ATTACK_COOLDOWN_MS = 1000;

export interface BasicBehaviorData {
  elapsedTime: number;
  lastAttackTime: number;
}

export class BasicBehavior implements IEnemyBehavior {
  onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    if (state.isFrozen) return [];

    const { deltaMs, gateX } = context;
    const attackThreshold = gateX + state.atkRange;

    if (state.position.x > attackThreshold) {
      return [{ type: 'move', dx: -(state.speed * deltaMs / 1000) }];
    }

    // In attack range — accumulate elapsed time and check cooldown
    const data = state.behaviorData as unknown as BasicBehaviorData;
    const elapsed = (data.elapsedTime ?? 0) + deltaMs;
    data.elapsedTime = elapsed;

    const lastAttackTime = data.lastAttackTime ?? -ATTACK_COOLDOWN_MS;

    if (elapsed - lastAttackTime >= ATTACK_COOLDOWN_MS) {
      data.lastAttackTime = elapsed;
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
