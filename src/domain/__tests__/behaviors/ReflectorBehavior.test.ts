import { describe, it, expect, beforeEach } from 'vitest';
import { ReflectorBehavior } from '../../behaviors/ReflectorBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 60, maxHp: 60, speed: 75, baseSpeed: 75,
    atk: 6, atkRange: 70,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('ReflectorBehavior', () => {
  let behavior: ReflectorBehavior;

  beforeEach(() => {
    behavior = new ReflectorBehavior();
  });

  describe('initial state (reflection active on spawn)', () => {
    it('starts with reflectActive = true after first onTick', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(state.behaviorData.reflectActive).toBe(true);
    });

    it('sets reflectStartTime = tickTime (after deltaMs accumulation) on initialization', () => {
      const state = makeState();
      state.behaviorData.tickTime = 500;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      // tickTime is accumulated inside onTick: 500 + 100 = 600
      expect(state.behaviorData.reflectStartTime).toBe(600);
    });
  });

  describe('onTick while reflecting', () => {
    it('returns normal movement when reflectActive and timer not expired', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }); // init

      state.behaviorData.tickTime = 1000; // 1000ms < 3000ms
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      // No reflect_end, just movement
      expect(actions.some(a => a.type === 'reflect_end')).toBe(false);
      expect(actions.some(a => a.type === 'move')).toBe(true);
    });

    it('does NOT emit reflect_end before 3000ms', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }); // init

      state.behaviorData.tickTime = 2999;
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions.some(a => a.type === 'reflect_end')).toBe(false);
    });
  });

  describe('onTick reflect expiry', () => {
    it('emits reflect_end when 3000ms elapsed', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }); // init at t=0

      state.behaviorData.tickTime = 3000; // exactly 3000ms
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions.some(a => a.type === 'reflect_end')).toBe(true);
    });

    it('sets reflectActive = false after reflect_end', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });

      state.behaviorData.tickTime = 3000;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(state.behaviorData.reflectActive).toBe(false);
    });

    it('does not emit reflect_end again after it has been set to false', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });

      state.behaviorData.tickTime = 3000;
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }); // emits reflect_end

      state.behaviorData.tickTime = 4000;
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(actions.some(a => a.type === 'reflect_end')).toBe(false);
    });
  });

  describe('onDamaged', () => {
    it('returns [] — damage reflection is handled by game controller', () => {
      const state = makeState();
      const actions = behavior.onDamaged(state, 20);
      expect(actions).toHaveLength(0);
    });
  });
});
