import { describe, it, expect, beforeEach } from 'vitest';
import { RushBehavior } from '../../behaviors/RushBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 30,
    maxHp: 30,
    speed: 80,
    baseSpeed: 80,
    atk: 5,
    atkRange: 60,
    position: { x: 500, y: 300 },
    lane: 'top',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('RushBehavior', () => {
  let behavior: RushBehavior;

  beforeEach(() => {
    behavior = new RushBehavior();
  });

  describe('onTick', () => {
    it('moves left when not frozen and out of attack range', () => {
      const state = makeState({ speed: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('move');
      if (actions[0].type === 'move') {
        expect(actions[0].dx).toBeCloseTo(-80);
      }
    });

    it('returns no actions when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(0);
    });

    it('attacks gate when in range', () => {
      const state = makeState({ position: { x: 80, y: 300 }, atkRange: 60, atk: 5 });
      // 80 <= 50 + 60 = 110 → attack
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
      if (actions[0].type === 'attack_gate') {
        expect(actions[0].damage).toBe(5);
      }
    });

    it('uses speed=150: dx is larger than with speed=80', () => {
      const slowState = makeState({ speed: 80 });
      const fastState = makeState({ speed: 150 });
      const context = { deltaMs: 1000, gateX: 50 };

      const slowActions = behavior.onTick(slowState, context);
      const fastActions = behavior.onTick(fastState, context);

      expect(slowActions[0].type).toBe('move');
      expect(fastActions[0].type).toBe('move');

      if (slowActions[0].type === 'move' && fastActions[0].type === 'move') {
        // dx is negative, so faster means more negative
        expect(fastActions[0].dx).toBeLessThan(slowActions[0].dx);
        expect(fastActions[0].dx).toBeCloseTo(-150);
      }
    });
  });

  describe('onDamaged', () => {
    it('returns empty array', () => {
      expect(behavior.onDamaged(makeState(), 5)).toEqual([]);
    });
  });

  describe('onDeath', () => {
    it('returns empty array', () => {
      expect(behavior.onDeath(makeState({ hp: 0 }))).toEqual([]);
    });
  });
});
