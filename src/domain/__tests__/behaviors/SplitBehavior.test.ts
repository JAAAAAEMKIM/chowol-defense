import { describe, it, expect, beforeEach } from 'vitest';
import { SplitBehavior } from '../../behaviors/SplitBehavior';
import { ENEMY_BASE_STATS } from '../../constants/BalanceConstants';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 80,
    maxHp: 80,
    speed: 65,
    baseSpeed: 65,
    atk: 10,
    atkRange: 70,
    position: { x: 400, y: 300 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('SplitBehavior', () => {
  let behavior: SplitBehavior;

  beforeEach(() => {
    behavior = new SplitBehavior();
  });

  describe('onTick', () => {
    it('moves left when not frozen and out of attack range', () => {
      const state = makeState();
      const context = { deltaMs: 1000, gateX: 50 };
      // 400 > 50 + 70 = 120 → move
      const actions = behavior.onTick(state, context);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('move');
      if (actions[0].type === 'move') {
        expect(actions[0].dx).toBeCloseTo(-65);
      }
    });

    it('returns no actions when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(0);
    });

    it('attacks gate when in range', () => {
      const state = makeState({ position: { x: 100, y: 300 }, atk: 10, atkRange: 70 });
      // 100 <= 50 + 70 = 120 → attack
      const actions = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('attack_gate');
      if (actions[0].type === 'attack_gate') {
        expect(actions[0].damage).toBe(10);
      }
    });
  });

  describe('onDeath', () => {
    it('returns a split action with 2 children', () => {
      const state = makeState({ hp: 0 });
      const actions = behavior.onDeath(state);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('split');
      if (actions[0].type === 'split') {
        expect(actions[0].children).toHaveLength(2);
      }
    });

    it('children have correct split_child stats', () => {
      const state = makeState({ hp: 0 });
      const actions = behavior.onDeath(state);
      if (actions[0].type === 'split') {
        const childStats = ENEMY_BASE_STATS.split_child;
        for (const child of actions[0].children) {
          expect(child.stats).toEqual(childStats);
          expect(child.stats.hp).toBe(25);
          expect(child.stats.speed).toBe(100);
          expect(child.stats.atk).toBe(4);
          expect(child.stats.atkRange).toBe(60);
          expect(child.stats.xp).toBe(5);
          expect(child.stats.score).toBe(5);
        }
      }
    });

    it('children inherit parent lane', () => {
      const state = makeState({ hp: 0, lane: 'top' });
      const actions = behavior.onDeath(state);
      if (actions[0].type === 'split') {
        for (const child of actions[0].children) {
          expect(child.lane).toBe('top');
        }
      }
    });

    it('children spawn at parent position', () => {
      const pos = { x: 234, y: 180 };
      const state = makeState({ hp: 0, position: pos });
      const actions = behavior.onDeath(state);
      if (actions[0].type === 'split') {
        for (const child of actions[0].children) {
          expect(child.position).toEqual(pos);
        }
      }
    });
  });

  describe('onDamaged', () => {
    it('returns empty array', () => {
      expect(behavior.onDamaged(makeState(), 10)).toEqual([]);
    });
  });
});
