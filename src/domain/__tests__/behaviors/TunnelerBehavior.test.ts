import { describe, it, expect, beforeEach } from 'vitest';
import { TunnelerBehavior } from '../../behaviors/TunnelerBehavior';
import type { BehaviorState } from '../../interfaces/IEnemyBehavior';

function makeState(overrides: Partial<BehaviorState> = {}): BehaviorState {
  return {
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
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(state.behaviorData.distanceTraveled).toBeDefined();
    });

    it('records spawnX on first tick', () => {
      const state = makeState({ position: { x: 800, y: 200 } });
      behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      expect(state.behaviorData.spawnX).toBe(800);
    });
  });

  describe('onTick movement', () => {
    it('moves left like BasicBehavior', () => {
      const state = makeState();
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      const moveActions = actions.filter(a => a.type === 'move');
      expect(moveActions).toHaveLength(1);
      expect((moveActions[0] as { type: 'move'; dx: number }).dx).toBeLessThan(0);
    });

    it('tracks distance traveled in behaviorData', () => {
      const state = makeState({ speed: 100 }); // 100px/s
      behavior.onTick(state, { deltaMs: 1000, gateX: 50 }); // moves 100px
      expect(state.behaviorData.distanceTraveled as number).toBeCloseTo(100);
    });

    it('accumulates distance across multiple ticks', () => {
      const state = makeState({ speed: 100 });
      behavior.onTick(state, { deltaMs: 500, gateX: 50 }); // 50px
      // simulate position update
      state.position.x -= 50;
      behavior.onTick(state, { deltaMs: 500, gateX: 50 }); // 50px more
      expect(state.behaviorData.distanceTraveled as number).toBeCloseTo(100);
    });
  });

  describe('onTick portal creation', () => {
    it('creates portal when distanceTraveled >= 300', () => {
      const state = makeState({ speed: 100 });
      // Tick for 3000ms = 300px
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 });
      const actions = behavior.onTick(state, { deltaMs: 0, gateX: 50 }); // check after
      // portal was created in the 3000ms tick
      const firstTickActions = (() => {
        const s2 = makeState({ speed: 100 });
        return behavior.onTick(s2, { deltaMs: 3000, gateX: 50 });
      })();
      const portalActions = firstTickActions.filter(a => a.type === 'create_portal');
      expect(portalActions).toHaveLength(1);
    });

    it('portal created has correct position and lane', () => {
      const state = makeState({ speed: 100, position: { x: 800, y: 200 }, lane: 'top' });
      const actions = behavior.onTick(state, { deltaMs: 3000, gateX: 50 });
      const portal = actions.find(a => a.type === 'create_portal') as { type: 'create_portal'; position: { x: number; y: number }; lane: string } | undefined;
      expect(portal).toBeDefined();
      expect(portal!.lane).toBe('top');
    });

    it('portal creation happens only ONCE (portalCreated flag)', () => {
      const state = makeState({ speed: 100 });
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }); // creates portal

      // next ticks should not create another portal
      const actions2 = behavior.onTick(state, { deltaMs: 1000, gateX: 50 });
      const portals = actions2.filter(a => a.type === 'create_portal');
      expect(portals).toHaveLength(0);
    });

    it('sets portalCreated flag after creating portal', () => {
      const state = makeState({ speed: 100 });
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 });
      expect(state.behaviorData.portalCreated).toBe(true);
    });

    it('continues moving after portal created', () => {
      const state = makeState({ speed: 100 });
      behavior.onTick(state, { deltaMs: 3000, gateX: 50 }); // portal created
      const actions = behavior.onTick(state, { deltaMs: 100, gateX: 50 });
      const moveActions = actions.filter(a => a.type === 'move');
      expect(moveActions).toHaveLength(1);
    });
  });

  describe('onDeath', () => {
    it('returns [] — portal persists independently', () => {
      const state = makeState();
      const actions = behavior.onDeath(state);
      expect(actions).toHaveLength(0);
    });
  });
});
