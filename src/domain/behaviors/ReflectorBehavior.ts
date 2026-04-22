import type { IEnemyBehavior, BehaviorState, EnemyTickContext, EnemyAction } from '../interfaces/IEnemyBehavior';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface ReflectorBehaviorData {
  tickTime: number;
  reflectActive: boolean | undefined;
  reflectStartTime: number;
}

export class ReflectorBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext): EnemyAction[] {
    const data = state.behaviorData as unknown as ReflectorBehaviorData;
    const now = data.tickTime || 0;
    const { reflectDuration } = SPECIAL_MECHANICS.reflector;

    // Initialize on first tick
    if (data.reflectActive === undefined) {
      data.reflectActive = true;
      data.reflectStartTime = now;
    }

    const baseActions = super.onTick(state, context);

    if (data.reflectActive) {
      if (now >= data.reflectStartTime + reflectDuration) {
        data.reflectActive = false;
        return [{ type: 'reflect_end' }, ...baseActions];
      }
    }

    return baseActions;
  }

  override onDamaged(_state: BehaviorState, _damage: number): EnemyAction[] {
    return [];
  }
}
