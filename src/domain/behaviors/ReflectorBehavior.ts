import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class ReflectorBehavior extends BasicBehavior implements IEnemyBehavior {
  private tickTime = 0;
  private reflectActive: boolean | undefined = undefined;
  private reflectStartTime = 0;

  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    this.tickTime += context.deltaMs;
    const now = this.tickTime;
    const { reflectDuration } = SPECIAL_MECHANICS.reflector;

    // Initialize on first tick
    if (this.reflectActive === undefined) {
      this.reflectActive = true;
      this.reflectStartTime = now;
      actions.emitReflectStart(state.enemyId);
    }

    if (this.reflectActive && now >= this.reflectStartTime + reflectDuration) {
      this.reflectActive = false;
      actions.emitReflectEnd(state.enemyId);
    }

    // Delegate movement/attack to BasicBehavior
    super.onTick(state, context, actions);
  }

  override onDamaged(_state: BehaviorState, _damage: number, _actions: IEnemyActionContext): void {
    // no-op
  }

  isReflecting(): boolean {
    return this.reflectActive === true;
  }
}
