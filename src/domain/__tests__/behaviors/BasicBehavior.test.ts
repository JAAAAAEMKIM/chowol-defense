import { describe, it, expect, beforeEach } from 'vitest';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 50,
    maxHp: 50,
    speed: 80,
    baseSpeed: 80,
    atk: 8,
    atkRange: 80,
    position: { x: 500, y: 300 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('BasicBehavior', () => {
  let behavior: BasicBehavior;

  beforeEach(() => {
    behavior = new BasicBehavior();
  });

  describe('onTick', () => {
    it('returns move action when not frozen and out of attack range', () => {
      const state = makeState({ position: { x: 500, y: 300 }, speed: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
      // position.x (500) > gateX (50) + atkRange (80) = 130 → should move
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('move');
      if (actions[0].type === 'move') {
        expect(actions[0].dx).toBeCloseTo(-(80 * 1000 / 1000)); // -(speed * delta/1000)
      }
    });

    it('returns no actions when frozen', () => {
      const state = makeState({ isFrozen: true, position: { x: 500, y: 300 } });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(0);
    });

    it('returns attack_gate action when in attack range', () => {
      // position.x <= gateX + atkRange: 100 <= 50 + 80 = 130 → attack
      const state = makeState({ position: { x: 100, y: 300 }, atk: 8, atkRange: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
      if (actions[0].type === 'attack_gate') {
        expect(actions[0].damage).toBe(8);
      }
    });

    it('respects 1-second attack cooldown', () => {
      const state = makeState({
        position: { x: 100, y: 300 },
        atk: 8,
        atkRange: 80,
        behaviorData: { lastAttackTime: 500 }, // last attacked at 500ms
      });
      // First tick at 500ms elapsed — not enough time (need 1000ms)
      const context1 = { deltaMs: 500, gateX: 50 };
      const actions1 = behavior.onTick(state, context1);
      // lastAttackTime is 500, current accumulated time would be 500 → no attack yet
      // The behavior tracks game time via behaviorData.lastAttackTime
      // Since lastAttackTime=500 and we haven't accumulated 1000ms since last attack,
      // no attack should fire on first call with only 500ms delta if already attacked at 500
      // Let's test: behaviorData.lastAttackTime=0, first attack fires; second call within 1000ms does not
      const freshState = makeState({
        position: { x: 100, y: 300 },
        atk: 8,
        atkRange: 80,
        behaviorData: {},
      });
      const ctx = { deltaMs: 16, gateX: 50 };
      const first = behavior.onTick(freshState, ctx);
      expect(first[0].type).toBe('attack_gate');

      // Immediately after, within 1000ms
      const second = behavior.onTick(freshState, { deltaMs: 500, gateX: 50 });
      expect(second).toHaveLength(0);
    });

    it('allows attack again after cooldown expires', () => {
      const state = makeState({
        position: { x: 100, y: 300 },
        atk: 8,
        atkRange: 80,
        behaviorData: {},
      });
      const ctx = { deltaMs: 16, gateX: 50 };
      behavior.onTick(state, ctx); // first attack sets lastAttackTime

      // Simulate 1000ms+ passing
      const lastAttackTime = state.behaviorData.lastAttackTime as number;
      state.behaviorData.lastAttackTime = lastAttackTime - 1001;

      const actions = behavior.onTick(state, { deltaMs: 16, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
    });
  });

  describe('onDamaged', () => {
    it('returns empty array (no special behavior)', () => {
      const state = makeState();
      const actions = behavior.onDamaged(state, 10);
      expect(actions).toEqual([]);
    });
  });

  describe('onDeath', () => {
    it('returns empty array (no special behavior)', () => {
      const state = makeState({ hp: 0 });
      const actions = behavior.onDeath(state);
      expect(actions).toEqual([]);
    });
  });
});
