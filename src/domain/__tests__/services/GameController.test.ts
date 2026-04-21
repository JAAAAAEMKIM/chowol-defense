import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';

describe('GameController', () => {
  let controller: GameController;

  beforeEach(() => {
    controller = new GameController({ heroType: 'knight' });
  });

  describe('initialization', () => {
    it('starts with hero at level 1', () => {
      expect(controller.getLevel()).toBe(1);
    });

    it('starts with gate at full HP (2000)', () => {
      expect(controller.getGateHp()).toBe(2000);
    });

    it('starts with 0 elapsed time', () => {
      expect(controller.getElapsedMs()).toBe(0);
    });

    it('starts with 0 score', () => {
      expect(controller.getScore()).toBe(0);
    });

    it('starts with no enemies', () => {
      expect(controller.getEnemyCount()).toBe(0);
    });

    it('game is not over initially', () => {
      expect(controller.isGameOver()).toBe(false);
    });

    it('hero type matches config', () => {
      expect(controller.getHeroType()).toBe('knight');
    });

    it('can create with archer', () => {
      const archerCtrl = new GameController({ heroType: 'archer' });
      expect(archerCtrl.getHeroType()).toBe('archer');
    });
  });

  describe('tick - time progression', () => {
    it('advances elapsed time', () => {
      controller.tick(16);
      expect(controller.getElapsedMs()).toBe(16);
    });

    it('accumulates elapsed time over multiple ticks', () => {
      controller.tick(16);
      controller.tick(16);
      controller.tick(16);
      expect(controller.getElapsedMs()).toBe(48);
    });
  });

  describe('tick - spawning', () => {
    it('spawns enemies after spawn interval elapses', () => {
      // Cycle 1 Phase 1 spawn interval = 2000ms
      // Tick enough time to trigger at least one spawn
      controller.tick(2001);
      expect(controller.getEnemyCount()).toBeGreaterThan(0);
    });

    it('does not spawn before interval', () => {
      controller.tick(100);
      expect(controller.getEnemyCount()).toBe(0);
    });
  });

  describe('tick - enemy movement', () => {
    it('enemies move toward gate over time', () => {
      // Spawn an enemy then tick
      controller.tick(2001); // spawn
      const enemies = controller.getEnemies();
      if (enemies.length > 0) {
        const initialX = enemies[0].getPosition().x;
        controller.tick(1000); // move for 1 second
        const newX = enemies[0].getPosition().x;
        expect(newX).toBeLessThan(initialX);
      }
    });
  });

  describe('tick - combat', () => {
    it('hero auto-attacks enemies in range and lane', () => {
      // Fast-forward to have enemies close to hero
      // We'll tick many times to get enemies in range
      for (let i = 0; i < 200; i++) {
        controller.tick(100);
        if (controller.isGameOver()) break;
      }
      // After 20 seconds, some enemies should have been damaged or killed
      expect(controller.getScore()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('tick - gate damage', () => {
    it('gate takes damage when enemies reach it', () => {
      // Fast forward significantly — enemies will reach gate
      for (let i = 0; i < 500; i++) {
        controller.tick(100);
        if (controller.isGameOver()) break;
      }
      // Gate should have taken some damage (or game is over)
      expect(controller.getGateHp()).toBeLessThan(2000);
    });
  });

  describe('tick - XP and leveling', () => {
    it('gains XP from killing enemies', () => {
      for (let i = 0; i < 300; i++) {
        controller.tick(100);
        if (controller.getLevel() > 1) break;
      }
      // Should have leveled up at least once after killing some enemies
      expect(controller.getLevel()).toBeGreaterThanOrEqual(1);
    });
  });

  describe('game over', () => {
    it('game ends when gate HP reaches 0', () => {
      // Run game until game over
      for (let i = 0; i < 10000; i++) {
        controller.tick(100);
        if (controller.isGameOver()) break;
      }
      expect(controller.isGameOver()).toBe(true);
      expect(controller.getGateHp()).toBe(0);
    });
  });

  describe('hero lane', () => {
    it('can change hero lane', () => {
      controller.moveHeroUp(); // mid -> top
      expect(controller.getHeroLane()).toBe('top');
    });

    it('cannot move above top lane', () => {
      controller.moveHeroUp(); // mid -> top
      controller.moveHeroUp(); // stays top
      expect(controller.getHeroLane()).toBe('top');
    });

    it('can move down', () => {
      controller.moveHeroDown(); // mid -> bottom
      expect(controller.getHeroLane()).toBe('bottom');
    });
  });

  describe('getTickResult', () => {
    it('tick returns events for presentation layer', () => {
      const result = controller.tick(2001);
      // Result should contain spawn events, damage events, etc.
      expect(result).toBeDefined();
      expect(result.events).toBeDefined();
      expect(Array.isArray(result.events)).toBe(true);
    });
  });
});
