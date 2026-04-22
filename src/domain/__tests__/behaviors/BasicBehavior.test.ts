import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../../interfaces/IEnemyActionContext';

function createMockActionContext(): IEnemyActionContext & Record<keyof IEnemyActionContext, ReturnType<typeof vi.fn>> {
  return {
    moveEnemy: vi.fn(),
    attackGate: vi.fn(),
    shiftLane: vi.fn(),
    activateBerserk: vi.fn(),
    spawnClone: vi.fn(),
    emitReflectStart: vi.fn(),
    emitReflectEnd: vi.fn(),
    createPortal: vi.fn(),
    splitEnemy: vi.fn(),
  } as any;
}

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
    enemyId: 'test-id',
    hp: 50,
    maxHp: 50,
    speed: 80,
    baseSpeed: 80,
    atk: 8,
    atkRange: 80,
    position: { x: 500, y: 300 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('BasicBehavior', () => {
  let behavior: BasicBehavior;

  beforeEach(() => {
    behavior = new BasicBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy when not frozen and out of attack range', () => {
      const state = makeState({ position: { x: 500, y: 300 }, speed: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = createMockActionContext();
      // position.x (500) > gateX (50) + atkRange (80) = 130 → should move
      behavior.onTick(state, context, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 1000);
      expect(actions.attackGate).not.toHaveBeenCalled();
    });

    it('does nothing when frozen', () => {
      const state = makeState({ isFrozen: true, position: { x: 500, y: 300 } });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = createMockActionContext();
      behavior.onTick(state, context, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.attackGate).not.toHaveBeenCalled();
    });

    it('calls attackGate when in attack range', () => {
      // position.x <= gateX + atkRange: 100 <= 50 + 80 = 130 → attack
      const state = makeState({ position: { x: 100, y: 300 }, atk: 8, atkRange: 80 });
      const context = { deltaMs: 1000, gateX: 50 };
      const actions = createMockActionContext();
      behavior.onTick(state, context, actions);
      expect(actions.attackGate).toHaveBeenCalledWith('test-id', 8);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
    });

    it('respects 1-second attack cooldown', () => {
      const freshState = makeState({
        position: { x: 100, y: 300 },
        atk: 8,
        atkRange: 80,
        behaviorData: {},
      });
      const ctx = { deltaMs: 16, gateX: 50 };
      const actions = createMockActionContext();
      behavior.onTick(freshState, ctx, actions);
      expect(actions.attackGate).toHaveBeenCalledTimes(1);

      // Immediately after, within 1000ms
      const actions2 = createMockActionContext();
      behavior.onTick(freshState, { deltaMs: 500, gateX: 50 }, actions2);
      expect(actions2.attackGate).not.toHaveBeenCalled();
    });

    it('allows attack again after cooldown expires', () => {
      const state = makeState({
        position: { x: 100, y: 300 },
        atk: 8,
        atkRange: 80,
        behaviorData: {},
      });
      const ctx = { deltaMs: 16, gateX: 50 };
      const actions1 = createMockActionContext();
      behavior.onTick(state, ctx, actions1); // first attack sets lastAttackTime

      // Simulate 1000ms+ passing
      const lastAttackTime = state.behaviorData.lastAttackTime as number;
      state.behaviorData.lastAttackTime = lastAttackTime - 1001;

      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 16, gateX: 50 }, actions2);
      expect(actions2.attackGate).toHaveBeenCalledWith('test-id', 8);
    });
  });

  describe('onDamaged', () => {
    it('does nothing (no special behavior)', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onDamaged(state, 10, actions);
      expect(actions.moveEnemy).not.toHaveBeenCalled();
      expect(actions.attackGate).not.toHaveBeenCalled();
    });
  });

  describe('onDeath', () => {
    it('does nothing (no special behavior)', () => {
      const state = makeState({ hp: 0 });
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      expect(actions.splitEnemy).not.toHaveBeenCalled();
    });
  });
});
