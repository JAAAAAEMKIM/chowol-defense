import { describe, it, expect, beforeEach } from 'vitest';
import { EnemyFactory } from '../../services/EnemyFactory';
import { EnemyModel } from '../../models/EnemyModel';
import { ScalingService } from '../../services/ScalingService';
import { ENEMY_BASE_STATS, LAYOUT, ELITE, LANE_SUBLANES_Y } from '../../constants/BalanceConstants';
import type { EnemyType, Lane } from '../../interfaces/types';

// R1.4: factory no longer owns sub-lane rotation. Callers (GameController via
// LaneManager.pickSpawnY) now advance the round-robin pointer and pass spawnY
// in explicitly. These tests wrap createEnemy in a local helper that mimics
// the old per-lane round-robin so the legacy assertions (3 distinct ys across
// 3 consecutive spawns in one lane) still hold at the factory level.
describe('EnemyFactory', () => {
  let factory: EnemyFactory;
  let subLanePointers: Record<Lane, number>;

  function make(
    type: EnemyType | string,
    wave: number,
    lane: Lane,
    isElite: boolean = false,
  ): EnemyModel {
    const idx = subLanePointers[lane];
    subLanePointers[lane] = (idx + 1) % 3;
    const spawnY = LANE_SUBLANES_Y[lane][idx];
    return factory.createEnemy(type, wave, lane, isElite, spawnY);
  }

  beforeEach(() => {
    factory = new EnemyFactory();
    subLanePointers = { top: 0, mid: 0, bottom: 0 };
  });

  describe('createEnemy – returns EnemyModel instance', () => {
    it('returns an EnemyModel', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy).toBeInstanceOf(EnemyModel);
    });
  });

  describe('createEnemy – unique ids', () => {
    it('each enemy gets a unique id', () => {
      const a = make('basic', 1, 'mid');
      const b = make('basic', 1, 'mid');
      expect(a.id).not.toBe(b.id);
    });

    it('ids are sequential strings containing a number', () => {
      factory.reset();
      const a = make('basic', 1, 'mid');
      const b = make('basic', 1, 'mid');
      expect(a.id).toBe('enemy_0');
      expect(b.id).toBe('enemy_1');
    });

    it('reset() restarts id counter', () => {
      make('basic', 1, 'mid');
      factory.reset();
      const c = make('basic', 1, 'mid');
      expect(c.id).toBe('enemy_0');
    });
  });

  describe('createEnemy – position', () => {
    it('x = LAYOUT.enemySpawnX (1350)', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.getPosition().x).toBe(LAYOUT.enemySpawnX);
    });

    it('top lane → y is one of the 3 virtual sub-lanes (via helper)', () => {
      const enemy = make('basic', 1, 'top');
      expect(LANE_SUBLANES_Y.top).toContain(enemy.getPosition().y);
    });

    it('mid lane → y is one of the 3 virtual sub-lanes (via helper)', () => {
      const enemy = make('basic', 1, 'mid');
      expect(LANE_SUBLANES_Y.mid).toContain(enemy.getPosition().y);
    });

    it('bottom lane → y is one of the 3 virtual sub-lanes (via helper)', () => {
      const enemy = make('basic', 1, 'bottom');
      expect(LANE_SUBLANES_Y.bottom).toContain(enemy.getPosition().y);
    });

    it('consecutive spawns in same lane rotate through all 3 sub-lanes (via helper)', () => {
      const ys = [
        make('basic', 1, 'mid').getPosition().y,
        make('basic', 1, 'mid').getPosition().y,
        make('basic', 1, 'mid').getPosition().y,
      ];
      expect(new Set(ys).size).toBe(3);
    });

    it('factory itself respects the caller-supplied spawnY verbatim', () => {
      const enemy = factory.createEnemy('basic', 1, 'mid', false, 777);
      expect(enemy.getPosition().y).toBe(777);
    });
  });

  describe('createEnemy – basic stats at wave=1', () => {
    it('hp = 50 (base, wave=1)', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.getHp()).toBe(50);
    });

    it('speed = 120', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.getSpeed()).toBe(120);
    });

    it('atk = 8', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.getAtk()).toBe(8);
    });

    it('xp = 10', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.getXpReward()).toBe(10);
    });

    it('isElite = false by default', () => {
      const enemy = make('basic', 1, 'mid');
      expect(enemy.isElite).toBe(false);
    });
  });

  describe('createEnemy – scaling at wave=10', () => {
    it('basic hp scaled: floor(50 * 1.08^9)', () => {
      const expected = Math.floor(50 * Math.pow(1.08, 9));
      const enemy = make('basic', 10, 'mid');
      expect(enemy.getHp()).toBe(expected);
    });

    it('basic atk scaled: floor(8 * 1.04^9)', () => {
      const expected = Math.floor(8 * Math.pow(1.04, 9));
      const enemy = make('basic', 10, 'mid');
      expect(enemy.getAtk()).toBe(expected);
    });

    it('basic speed scaled (capped at 130%): min(floor(80*1.01^9), floor(80*1.3))', () => {
      const base = ENEMY_BASE_STATS.basic;
      const expected = ScalingService.scaleSpeed(base.speed, 10);
      const enemy = make('basic', 10, 'mid');
      expect(enemy.getSpeed()).toBe(expected);
    });

    it('basic xp scaled: floor(10 * (1 + 0.03*9))', () => {
      const expected = Math.floor(10 * (1 + 0.03 * 9));
      const enemy = make('basic', 10, 'mid');
      expect(enemy.getXpReward()).toBe(expected);
    });
  });

  describe('createEnemy – elite multipliers', () => {
    it('elite hp = floor(base_hp * 2.0)', () => {
      const base = ENEMY_BASE_STATS.basic;
      const scaledHp = ScalingService.scaleHP(base.hp, 1);
      const expectedHp = Math.floor(scaledHp * ELITE.hpMult);
      const enemy = make('basic', 1, 'mid', true);
      expect(enemy.getHp()).toBe(expectedHp); // 50 * 2 = 100
    });

    it('elite atk = floor(base_atk * 1.5)', () => {
      const base = ENEMY_BASE_STATS.basic;
      const scaledAtk = ScalingService.scaleATK(base.atk, 1);
      const expectedAtk = Math.floor(scaledAtk * ELITE.atkMult);
      const enemy = make('basic', 1, 'mid', true);
      expect(enemy.getAtk()).toBe(expectedAtk); // 8 * 1.5 = 12
    });

    it('elite speed = floor(base_speed * 1.1)', () => {
      const base = ENEMY_BASE_STATS.basic;
      const scaledSpeed = ScalingService.scaleSpeed(base.speed, 1);
      const expectedSpeed = Math.floor(scaledSpeed * ELITE.speedMult);
      const enemy = make('basic', 1, 'mid', true);
      expect(enemy.getSpeed()).toBe(expectedSpeed); // 120 * 1.1 = 132
    });

    it('isElite = true', () => {
      const enemy = make('basic', 1, 'mid', true);
      expect(enemy.isElite).toBe(true);
    });
  });

  describe('createEnemy – tank type', () => {
    it('tank wave=5 hp = floor(250 * 1.08^4)', () => {
      const expected = Math.floor(250 * Math.pow(1.08, 4));
      const enemy = make('tank', 5, 'top');
      expect(enemy.getHp()).toBe(expected);
    });

    it('tank wave=1 speed = 60', () => {
      const enemy = make('tank', 1, 'mid');
      expect(enemy.getSpeed()).toBe(60);
    });

    it('tank wave=1 atk = 18', () => {
      const enemy = make('tank', 1, 'mid');
      expect(enemy.getAtk()).toBe(18);
    });
  });

  describe('createEnemy – special enemy: shifter', () => {
    it('shifter wave=1 hp = 70', () => {
      const enemy = make('shifter', 1, 'mid');
      expect(enemy.getHp()).toBe(70);
    });

    it('shifter wave=1 speed = 70', () => {
      const enemy = make('shifter', 1, 'mid');
      expect(enemy.getSpeed()).toBe(70);
    });

    it('shifter type is preserved', () => {
      const enemy = make('shifter', 1, 'mid');
      expect(enemy.type).toBe('shifter');
    });
  });

  describe('createEnemy – split_child type', () => {
    it('split_child wave=1 hp = 25', () => {
      const enemy = make('split_child', 1, 'mid');
      expect(enemy.getHp()).toBe(25);
    });

    it('split_child wave=1 speed = 100', () => {
      const enemy = make('split_child', 1, 'mid');
      expect(enemy.getSpeed()).toBe(100);
    });

    it('split_child wave=1 atk = 4', () => {
      const enemy = make('split_child', 1, 'mid');
      expect(enemy.getAtk()).toBe(4);
    });
  });

  describe('createEnemy – unknown type throws', () => {
    it('throws on unknown enemy type', () => {
      expect(() => factory.createEnemy('unknown', 1, 'mid', false, 0)).toThrow();
    });
  });

  describe('createEnemy – lane preserved on model', () => {
    it('getLane() returns correct lane', () => {
      const enemy = make('basic', 1, 'bottom');
      expect(enemy.getLane()).toBe('bottom');
    });
  });
});
