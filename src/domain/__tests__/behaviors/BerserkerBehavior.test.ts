import { describe, it, expect, beforeEach } from 'vitest';
import { BerserkerBehavior } from '../../behaviors/BerserkerBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    hp: 200, maxHp: 200, speed: 50, baseSpeed: 50,
    atk: 15, atkRange: 90,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('BerserkerBehavior', () => {
  let behavior: BerserkerBehavior;

  beforeEach(() => {
    behavior = new BerserkerBehavior();
  });

  describe('onTick', () => {
    it('moves left like BasicBehavior when HP > 50%', () => {
      const state = makeState({ hp: 150 }); // 75%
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
    it('returns [] when HP is above 50%', () => {
      const state = makeState({ hp: 150, maxHp: 200 }); // 75%
      const actions = behavior.onDamaged(state, 50);
      expect(actions).toHaveLength(0);
    });

    it('activates berserk when HP drops to exactly 50%', () => {
      const state = makeState({ hp: 100, maxHp: 200 }); // exactly 50%
      const actions = behavior.onDamaged(state, 100);
      expect(actions).toHaveLength(1);
      expect(actions[0]).toEqual({ type: 'berserk_activate', speedMult: 2.0, atkMult: 1.5 });
    });

    it('activates berserk when HP drops below 50%', () => {
      const state = makeState({ hp: 90, maxHp: 200 }); // 45%
      const actions = behavior.onDamaged(state, 110);
      expect(actions).toHaveLength(1);
      expect(actions[0].type).toBe('berserk_activate');
    });

    it('berserk activates only once — flag prevents re-activation', () => {
      const state = makeState({ hp: 90, maxHp: 200 });
      behavior.onDamaged(state, 110); // first activation

      state.hp = 50;
      const actions = behavior.onDamaged(state, 40); // already berserk
      expect(actions).toHaveLength(0);
    });

    it('returns [] when already berserk', () => {
      const state = makeState({ hp: 80, maxHp: 200 });
      state.behaviorData.berserkActivated = true;
      const actions = behavior.onDamaged(state, 30);
      expect(actions).toHaveLength(0);
    });
  });
});
