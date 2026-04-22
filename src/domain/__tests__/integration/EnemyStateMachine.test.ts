import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import { ENEMY_STATE } from '../../constants/BalanceConstants';

/** GDD §4.7 integration: damage → attacked → dying → despawn flow. */
describe('Enemy state machine integration', () => {
  let controller: GameController;

  beforeEach(() => {
    controller = new GameController({ heroType: 'knight', practiceMode: true });
  });

  function injectEnemy(id: string, hp: number, x: number): EnemyModel {
    const model = new EnemyModel({
      id,
      type: 'basic',
      stats: { hp, speed: 0, atk: 0, atkRange: 0, xp: 10, score: 10 },
      lane: 'mid',
      position: { x, y: 360 },
      isElite: false,
    });
    controller.injectEnemyForTest(id, model, new BasicBehavior());
    return model;
  }

  // Knight attack speed 0.8 → 1250ms interval. First tick ≥1250ms guarantees one hit.
  const FIRST_HIT_MS = 1300;

  describe('dying despawn delay (§4.7)', () => {
    it('keeps enemy in map during dying state', () => {
      const m = injectEnemy('e1', 1, 200);
      expect(controller.getEnemyCount()).toBe(1);

      controller.tick(FIRST_HIT_MS);
      expect(m.isDying()).toBe(true);
      // Still in map during 2000ms death phase.
      expect(controller.getEnemyCount()).toBe(1);
    });

    it('removes enemy after dyingTotalDurationMs', () => {
      injectEnemy('e1', 1, 200);
      controller.tick(FIRST_HIT_MS);
      expect(controller.getEnemyCount()).toBe(1);

      // Advance past dying duration (2000ms + margin).
      controller.tick(ENEMY_STATE.dyingTotalDurationMs + 200);
      expect(controller.getEnemyCount()).toBe(0);
    });

    it('dying enemy is not re-targeted by hero', () => {
      const m = injectEnemy('e1', 1, 200);
      controller.tick(FIRST_HIT_MS);
      expect(m.isDying()).toBe(true);

      // Multiple further ticks shouldn't produce extra kill events for same enemy.
      let extraKills = 0;
      for (let i = 0; i < 5; i++) {
        const result = controller.tick(100);
        extraKills += result.events.filter(e => e.type === 'enemy_killed' && e.enemyId === 'e1').length;
      }
      expect(extraKills).toBe(0);
    });
  });

  describe('attacked knockback', () => {
    it('enters attacked state on damage', () => {
      const m = injectEnemy('e1', 5000, 200);  // high HP so it survives the hit
      controller.tick(FIRST_HIT_MS);
      expect(m.getAnimState()).toBe('attacked');
      expect(m.isAlive()).toBe(true);
    });

    it('knockback pushes enemy away from gate', () => {
      const m = injectEnemy('e1', 5000, 200);
      const startX = m.getPosition().x;

      controller.tick(FIRST_HIT_MS);
      // Advance past knockback duration (100ms + margin).
      controller.tick(ENEMY_STATE.knockbackDurationMs + 20);

      expect(m.getPosition().x).toBeGreaterThan(startX);
      expect(m.getPosition().x).toBeCloseTo(startX + ENEMY_STATE.knockbackDistance, 1);
    });

    it('attacked state expires back to walking after staggerDuration', () => {
      const m = injectEnemy('e1', 5000, 200);

      controller.tick(FIRST_HIT_MS);  // damage → attacked
      expect(m.getAnimState()).toBe('attacked');

      // Advance past stagger duration (400ms + margin).
      controller.tick(ENEMY_STATE.staggerDurationMs + 50);
      expect(m.getAnimState()).toBe('walking');
    });
  });
});
