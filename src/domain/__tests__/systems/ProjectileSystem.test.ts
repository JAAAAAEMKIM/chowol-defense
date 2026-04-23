import { describe, it, expect } from 'vitest';
import { ProjectileSystem } from '../../services/systems/ProjectileSystem';
import { LaneManager } from '../../services/LaneManager';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { SystemContext } from '../../services/systems/SystemContext';
import type { GameEvent } from '../../services/GameController';

function makeCtx(laneManager: LaneManager, overrides: Partial<SystemContext> = {}): SystemContext {
  return {
    hero: {} as never,
    gate: { isDestroyed: () => false, takeDamage: (_d: number, _r?: number) => _d, getHp: () => 1000, heal: () => {} } as never,
    laneManager,
    elapsedMs: 1000,
    deltaMs: 100,
    events: [],
    augment: { getGateDamageReduction: () => 0, processGateReflect: () => 0, getAttackModifiers: () => ({}) } as never,
    combat: {} as never,
    factory: {} as never,
    spawner: {} as never,
    clock: {} as never,
    score: {} as never,
    xp: {} as never,
    practiceMode: false,
    totalScore: 0,
    augmentTiers: [],
    killEnemy: () => {},
    ...overrides,
  };
}

describe('ProjectileSystem', () => {
  it('tickEnemy: projectile hits gate and emits gate_damaged + projectile_hit_gate', () => {
    const laneManager = new LaneManager();
    const ps = new ProjectileSystem();
    ps.wireProcessKill(() => {});
    ps.wireBeginDyingFor(() => {});
    ps.wireApplyAttackAugmentEffects(() => {});
    ps.wireProcessTargetReactions(() => {});

    const events: GameEvent[] = [];
    const ctx = makeCtx(laneManager, { events, deltaMs: 1000 });

    // Add a dummy enemy at the spawner position to satisfy spawnEnemyProjectile
    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 100, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 200, y: 360 }, isElite: false,
    });
    laneManager.addEnemy({ id: 'e1', model, behavior: new BasicBehavior() });

    // Spawn projectile very close to gate (wallX=110 by default in LAYOUT)
    ps.spawnEnemyProjectile('e1', 50, 1000, events, ctx);
    // Tick with 1000ms — projectile moves 1000px, well past gate
    ps.tickEnemy(ctx);

    expect(events.some(e => e.type === 'projectile_hit_gate')).toBe(true);
    expect(events.some(e => e.type === 'gate_damaged')).toBe(true);
  });

  it('getEnemyProjectiles / getHeroProjectiles return readonly arrays', () => {
    const ps = new ProjectileSystem();
    expect(Array.isArray(ps.getEnemyProjectiles())).toBe(true);
    expect(Array.isArray(ps.getHeroProjectiles())).toBe(true);
  });
});
