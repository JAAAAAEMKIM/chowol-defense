import { describe, it, expect } from 'vitest';
import { EnemyModel } from '../../models/EnemyModel';
import type { EnemyConfig } from '../../models/EnemyModel';

const basicConfig: EnemyConfig = {
  id: 'enemy_1',
  type: 'basic',
  stats: { hp: 50, speed: 80, atk: 8, atkRange: 80, xp: 10, score: 10 },
  lane: 'mid',
  position: { x: 1000, y: 360 },
  isElite: false,
};

const eliteConfig: EnemyConfig = {
  id: 'enemy_2',
  type: 'basic',
  stats: { hp: 100, speed: 88, atk: 12, atkRange: 80, xp: 20, score: 25 },
  lane: 'mid',
  position: { x: 1000, y: 360 },
  isElite: true,
};

describe('EnemyModel', () => {
  describe('constructor', () => {
    it('basic enemy: hp=50, speed=80, atk=8, lane=mid', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getHp()).toBe(50);
      expect(enemy.getMaxHp()).toBe(50);
      expect(enemy.getSpeed()).toBe(80);
      expect(enemy.getAtk()).toBe(8);
      expect(enemy.getLane()).toBe('mid');
    });

    it('elite enemy: stats from config (already scaled)', () => {
      const enemy = new EnemyModel(eliteConfig);
      expect(enemy.getHp()).toBe(100);
      expect(enemy.getAtk()).toBe(12);
      expect(enemy.getSpeed()).toBe(88);
    });
  });

  describe('state getters', () => {
    it('getHp() returns current HP', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getHp()).toBe(50);
    });

    it('getMaxHp() returns max HP', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getMaxHp()).toBe(50);
    });

    it('getSpeed() returns speed', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getSpeed()).toBe(80);
    });

    it('getAtk() returns atk', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getAtk()).toBe(8);
    });

    it('isAlive() true when hp > 0', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.isAlive()).toBe(true);
    });

    it('isAlive() false when hp <= 0', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.takeDamage(50);
      expect(enemy.isAlive()).toBe(false);
    });
  });

  describe('takeDamage', () => {
    it('takeDamage(20): hp becomes 30', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.takeDamage(20);
      expect(enemy.getHp()).toBe(30);
    });

    it('takeDamage(100): hp becomes 0 (not negative)', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.takeDamage(100);
      expect(enemy.getHp()).toBe(0);
      expect(enemy.isAlive()).toBe(false);
    });

    it('takeDamage returns actual damage dealt', () => {
      const enemy = new EnemyModel(basicConfig);
      const actual = enemy.takeDamage(20);
      expect(actual).toBe(20);
    });

    it('takeDamage capped at remaining HP', () => {
      const enemy = new EnemyModel(basicConfig);
      const actual = enemy.takeDamage(100);
      expect(actual).toBe(50);
    });
  });

  describe('getHpPercent', () => {
    it('full HP: 1.0', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getHpPercent()).toBe(1.0);
    });

    it('after takeDamage(20): 30/50 = 0.6', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.takeDamage(20);
      expect(enemy.getHpPercent()).toBeCloseTo(0.6);
    });
  });

  describe('position and movement', () => {
    it('getPosition() returns initial position', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.getPosition()).toEqual({ x: 1000, y: 360 });
    });

    it('move(deltaMs): x decreases by speed * deltaMs / 1000', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.move(1000);
      // speed=80, deltaMs=1000 => moves 80px left
      expect(enemy.getPosition().x).toBeCloseTo(920);
    });

    it('move(500): x decreases by 40', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.move(500);
      expect(enemy.getPosition().x).toBeCloseTo(960);
    });
  });

  describe('hasReachedGate', () => {
    it('returns false when far from gate', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.hasReachedGate(50)).toBe(false);
    });

    it('returns true when position.x <= gateX + atkRange', () => {
      const enemy = new EnemyModel({ ...basicConfig, position: { x: 100, y: 360 } });
      // gateX=50, atkRange=80 => threshold=130; x=100 <= 130
      expect(enemy.hasReachedGate(50)).toBe(true);
    });
  });

  describe('attackGate', () => {
    it('returns atk value as damage', () => {
      const enemy = new EnemyModel(basicConfig);
      expect(enemy.attackGate()).toBe(8);
    });
  });

  describe('status effects', () => {
    it('applySlow(0.5, 2000): speed becomes baseSpeed * 0.5 = 40', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applySlow(0.5, 2000);
      expect(enemy.getSpeed()).toBe(40);
    });

    it('tickStatusEffects(2000): slow expires, speed restores', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applySlow(0.5, 2000);
      enemy.tickStatusEffects(2000);
      expect(enemy.getSpeed()).toBe(80);
    });

    it('applyFreeze(1000): speed becomes 0', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applyFreeze(1000);
      expect(enemy.getSpeed()).toBe(0);
    });

    it('freeze prevents movement', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applyFreeze(1000);
      enemy.move(1000);
      expect(enemy.getPosition().x).toBe(1000);
    });

    it('isFrozen() true when frozen', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applyFreeze(1000);
      expect(enemy.isFrozen()).toBe(true);
    });

    it('isSlowed() true when slowed', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applySlow(0.5, 2000);
      expect(enemy.isSlowed()).toBe(true);
    });

    it('applyBurn(5, 3000): tickStatusEffects returns burn damage', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applyBurn(5, 3000);
      const result = enemy.tickStatusEffects(1000);
      // dps=5, deltaMs=1000 => burnDamage=5
      expect(result.burnDamage).toBe(5);
    });

    it('tickStatusEffects returns expired effect types', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applySlow(0.5, 1000);
      const result = enemy.tickStatusEffects(2000);
      expect(result.expiredEffects).toContain('slow');
    });

    it('freeze expires after duration', () => {
      const enemy = new EnemyModel(basicConfig);
      enemy.applyFreeze(1000);
      enemy.tickStatusEffects(1000);
      expect(enemy.isFrozen()).toBe(false);
      expect(enemy.getSpeed()).toBe(80);
    });
  });
});
