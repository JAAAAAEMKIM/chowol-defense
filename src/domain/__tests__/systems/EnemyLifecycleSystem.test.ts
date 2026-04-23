import { describe, it, expect } from 'vitest';
import { EnemyLifecycleSystem } from '../../services/systems/EnemyLifecycleSystem';
import { LaneManager } from '../../services/LaneManager';
import { EnemyFactory } from '../../services/EnemyFactory';
import { GameClock } from '../../services/GameClock';
import { SpawnScheduler } from '../../services/SpawnScheduler';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { SystemContext } from '../../services/systems/SystemContext';
import type { GameEvent } from '../../services/GameController';

function makeCtx(overrides: Partial<SystemContext> = {}): SystemContext {
  const laneManager = new LaneManager();
  return {
    hero: { getLane: () => 'mid', getStats: () => ({}), getEffectiveAtk: () => 10, tickCooldowns: () => {}, tickBuffs: () => {}, getAttackInterval: () => 1000, heroType: 'knight', getAoeRadius: () => 0, isSkillReady: () => false, startCooldown: () => {}, setLane: () => {}, getHpPercent: () => 1 } as never,
    gate: { isDestroyed: () => false, takeDamage: () => 0, getHp: () => 1000, heal: () => {} } as never,
    laneManager,
    elapsedMs: 1000,
    deltaMs: 100,
    events: [],
    augment: { getGateDamageReduction: () => 0, processGateReflect: () => 0, tick: () => ({ turretAttacks: [], gateHeal: 0, groundEffectDamage: new Map(), auraEffects: [] }), getAttackModifiers: () => ({}) } as never,
    combat: {} as never,
    factory: new EnemyFactory(),
    spawner: new SpawnScheduler(),
    clock: new GameClock(),
    score: { calculateFinalScore: () => 9999, calculateKillScore: () => 0 } as never,
    xp: {} as never,
    practiceMode: false,
    totalScore: 0,
    augmentTiers: [],
    killEnemy: () => {},
    ...overrides,
  };
}

describe('EnemyLifecycleSystem', () => {
  it('tickSpawn: adds enemy to laneManager and emits enemy_spawned', () => {
    const laneManager = new LaneManager();
    const system = new EnemyLifecycleSystem(laneManager, new EnemyFactory(), new GameClock(), new SpawnScheduler());
    system.wireProcessKill(() => {});

    const events: GameEvent[] = [];
    // Force spawn by calling with elapsedMs=2000 (first spawn threshold)
    const ctx = makeCtx({ laneManager, elapsedMs: 2000, events });
    // Call multiple times — first call past threshold triggers spawn
    system.tickSpawn(ctx);
    const spawned = events.filter(e => e.type === 'enemy_spawned');
    // SpawnScheduler generates at least 1 enemy after 2s
    expect(spawned.length).toBeGreaterThan(0);
    expect(laneManager.getAllEnemies().size).toBeGreaterThan(0);
  });

  it('tickAI: dying enemy is removed after despawn delay', () => {
    const laneManager = new LaneManager();
    const system = new EnemyLifecycleSystem(laneManager, new EnemyFactory(), new GameClock(), new SpawnScheduler());
    system.wireProcessKill(() => {});

    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 1, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 500, y: 360 }, isElite: false,
    });
    model.enterDying(0); // dying at t=0
    laneManager.addEnemy({ id: 'e1', model, behavior: new BasicBehavior() });

    const events: GameEvent[] = [];
    // shouldDespawn returns true after 2000ms — tick at 2001ms
    const ctx = makeCtx({ laneManager, elapsedMs: 2001, events });
    system.tickAI(ctx);

    expect(laneManager.getAllEnemies().size).toBe(0);
  });

  it('tickGameOver: emits game_over when gate is destroyed (non-practice)', () => {
    const laneManager = new LaneManager();
    const system = new EnemyLifecycleSystem(laneManager, new EnemyFactory(), new GameClock(), new SpawnScheduler());
    system.wireProcessKill(() => {});

    const events: GameEvent[] = [];
    const ctx = makeCtx({
      laneManager,
      events,
      gate: { isDestroyed: () => true, takeDamage: () => 0, getHp: () => 0, heal: () => {} } as never,
      practiceMode: false,
      totalScore: 100,
      augmentTiers: [],
    });

    system.tickGameOver(ctx);

    const gameOver = events.find(e => e.type === 'game_over');
    expect(gameOver).toBeDefined();
  });
});
