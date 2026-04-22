import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class TunnelerBehavior extends BasicBehavior implements IEnemyBehavior {
  private distanceTraveled = 0;
  private spawnX: number | undefined = undefined;
  private portalCreated = false;

  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    // Initialize spawnX on first tick
    if (this.spawnX === undefined) {
      this.spawnX = state.position.x;
    }

    // Track movement distance: only if moving (not in attack range and not frozen)
    const attackThreshold = context.gateX + state.atkRange;
    if (!state.isFrozen && state.position.x > attackThreshold) {
      const dx = state.speed * context.deltaMs / 1000;
      this.distanceTraveled += dx;
    }

    // Delegate movement/attack to BasicBehavior
    super.onTick(state, context, actions);

    // Create portal once threshold is reached
    if (!this.portalCreated && this.distanceTraveled >= SPECIAL_MECHANICS.tunneler.portalDistance) {
      this.portalCreated = true;
      actions.createPortal(state.enemyId, { x: state.position.x, y: state.position.y }, state.lane);
    }
  }

  override onDeath(_state: BehaviorState, _actions: IEnemyActionContext): void {
    // no-op
  }
}
