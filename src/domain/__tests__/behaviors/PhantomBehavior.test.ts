import { describe, it, expect, beforeEach } from 'vitest';
import { PhantomBehavior } from '../../behaviors/PhantomBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 90, maxHp: 90, speed: 60, baseSpeed: 60,
    atk: 8, atkRange: 70,
    position: { x: 500, y: 300 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('PhantomBehavior', () => {
  let behavior: PhantomBehavior;

  beforeEach(() => {
    behavior = new PhantomBehavior();
  });

  describe('onTick', () => {
    it('moves left like BasicBehavior', () => {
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
  });

  describe('onDamaged', () => {
    it('spawns a clone on first hit (no cooldown)', () => {
      const state = makeState();
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('spawn_clone');
    });

    it('clone spawns at enemy current position and lane', () => {
      const state = makeState({ position: { x: 500, y: 300 }, lane: 'top' });
      const actions = behavior.onDamaged(state, 10);
      expect(actions[0]).toEqual({
        type: 'spawn_clone',
        position: { x: 500, y: 300 },
        lane: 'top',
      });
    });

    it('respects 5s cooldown — returns [] within cooldown', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onDamaged(state, 10); // clone at t=0

      state.behaviorData.tickTime = 4000; // 4000ms < 5000ms
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(0);
    });

    it('returns [] within cooldown period', () => {
      const state = makeState();
      state.behaviorData.tickTime = 1000;
      behavior.onDamaged(state, 10); // clone at t=1000

      state.behaviorData.tickTime = 5999; // 4999ms < 5000ms
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(0);
    });

    it('can spawn again after cooldown expires', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      behavior.onDamaged(state, 10); // clone at t=0

      state.behaviorData.tickTime = 5000; // exactly 5000ms
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('spawn_clone');
    });
  });
});
