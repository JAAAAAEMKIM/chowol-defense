import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import { triggerFirstHeroHit, advanceTo, spawnEnemyAt } from './game';

describe('helpers/game', () => {
  let gc: GameController;

  beforeEach(() => {
    gc = new GameController({ heroType: 'knight', practiceMode: true });
  });

  describe('triggerFirstHeroHit', () => {
    it('observes enemy_damaged event after knight attacks bandit', () => {
      const model = new EnemyModel({
        id: 'e1',
        type: 'basic',
        stats: { hp: 5000, speed: 0, atk: 0, atkRange: 0, xp: 10, score: 10 },
        lane: 'mid',
        position: { x: 200, y: 360 },
        isElite: false,
      });
      gc.injectEnemyForTest('e1', model, new BasicBehavior());

      // Should not throw — damage event is observed within cap
      expect(() => triggerFirstHeroHit(gc)).not.toThrow();
      expect(model.getHp()).toBeLessThan(5000);
    });

    it('throws when no enemy is present to damage', () => {
      // No enemy injected — hero has nothing to hit, so no enemy_damaged ever fires
      expect(() => triggerFirstHeroHit(gc, 500)).toThrow('triggerFirstHeroHit: no enemy_damaged within 500ms');
    });
  });

  describe('advanceTo', () => {
    it('advances elapsed time to target', () => {
      expect(gc.getElapsedMs()).toBe(0);

      advanceTo(gc, 100);
      expect(gc.getElapsedMs()).toBeGreaterThanOrEqual(100);

      advanceTo(gc, 250);
      expect(gc.getElapsedMs()).toBeGreaterThanOrEqual(250);
    });

    it('is no-op when already past target', () => {
      advanceTo(gc, 100);
      const elapsed = gc.getElapsedMs();
      advanceTo(gc, 50);
      expect(gc.getElapsedMs()).toBe(elapsed);
    });
  });

  describe('spawnEnemyAt', () => {
    it('injects enemy and returns model', () => {
      const model = new EnemyModel({
        id: 'e1',
        type: 'basic',
        stats: { hp: 100, speed: 0, atk: 0, atkRange: 0, xp: 10, score: 10 },
        lane: 'mid',
        position: { x: 300, y: 360 },
        isElite: false,
      });

      const returned = spawnEnemyAt(gc, 'e1', model, new BasicBehavior());
      expect(returned).toBe(model);
      expect(gc.getEnemies().length).toBe(1);
    });
  });
});
