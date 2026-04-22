import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SplitBehavior } from '../../behaviors/SplitBehavior';
import { ENEMY_BASE_STATS } from '../../constants/BalanceConstants';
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
    hp: 80,
    maxHp: 80,
    speed: 65,
    baseSpeed: 65,
    atk: 10,
    atkRange: 70,
    position: { x: 400, y: 300 },
    lane: 'mid',
    isFrozen: false,
    animState: 'walking',
    isDying: false,
    ...overrides,
  };
}

describe('SplitBehavior', () => {
  let behavior: SplitBehavior;

  beforeEach(() => {
    behavior = new SplitBehavior();
  });

  describe('onTick', () => {
    it('calls moveEnemy when not frozen and out of attack range', () => {
      const state = makeState();
      const context = { deltaMs: 1000, gateX: 50 };
      // 400 > 50 + 70 = 120 → move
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
      const state = makeState({ position: { x: 100, y: 300 }, atk: 10, atkRange: 70 });
      // 100 <= 50 + 70 = 120 → attack
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions);
      expect(actions.beginMeleeAttack).toHaveBeenCalledWith('test-id', 10);
    });
  });

  describe('onDeath', () => {
    it('calls splitEnemy with 2 children', () => {
      const state = makeState({ hp: 0 });
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      expect(actions.splitEnemy).toHaveBeenCalledTimes(1);
      const [enemyId, children] = (actions.splitEnemy as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(enemyId).toBe('test-id');
      expect(children).toHaveLength(2);
    });

    it('children have correct split_child stats', () => {
      const state = makeState({ hp: 0 });
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      const [, children] = (actions.splitEnemy as ReturnType<typeof vi.fn>).mock.calls[0];
      const childStats = ENEMY_BASE_STATS.split_child;
      for (const child of children) {
        expect(child.stats).toEqual(childStats);
        expect(child.stats.hp).toBe(25);
        expect(child.stats.speed).toBe(100);
        expect(child.stats.atk).toBe(4);
        expect(child.stats.atkRange).toBe(60);
        expect(child.stats.xp).toBe(5);
        expect(child.stats.score).toBe(5);
      }
    });

    it('children inherit parent lane', () => {
      const state = makeState({ hp: 0, lane: 'top' });
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      const [, children] = (actions.splitEnemy as ReturnType<typeof vi.fn>).mock.calls[0];
      for (const child of children) {
        expect(child.lane).toBe('top');
      }
    });

    it('children spawn at parent position', () => {
      const pos = { x: 234, y: 180 };
      const state = makeState({ hp: 0, position: pos });
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      const [, children] = (actions.splitEnemy as ReturnType<typeof vi.fn>).mock.calls[0];
      for (const child of children) {
        expect(child.position).toEqual(pos);
      }
    });
  });

  describe('onDamaged', () => {
    it('does nothing', () => {
      const actions = createMockActionContext();
      behavior.onDamaged(makeState(), 10, actions);
      expect(actions.splitEnemy).not.toHaveBeenCalled();
    });
  });
});
