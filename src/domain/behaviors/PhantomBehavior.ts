import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class PhantomBehavior extends BasicBehavior implements IEnemyBehavior {
  private tickTime = 0;
  private lastCloneTime: number | undefined = undefined;

  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    this.tickTime += context.deltaMs;
    super.onTick(state, context, actions);
  }

  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    const now = this.tickTime;
    const cooldown = SPECIAL_MECHANICS.phantom.cloneCooldown;

    if (this.lastCloneTime !== undefined && now - this.lastCloneTime < cooldown) {
      return;
    }

    this.lastCloneTime = now;

    actions.spawnClone(state.enemyId, {
      position: { x: state.position.x, y: state.position.y },
      lane: state.lane,
    });
  }
}
