import { describe, it, expect, beforeEach } from 'vitest';
import { TankBehavior } from '../../behaviors/TankBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 250,
    maxHp: 250,
    speed: 40,
    baseSpeed: 40,
    atk: 18,
    atkRange: 100,
    position: { x: 500, y: 300 },
    lane: 'bottom',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('TankBehavior', () => {
  let behavior: TankBehavior;

  beforeEach(() => {
    behavior = new TankBehavior();
  });

  describe('onTick', () => {
    it('moves left when not frozen and out of attack range', () => {
      const state = makeState({ speed: 40 });
      const context = { deltaMs: 1000, gateX: 50 };
      // 500 > 50 + 100 = 150 → move
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('move');
      if (actions[0].type === 'move') {
        expect(actions[0].dx).toBeCloseTo(-40);
      }
    });

    it('returns no actions when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(0);
    });

    it('attacks gate when in range with correct atk value', () => {
      // position.x (120) <= gateX (50) + atkRange (100) = 150 → attack
      const state = makeState({ position: { x: 120, y: 300 }, atk: 18, atkRange: 100 });
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
      if (actions[0].type === 'attack_gate') {
        expect(actions[0].damage).toBe(18);
      }
    });
  });

  describe('onDamaged', () => {
    it('returns empty array', () => {
      expect(behavior.onDamaged(makeState(), 20)).toEqual([]);
    });
  });

  describe('onDeath', () => {
    it('returns empty array', () => {
      expect(behavior.onDeath(makeState({ hp: 0 }))).toEqual([]);
    });
  });
});
