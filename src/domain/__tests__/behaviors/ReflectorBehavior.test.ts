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
    hp: 60, maxHp: 60, speed: 75, baseSpeed: 75,
    atk: 6, atkRange: 70,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('ReflectorBehavior', () => {
  let behavior: ReflectorBehavior;

  beforeEach(() => {
    behavior = new ReflectorBehavior();
  });

  describe('initial state (reflection active on spawn)', () => {
    it('starts with isReflecting() = true after first onTick', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(behavior.isReflecting()).toBe(true);
    });

    it('sets reflectStartTime = tickTime (after deltaMs accumulation) on initialization', () => {
      const state = makeState();
      // Advance 500ms first, then tick with 100ms → tickTime becomes 600ms at init
      behavior.onTick(state, { deltaMs: 500, gateX: 50 }, createMockActionContext());
      // Second tick: reflectActive already initialized, no re-init
      // Instead: fresh behavior, first tick with deltaMs=600 → tickTime=600 at init
      const b2 = new ReflectorBehavior();
      const actions = createMockActionContext();
      b2.onTick(state, { deltaMs: 600, gateX: 50 }, actions);
      // emitReflectStart was called on first tick → reflectStartTime = 600
      expect(actions.emitReflectStart).toHaveBeenCalledWith('test-id');
      // Verify reflect expires at 600 + reflectDuration
      const { reflectDuration } = SPECIAL_MECHANICS.reflector;
      const actionsExpiry = createMockActionContext();
      b2.onTick(state, { deltaMs: reflectDuration, gateX: 50 }, actionsExpiry);
      expect(actionsExpiry.emitReflectEnd).toHaveBeenCalledWith('test-id');
    });

    it('emits reflect_start on first tick', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.emitReflectStart).toHaveBeenCalledWith('test-id');
    });
  });

  describe('onTick while reflecting', () => {
    it('does not emit reflect_end when timer not expired', () => {
      const state = makeState();
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init at t=100

      // 1000ms more — total 1100ms, well within 3000ms
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).not.toHaveBeenCalled();
      expect(actions2.moveEnemy).toHaveBeenCalled();
    });

    it('does NOT emit reflect_end before 3000ms', () => {
      const state = makeState();
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init at t=100

      // Advance to t=3099 (2999ms after init at 100ms)
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 2999, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).not.toHaveBeenCalled();
    });
  });

  describe('onTick reflect expiry', () => {
    it('emits reflect_end when 3000ms elapsed', () => {
      const state = makeState();
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions1); // init at t=100

      // Advance 3000ms → tickTime = 3100 >= reflectStartTime(100) + 3000
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions2);
      expect(actions2.emitReflectEnd).toHaveBeenCalledWith('test-id');
    });

    it('sets isReflecting() = false after reflect_end', () => {
      const state = makeState();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, createMockActionContext()); // init at t=100
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, createMockActionContext()); // expire
      expect(behavior.isReflecting()).toBe(false);
    });

    it('does not emit reflect_end again after it has been set to false', () => {
      const state = makeState();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, createMockActionContext()); // init
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, createMockActionContext()); // expire

      const actions3 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions3);
      expect(actions3.emitReflectEnd).not.toHaveBeenCalled();
    });
  });

  describe('onDamaged', () => {
    it('does nothing — damage reflection is handled by game controller', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onDamaged(state, 20, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.beginMeleeAttack).not.toHaveBeenCalled();
    });
  });

  describe('§4.5 Reflector 반사 비율 1.0 (GDD)', () => {
    it('isReflecting() is true before reflect duration expires', () => {
      const state = makeState();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, createMockActionContext());
      expect(behavior.isReflecting()).toBe(true);
    });

    it('isReflecting() is false after reflect duration expires', () => {
      const state = makeState();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, createMockActionContext());
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, createMockActionContext());
      expect(behavior.isReflecting()).toBe(false);
    });

    it('isReflecting() is false before first tick (undefined → not reflecting)', () => {
      expect(behavior.isReflecting()).toBe(false);
    });

    it('SPECIAL_MECHANICS.reflector.reflectRatio는 1.0 (100% 반사)', () => {
      expect(SPECIAL_MECHANICS.reflector.reflectRatio).toBe(1.0);
    });
  });
});
