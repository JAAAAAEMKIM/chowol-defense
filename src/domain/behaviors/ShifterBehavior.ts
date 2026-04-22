import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import type { Lane } from '../interfaces/types';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class ShifterBehavior extends BasicBehavior implements IEnemyBehavior {
  private tickTime = 0;
  private lastShiftTime: number | undefined = undefined;
  private lastShiftDir: Lane | undefined = undefined;

  override onTick(state: BehaviorState, context: EnemyTickContext, actions: IEnemyActionContext): void {
    this.tickTime += context.deltaMs;
    super.onTick(state, context, actions);
  }

  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    const now = this.tickTime;
    const cooldown = SPECIAL_MECHANICS.shifter.laneShiftCooldown;

    if (this.lastShiftTime !== undefined && now - this.lastShiftTime < cooldown) {
      return;
    }

    this.lastShiftTime = now;

    const toLane = this._nextLane(state.lane);
    actions.shiftLane(state.enemyId, toLane);
  }

  private _nextLane(currentLane: Lane): Lane {
    if (currentLane === 'top') return 'mid';
    if (currentLane === 'bottom') return 'mid';
    // mid: alternate between top and bottom
    if (this.lastShiftDir === 'top') {
      this.lastShiftDir = 'bottom';
      return 'bottom';
    }
    this.lastShiftDir = 'top';
    return 'top';
  }
}
