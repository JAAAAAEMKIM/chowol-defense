import { describe, it, expect } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';

// HeroCombatSystem is tested via GameController integration to avoid complex wiring.

describe('HeroCombatSystem', () => {
  it('melee hero attack increments getDamageDealt', () => {
    const gc = new GameController({ heroType: 'knight', practiceMode: true });
    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 99999, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 200, y: 360 }, isElite: false,
    });
    gc.injectEnemyForTest('e1', model, new BasicBehavior());
    gc.resetDamageTracking();

    // Tick enough for at least one attack (knight interval ~1250ms)
    for (let i = 0; i < 20; i++) gc.tick(100);

    expect(gc.getDamageDealt()).toBeGreaterThan(0);
  });

  it('ranged hero attack (archer) increments getDamageDealt via projectile hit', () => {
    const gc = new GameController({ heroType: 'archer', practiceMode: true });
    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 99999, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 200, y: 360 }, isElite: false,
    });
    gc.injectEnemyForTest('e1', model, new BasicBehavior());
    gc.resetDamageTracking();

    for (let i = 0; i < 50; i++) gc.tick(100);

    expect(gc.getDamageDealt()).toBeGreaterThan(0);
  });
});
