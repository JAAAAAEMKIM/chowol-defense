import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PhantomBehavior } from '../../behaviors/PhantomBehavior';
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
    hp: 90, maxHp: 90, speed: 60, baseSpeed: 60,
    atk: 8, atkRange: 70,
    position: { x: 500, y: 300 },
    lane: 'mid',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('PhantomBehavior', () => {
  let behavior: PhantomBehavior;

  beforeEach(() => {
    behavior = new PhantomBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy like BasicBehavior', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 100);
    });

    it('calls beginMeleeAttack when in range', () => {
      const state = makeState({ position: { x: 100, y: 200 } });
      // First tick attacks immediately (elapsedTime=0 >= lastAttackTime=-1000 → fire)
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 8);
    });
  });

  describe('onDamaged', () => {
    it('spawns a clone on first hit (no cooldown)', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.spawnClone).toHaveBeenCalledTimes(1);
    });

    it('clone spawns at enemy current position and lane', () => {
      const state = makeState({ position: { x: 500, y: 300 }, lane: 'top' });
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.spawnClone).toHaveBeenCalledWith('test-id', {
        position: { x: 500, y: 300 },
        lane: 'top',
      });
    });

    it('respects 5s cooldown — returns [] within cooldown', () => {
      const state = makeState({ position: { x: 500, y: 300 } });
      // Advance tickTime to 0 (no tick needed — tickTime starts at 0)
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1); // clone at t=0

      // Advance 4000ms (still within 5000ms cooldown)
      behavior.onTick(state, { deltaMs: 4000, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      expect(actions2.spawnClone).not.toHaveBeenCalled();
    });

    it('does nothing within cooldown period', () => {
      const state = makeState({ position: { x: 500, y: 300 } });
      // Advance tickTime to 1000ms before first clone
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, createMockActionContext());
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1); // clone at t=1000

      // Advance 4999ms more (total 5999ms, only 4999ms since clone)
      behavior.onTick(state, { deltaMs: 4999, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      expect(actions2.spawnClone).not.toHaveBeenCalled();
    });

    it('can spawn again after cooldown expires', () => {
      const state = makeState({ position: { x: 500, y: 300 } });
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1); // clone at t=0

      // Advance exactly 5000ms
      behavior.onTick(state, { deltaMs: 5000, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      expect(actions2.spawnClone).toHaveBeenCalledTimes(1);
    });
  });
});
