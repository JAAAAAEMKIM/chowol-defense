import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BerserkerBehavior } from '../../behaviors/BerserkerBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../../interfaces/IEnemyActionContext';

type MockedActionContext = IEnemyActionContext & {
  [K in keyof IEnemyActionContext]: ReturnType<typeof vi.fn>;
};

function createMockActionContext(): MockedActionContext {
  const mocks = {
    moveEnemy: vi.fn(),
    attackGate: vi.fn(),
    beginMeleeAttack: vi.fn(),
    shiftLane: vi.fn(),
    activateBerserk: vi.fn(),
    spawnClone: vi.fn(),
    emitReflectStart: vi.fn(),
    emitReflectEnd: vi.fn(),
    createPortal: vi.fn(),
    splitEnemy: vi.fn(),
  };
  return mocks as unknown as MockedActionContext;
}

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    enemyId: 'test-id',
    hp: 200, maxHp: 200, speed: 50, baseSpeed: 50,
    atk: 15, atkRange: 90,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('BerserkerBehavior', () => {
  let behavior: BerserkerBehavior;

  beforeEach(() => {
    behavior = new BerserkerBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy like BasicBehavior when HP > 50%', () => {
      const state = makeState({ hp: 150 }); // 75%
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 100);
    });

    it('calls beginMeleeAttack when in range', () => {
      const state = makeState({ position: { x: 100, y: 200 } });
      // First tick: attacks immediately (elapsedTime starts at 0, lastAttackTime at -1000)
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 15);
    });

    it('does nothing when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.beginMeleeAttack).not.toHaveBeenCalled();
    });
  });

  describe('onDamaged', () => {
    it('does nothing when HP is above 50%', () => {
      const state = makeState({ hp: 150, maxHp: 200 }); // 75%
      const actions = createMockActionContext();
      behavior.onDamaged(state, 50, actions);
      expect(actions.activateBerserk).not.toHaveBeenCalled();
    });

    it('activates berserk when HP drops to exactly 50%', () => {
      const state = makeState({ hp: 100, maxHp: 200 }); // exactly 50%
      const actions = createMockActionContext();
      behavior.onDamaged(state, 100, actions);
      expect(actions.activateBerserk).toHaveBeenCalledWith('test-id', 2.0, 1.5);
    });

    it('activates berserk when HP drops below 50%', () => {
      const state = makeState({ hp: 90, maxHp: 200 }); // 45%
      const actions = createMockActionContext();
      behavior.onDamaged(state, 110, actions);
      expect(actions.activateBerserk).toHaveBeenCalledTimes(1);
    });

    it('berserk activates only once — flag prevents re-activation', () => {
      const state = makeState({ hp: 90, maxHp: 200 });
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 110, actions1); // first activation

      state.hp = 50;
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 40, actions2); // already berserk
      expect(actions2.activateBerserk).not.toHaveBeenCalled();
    });

    it('does nothing when already berserk', () => {
      const state = makeState({ hp: 90, maxHp: 200 });
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 110, actions1); // triggers berserk activation

      // Now already berserk — should not activate again
      state.hp = 50;
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 40, actions2);
      expect(actions2.activateBerserk).not.toHaveBeenCalled();
    });
  });
});
