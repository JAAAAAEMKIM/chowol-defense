import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface ReflectorBehaviorData {
  tickTime: number;
  reflectActive: boolean | undefined;
  reflectStartTime: number;
}

export class ReflectorBehavior extends BasicBehavior implements IEnemyBehavior {
  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    const data = state.behaviorData as unknown as ReflectorBehaviorData;
    data.tickTime = (data.tickTime || 0) + context.deltaMs;
    const now = data.tickTime;
    const { reflectDuration } = SPECIAL_MECHANICS.reflector;

    // Initialize on first tick
    if (data.reflectActive === undefined) {
      data.reflectActive = true;
      data.reflectStartTime = now;
      actions.emitReflectStart(state.enemyId);
    }

    if (data.reflectActive && now >= data.reflectStartTime + reflectDuration) {
      data.reflectActive = false;
      actions.emitReflectEnd(state.enemyId);
    }

    // Delegate movement/attack to BasicBehavior
    super.onTick(state, context, actions);
  }

  override onDamaged(_state: BehaviorState, _damage: number, _actions: IEnemyActionContext): void {
    // no-op
  }

  isReflecting(behaviorData: Record<string, unknown>): boolean {
    return (behaviorData as unknown as ReflectorBehaviorData).reflectActive === true;
  }
}
