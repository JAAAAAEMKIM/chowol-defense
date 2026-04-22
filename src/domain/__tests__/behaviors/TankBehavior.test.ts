import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TankBehavior } from '../../behaviors/TankBehavior';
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
    hp: 250,
    maxHp: 250,
    speed: 40,
    baseSpeed: 40,
    atk: 18,
    atkRange: 100,
    position: { x: 500, y: 300 },
    lane: 'bottom',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('TankBehavior', () => {
  let behavior: TankBehavior;

  beforeEach(() => {
    behavior = new TankBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy when not frozen and out of attack range', () => {
      const state = makeState({ speed: 40 });
      const context = { deltaMs: 1000, gateX: 50 };
      // 500 > 50 + 100 = 150 → move
      const actions = createMockActionContext();
      behavior.onTick(state, context, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 1000);
    });

    it('does nothing when frozen', () => {
      const state = makeState({ isFrozen: true });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.beginMeleeAttack).not.toHaveBeenCalled();
    });

    it('calls beginMeleeAttack when in range with correct atk value', () => {
      // position.x (120) <= gateX (50) + atkRange (100) = 150 → attack
      const state = makeState({ position: { x: 120, y: 300 }, atk: 18, atkRange: 100 });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 18);
    });
  });

  describe('onDamaged', () => {
    it('does nothing', () => {
      const actions = createMockActionContext();
      behavior.onDamaged(makeState(), 20, actions);
      expect(actions.activateBerserk).not.toHaveBeenCalled();
    });
  });

  describe('onDeath', () => {
    it('does nothing', () => {
      const actions = createMockActionContext();
      behavior.onDeath(makeState({ hp: 0 }), actions);
      expect(actions.splitEnemy).not.toHaveBeenCalled();
    });
  });
});
