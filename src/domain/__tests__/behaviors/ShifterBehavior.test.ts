import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ShifterBehavior } from '../../behaviors/ShifterBehavior';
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
    hp: 70, maxHp: 70, speed: 70, baseSpeed: 70,
    atk: 7, atkRange: 75,
    position: { x: 600, y: 200 },
    lane: 'mid',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('ShifterBehavior', () => {
  let behavior: ShifterBehavior;

  beforeEach(() => {
    behavior = new ShifterBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy when not in attack range', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 100);
    });

    it('calls beginMeleeAttack when in range', () => {
      const state = makeState({ position: { x: 100, y: 200 } });
      // First tick: attacks immediately (elapsedTime starts at 0, lastAttackTime at -1000)
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 7);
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
    it('shifts to mid when in top lane', () => {
      const state = makeState({ lane: 'top' });
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.shiftLane).toHaveBeenCalledWith('test-id', 'mid');
    });

    it('shifts to mid when in bottom lane', () => {
      const state = makeState({ lane: 'bottom' });
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.shiftLane).toHaveBeenCalledWith('test-id', 'mid');
    });

    it('shifts to top or bottom when in mid lane', () => {
      const state = makeState({ lane: 'mid' });
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.shiftLane).toHaveBeenCalledTimes(1);
      const toLane = (actions.shiftLane as ReturnType<typeof vi.fn>).mock.calls[0][1];
      expect(['top', 'bottom']).toContain(toLane);
    });

    it('alternates direction from mid: top then bottom', () => {
      const state = makeState({ lane: 'mid' });
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1);
      const firstLane = (actions1.shiftLane as ReturnType<typeof vi.fn>).mock.calls[0][1];

      // expire cooldown by advancing tickTime 2000ms via onTick
      behavior.onTick(state, { deltaMs: 2000, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      const secondLane = (actions2.shiftLane as ReturnType<typeof vi.fn>).mock.calls[0][1];

      expect(firstLane).not.toBe(secondLane);
      expect(['top', 'bottom']).toContain(firstLane);
      expect(['top', 'bottom']).toContain(secondLane);
    });

    it('respects 2s cooldown — does nothing within cooldown', () => {
      const state = makeState();
      // Advance 1000ms then shift
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, createMockActionContext());
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1); // first shift at t=1000

      // Advance 1500ms more — only 1500ms elapsed since shift < 2000ms cooldown
      behavior.onTick(state, { deltaMs: 1500, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      expect(actions2.shiftLane).not.toHaveBeenCalled();
    });

    it('can shift again after cooldown expires', () => {
      const state = makeState();
      const actions1 = createMockActionContext();
      behavior.onDamaged(state, 10, actions1); // shift at t=0

      // Advance exactly 2000ms
      behavior.onTick(state, { deltaMs: 2000, gateX: 50 }, createMockActionContext());
      const actions2 = createMockActionContext();
      behavior.onDamaged(state, 10, actions2);
      expect(actions2.shiftLane).toHaveBeenCalledTimes(1);
    });
  });
});
