import type { IEnemyBehavior, BehaviorState } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import type { Lane } from '../interfaces/types';
import { SPECIAL_MECHANICS } from '../constants/BalanceConstants';
import { BasicBehavior } from './BasicBehavior';

export interface ShifterBehaviorData {
  tickTime: number;
  lastShiftTime: number | undefined;
  lastShiftDir: Lane | undefined;
}

export class ShifterBehavior extends BasicBehavior implements IEnemyBehavior {
  override onDamaged(state: BehaviorState, _damage: number, actions: IEnemyActionContext): void {
    const data = state.behaviorData as unknown as ShifterBehaviorData;
    const now = data.tickTime || 0;
    const cooldown = SPECIAL_MECHANICS.shifter.laneShiftCooldown;

    if (data.lastShiftTime !== undefined && now - data.lastShiftTime < cooldown) {
      return;
    }

    data.lastShiftTime = now;

    const toLane = this._nextLane(state.lane, data);
    actions.shiftLane(state.enemyId, toLane);
  }

  private _nextLane(currentLane: Lane, data: ShifterBehaviorData): Lane {
    if (currentLane === 'top') return 'mid';
    if (currentLane === 'bottom') return 'mid';
    // mid: alternate between top and bottom
    if (data.lastShiftDir === 'top') {
      data.lastShiftDir = 'bottom';
      return 'bottom';
    }
    data.lastShiftDir = 'top';
    return 'top';
  }
}
