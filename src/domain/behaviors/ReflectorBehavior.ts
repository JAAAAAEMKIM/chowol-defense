import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class ReflectorBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    const now = (state.behaviorData.tickTime as number) || 0;
    const { reflectDuration } = SPECIAL_MECHANICS.reflector;

    // Initialize on first tick
    if (state.behaviorData.reflectActive === undefined) {
      state.behaviorData.reflectActive = true;
      state.behaviorData.reflectStartTime = now;
    }

    const baseActions = super.onTick(state, context);

    if (state.behaviorData.reflectActive) {
      const startTime = state.behaviorData.reflectStartTime as number;
      if (now >= startTime + reflectDuration) {
        state.behaviorData.reflectActive = false;
        return [{ type: 'reflect_end' }, ...baseActions];
      }
    }

    return baseActions;
  }

  override onDamaged(_state: BehaviorState, _damage: number): EnemyAction[] {
    return [];
  }
}
