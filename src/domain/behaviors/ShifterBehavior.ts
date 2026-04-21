import type { IEnemyBehavior, BehaviorState, EnemyAction } from '../interfaces/IEnemyBehavior';
import type { Lane } from '../interfaces/types';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export class ShifterBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number): EnemyAction[] {
    const now = (state.behaviorData.tickTime as number) || 0;
    const lastShift = (state.behaviorData.lastShiftTime as number | undefined);
    const cooldown = SPECIAL_MECHANICS.shifter.laneShiftCooldown;

    if (lastShift !== undefined && now - lastShift < cooldown) {
      return [];
    }

    state.behaviorData.lastShiftTime = now;

    const toLane = this._nextLane(state.lane, state.behaviorData);
    return [{ type: 'shift_lane', toLane }];
  }

  private _nextLane(currentLane: Lane, behaviorData: Record<string, unknown>): Lane {
    if (currentLane === 'top') return 'mid';
    if (currentLane === 'bottom') return 'mid';
    // mid: alternate between top and bottom
    const lastDir = behaviorData.lastShiftDir as Lane | undefined;
    if (lastDir === 'top') {
      behaviorData.lastShiftDir = 'bottom';
      return 'bottom';
    }
    behaviorData.lastShiftDir = 'top';
    return 'top';
  }
}
