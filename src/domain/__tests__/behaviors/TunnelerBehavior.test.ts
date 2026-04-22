import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TunnelerBehavior } from '../../behaviors/TunnelerBehavior';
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
    hp: 100, maxHp: 100, speed: 55, baseSpeed: 55,
    atk: 5, atkRange: 60,
    position: { x: 800, y: 200 },
    lane: 'mid',
    isFrozen: false,
    behaviorData: {},
    ...overrides,
  };
}

describe('TunnelerBehavior', () => {
  let behavior: TunnelerBehavior;

  beforeEach(() => {
    behavior = new TunnelerBehavior();
  });

  describe('onTick initialization', () => {
    it('initializes distanceTraveled = 0 on first tick', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(state.behaviorData.distanceTraveled).toBeDefined();
    });

    it('records spawnX on first tick', () => {
      const state = makeState({ position: { x: 800, y: 200 } });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(state.behaviorData.spawnX).toBe(800);
    });
  });

  describe('onTick movement', () => {
    it('calls moveEnemy like BasicBehavior', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions);
      expect(actions.moveEnemy).toHaveBeenCalledWith('test-id', 100);
    });

    it('tracks distance traveled in behaviorData', () => {
      const state = makeState({ speed: 100 }); // 100px/s
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions); // moves 100px
      expect(state.behaviorData.distanceTraveled as number).toBeCloseTo(100);
    });

    it('accumulates distance across multiple ticks', () => {
      const state = makeState({ speed: 100 });
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 500, gateX: 50 }, actions1); // 50px
      // simulate position update
      state.position.x -= 50;
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 500, gateX: 50 }, actions2); // 50px more
      expect(state.behaviorData.distanceTraveled as number).toBeCloseTo(100);
    });
  });

  describe('onTick portal creation', () => {
    it('creates portal when distanceTraveled >= 300', () => {
      const state = makeState({ speed: 100 });
      const actions = createMockActionContext();
      // Tick for 3000ms = 300px
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions);
      expect(actions.createPortal).toHaveBeenCalledTimes(1);
    });

    it('portal created has correct position and lane', () => {
      const state = makeState({ speed: 100, position: { x: 800, y: 200 }, lane: 'top' });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions);
      expect(actions.createPortal).toHaveBeenCalledWith(
        'test-id',
        expect.objectContaining({ x: expect.any(Number), y: 200 }),
        'top',
      );
    });

    it('portal creation happens only ONCE (portalCreated flag)', () => {
      const state = makeState({ speed: 100 });
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions1); // creates portal

      // next ticks should not create another portal
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }, actions2);
      expect(actions2.createPortal).not.toHaveBeenCalled();
    });

    it('sets portalCreated flag after creating portal', () => {
      const state = makeState({ speed: 100 });
      const actions = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions);
      expect(state.behaviorData.portalCreated).toBe(true);
    });

    it('continues moving after portal created', () => {
      const state = makeState({ speed: 100 });
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions1); // portal created
      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 100, gateX: 50 }, actions2);
      expect(actions2.moveEnemy).toHaveBeenCalledWith('test-id', 100);
    });
  });

  describe('onDeath', () => {
    it('does nothing — portal persists independently', () => {
      const state = makeState();
      const actions = createMockActionContext();
      behavior.onDeath(state, actions);
      expect(actions.createPortal).not.toHaveBeenCalled();
      expect(actions.splitEnemy).not.toHaveBeenCalled();
    });
  });

  describe('§4.5 Tunneler 포탈 상수 (GDD)', () => {
    it('SPECIAL_MECHANICS.tunneler.portalHp는 50', () => {
      expect(SPECIAL_MECHANICS.tunneler.portalHp).toBe(50);
    });

    it('SPECIAL_MECHANICS.tunneler.maxPortalPairs는 2', () => {
      expect(SPECIAL_MECHANICS.tunneler.maxPortalPairs).toBe(2);
    });

    it('portalCreated 플래그로 포탈은 1회만 생성됨 (portalCreated=true 이후 미호출)', () => {
      // maxPortalPairs 구현이 portalCreated 플래그 방식으로 1회 제한 적용됨
      const state = makeState({ speed: 100 });
      const actions1 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions1); // 300px → portal 생성
      expect(actions1.createPortal).toHaveBeenCalledTimes(1);

      const actions2 = createMockActionContext();
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }, actions2); // 이미 portalCreated=true
      expect(actions2.createPortal).not.toHaveBeenCalled();
    });
  });
});
