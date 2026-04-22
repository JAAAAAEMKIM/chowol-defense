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
    data.tickTime = (data.tickTime || 0) + context.deltaMs;
    const now = data.tickTime;
    const { reflectDuration } = SPECIAL_MECHANICS.reflector;

    const baseActions = super.onTick(state, context);
    const extraActions: EnemyAction[] = [];

    // Initialize on first tick
    if (data.reflectActive === undefined) {
      data.reflectActive = true;
      data.reflectStartTime = now;
      extraActions.push({ type: 'reflect_start', duration: reflectDuration });
    }

    if (data.reflectActive && now >= data.reflectStartTime + reflectDuration) {
      data.reflectActive = false;
      extraActions.push({ type: 'reflect_end' });
    }

    return [...extraActions, ...baseActions];
  }

  override onDamaged(_state: BehaviorState, _damage: number): EnemyAction[] {
    return [];
  }

  isReflecting(behaviorData: Record<string, unknown>): boolean {
    return (behaviorData as unknown as ReflectorBehaviorData).reflectActive === true;
  }
}
