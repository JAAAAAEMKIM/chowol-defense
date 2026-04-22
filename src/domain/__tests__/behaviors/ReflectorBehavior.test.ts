import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReflectorBehavior } from '../../behaviors/ReflectorBehavior';
import { SPECIAL_MECHANICS } from '../../constants/BalanceConstants';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../../interfaces/IEnemyActionContext';

type MockedActionContext = IEnemyActionContext & {
  [K in keyof IEnemyActionContext]: ReturnType<typeof vi.fn>;
};

function createMockActionContext(): MockedActionContext {
  const mocks = {
    moveEnemy: vi.fn(),
    attackGate: vi.fn(),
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
    hp: 60, maxHp: 60, speed: 75, baseSpeed: 75,
    atk: 6, atkRange: 70,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('ReflectorBehavior', () => {
  let behavior: ReflectorBehavior;

  beforeEach(() => {
    behavior = new ReflectorBehavior();
  });

  describe('initial state (reflection active on spawn)', () => {
    it('starts with reflectActive = true after first onTick', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(state.behaviorData.reflectActive).toBe(true);
    });

    it('sets reflectStartTime = tickTime (after deltaMs accumulation) on initialization', () => {
      const state = makeState();
      state.behaviorData.tickTime = 500;
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      // tickTime is accumulated inside onTick: 500 + 100 = 600
      expect(state.behaviorData.reflectStartTime).toBe(600);
    });

    it('emits reflect_start on first tick', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.emitReflectStart).toHaveBeenCalledWith('test-id');
    });
  });

  describe('onTick while reflecting', () => {
    it('does not emit reflect_end when timer not expired', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init

      state.behaviorData.tickTime = 1000; // 1000ms < 3000ms
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).not.toHaveBeenCalled();
      expect(actions2.moveEnemy).toHaveBeenCalled();
    });

    it('does NOT emit reflect_end before 3000ms', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init

      state.behaviorData.tickTime = 2999;
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).not.toHaveBeenCalled();
    });
  });

  describe('onTick reflect expiry', () => {
    it('emits reflect_end when 3000ms elapsed', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init at t=0

      state.behaviorData.tickTime = 3000; // exactly 3000ms
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).toHaveBeenCalledWith('test-id');
    });

    it('sets reflectActive = false after reflect_end', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1);

      state.behaviorData.tickTime = 3000;
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2);
      expect(state.behaviorData.reflectActive).toBe(false);
    });

    it('does not emit reflect_end again after it has been set to false', () => {
      const state = makeState();
      state.behaviorData.tickTime = 0;
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1);

      state.behaviorData.tickTime = 3000;
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2); // emits reflect_end

      state.behaviorData.tickTime = 4000;
      const actions3 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions3);
      expect(actions3.emitReflectEnd).not.toHaveBeenCalled();
    });
  });

  describe('onDamaged', () => {
    it('does nothing — damage reflection is handled by game controller', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onDamaged(state, 20, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.attackGate).not.toHaveBeenCalled();
    });
  });

  describe('§4.5 Reflector 반사 비율 1.0 (GDD)', () => {
    it('isReflecting({reflectActive: true})는 true', () => {
      expect(behavior.isReflecting({ reflectActive: true })).toBe(true);
    });

    it('isReflecting({reflectActive: false})는 false', () => {
      expect(behavior.isReflecting({ reflectActive: false })).toBe(false);
    });

    it('isReflecting({})는 false (undefined → 미반사)', () => {
      expect(behavior.isReflecting({})).toBe(false);
    });

    it('SPECIAL_MECHANICS.reflector.reflectRatio는 1.0 (100% 반사)', () => {
      expect(SPECIAL_MECHANICS.reflector.reflectRatio).toBe(1.0);
    });
  });
});
