import { describe, it, expect, beforeEach } from 'vitest';
import { ShifterBehavior } from '../../behaviors/ShifterBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 70, maxHp: 70, speed: 70, baseSpeed: 70,
    atk: 7, atkRange: 75,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('ShifterBehavior', () => {
  let behavior: ShifterBehavior;

  beforeEach(() => {
    behavior = new ShifterBehavior();
  });

  describe('onTick', () => {
    it('moves left when not in attack range', () => {
      const state = makeState();
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('move');
    });

    it('attacks gate when in range', () => {
      const state = makeState({ position: { x: 100, y: 200 } });
      state.behaviorData.tickTime = 2000;
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
    });

    it('returns [] when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions).toHaveLength(0);
    });
  });

  describe('onDamaged', () => {
    it('shifts to mid when in top lane', () => {
      const state = makeState({ lane: 'top' });
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0]).toEqual({ type: 'shift_lane', toLane: 'mid' });
    });

    it('shifts to mid when in bottom lane', () => {
      const state = makeState({ lane: 'bottom' });
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0]).toEqual({ type: 'shift_lane', toLane: 'mid' });
    });

    it('shifts to top or bottom when in mid lane (first shift defaults to top)', () => {
      const state = makeState({ lane: 'mid' });
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('shift_lane');
      const toLane = (actions[0] as { type: 'shift_lane'; toLane: string }).toLane;
      expect(['top', 'bottom']).toContain(toLane);
    });

    it('alternates direction from mid: top then bottom', () => {
      const state = makeState({ lane: 'mid' });
      const first = behavior.onDamaged(state, 10);
      const firstLane = (first[0] as { type: 'shift_lane'; toLane: string }).toLane;

      // expire cooldown
      state.behaviorData.tickTime = 3000;
      const second = behavior.onDamaged(state, 10);
      const secondLane = (second[0] as { type: 'shift_lane'; toLane: string }).toLane;

      expect(firstLane).not.toBe(secondLane);
      expect(['top', 'bottom']).toContain(firstLane);
      expect(['top', 'bottom']).toContain(secondLane);
    });

    it('respects 2s cooldown — returns [] within cooldown', () => {
      const state = makeState();
      state.behaviorData.tickTime = 1000;
      behavior.onDamaged(state, 10); // first shift at t=1000

      state.behaviorData.tickTime = 2500; // only 1500ms elapsed < 2000ms
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(0);
    });

    it('can shift again after cooldown expires', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onDamaged(state, 10); // shift at t=0

      state.behaviorData.tickTime = 2000; // exactly 2000ms elapsed
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('shift_lane');
    });
  });
});
