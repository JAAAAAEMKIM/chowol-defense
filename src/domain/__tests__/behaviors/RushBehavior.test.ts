import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RushBehavior } from '../../behaviors/RushBehavior';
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
    hp: 30,
    maxHp: 30,
    speed: 80,
    baseSpeed: 80,
    atk: 5,
    atkRange: 60,
    position: { x: 500, y: 300 },
    lane: 'top',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('RushBehavior', () => {
  let behavior: RushBehavior;

  beforeEach(() => {
    behavior = new RushBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy when not frozen and out of attack range', () => {
      const state = makeState({ speed: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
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

    it('calls beginMeleeAttack when in range', () => {
      const state = makeState({ position: { x: 80, y: 300 }, atkRange: 60, atk: 5 });
      // 80 <= 50 + 60 = 110 → attack
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 5);
    });

    it('uses speed correctly — moveEnemy called with same deltaMs regardless of speed', () => {
      // speed is read from model.move() in GameController, behavior just delegates
      const slowState = makeState({ speed: 80 });
      const fastState = makeState({ speed: 150 });
      const context = { deltaMs: 1000, gateX: 50 };

      const slowActions = createMockActionContext();
      const fastActions = createMockActionContext();
      behavior.onTick(slowState, context, slowActions);
      behavior.onTick(fastState, context, fastActions);

      expect(slowActions.moveEnemy).toHaveBeenCalledWith('test-id', 1000);
      expect(fastActions.moveEnemy).toHaveBeenCalledWith('test-id', 1000);
    });
  });

  describe('onDamaged', () => {
    it('does nothing', () => {
      const actions = createMockActionContext();
      behavior.onDamaged(makeState(), 5, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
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
