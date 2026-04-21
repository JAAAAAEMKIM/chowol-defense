import { describe, it, expect } from 'vitest';
import { ProjectileModel } from '../../models/ProjectileModel';
import type { ProjectileConfig } from '../../models/ProjectileModel';

const baseConfig: ProjectileConfig = {
  id: 'proj_1',
  position: { x: 200, y: 360 },
  targetPosition: { x: 800, y: 360 },
  speed: 400,
  damage: 100,
  isCrit: false,
  lane: 'mid',
};

describe('ProjectileModel', () => {
  describe('basic projectile', () => {
    it('constructor: stores position, damage, isCrit', () => {
      const p = new ProjectileModel(baseConfig);
      expect(p.getPosition().x).toBe(200);
      expect(p.getDamage()).toBe(100);
      expect(p.isCrit).toBe(false);
    });

    it('move(deltaMs): position.x increases by speed * delta/1000', () => {
      const p = new ProjectileModel(baseConfig);
      p.move(500); // 400 * 0.5 = 200
      expect(p.getPosition().x).toBeCloseTo(400, 1);
    });

    it('isOffScreen(): false when on screen', () => {
      const p = new ProjectileModel(baseConfig);
      expect(p.isOffScreen()).toBe(false);
    });

    it('isOffScreen(): true when x > 1400', () => {
      const p = new ProjectileModel({ ...baseConfig, position: { x: 1401, y: 360 } });
      expect(p.isOffScreen()).toBe(true);
    });

    it('isOffScreen(): true when x < 0', () => {
      const p = new ProjectileModel({ ...baseConfig, position: { x: -1, y: 360 } });
      expect(p.isOffScreen()).toBe(true);
    });

    it('isAlive(): true initially', () => {
      const p = new ProjectileModel(baseConfig);
      expect(p.isAlive()).toBe(true);
    });

    it('isAlive(): false after hitting target with no pierce', () => {
      const p = new ProjectileModel(baseConfig);
      p.onHit();
      expect(p.isAlive()).toBe(false);
    });
  });

  describe('pierce', () => {
    it('pierceCount=1: can hit 2 enemies (original + 1 pierce)', () => {
      const p = new ProjectileModel({ ...baseConfig, pierceCount: 1, damageDecay: 0.2 });
      const result1 = p.onHit();
      expect(result1.projectileDied).toBe(false);
      expect(p.isAlive()).toBe(true);
      const result2 = p.onHit();
      expect(result2.projectileDied).toBe(true);
      expect(p.isAlive()).toBe(false);
    });

    it('onHit(): decrements pierceCount, applies damageDecay', () => {
      const p = new ProjectileModel({ ...baseConfig, damage: 100, pierceCount: 2, damageDecay: 0.2 });
      p.onHit();
      expect(p.getDamage()).toBeCloseTo(80, 1);
    });

    it('damage after pierce: originalDamage * (1 - damageDecay)', () => {
      const p = new ProjectileModel({ ...baseConfig, damage: 100, pierceCount: 3, damageDecay: 0.3 });
      p.onHit();
      expect(p.getDamage()).toBeCloseTo(70, 1);
    });

    it('pierceCount=0: projectile dies on hit', () => {
      const p = new ProjectileModel({ ...baseConfig, pierceCount: 0 });
      const result = p.onHit();
      expect(result.projectileDied).toBe(true);
    });

    it('pierceCount=999 (railgun): effectively infinite pierce', () => {
      const p = new ProjectileModel({ ...baseConfig, pierceCount: 999, damageDecay: 0 });
      for (let i = 0; i < 50; i++) {
        const result = p.onHit();
        expect(result.projectileDied).toBe(false);
      }
      expect(p.isAlive()).toBe(true);
    });
  });

  describe('explosive', () => {
    it('hasExplosion=true: onHit returns explosion data {x, y, radius, damage}', () => {
      const p = new ProjectileModel({
        ...baseConfig,
        damage: 100,
        explosive: { radius: 80, splashRatio: 0.5 },
      });
      const result = p.onHit();
      expect(result.explosion).toBeDefined();
      expect(result.explosion!.radius).toBe(80);
      expect(result.explosion!.damage).toBeCloseTo(50, 1);
      expect(result.explosion!.x).toBeDefined();
      expect(result.explosion!.y).toBeDefined();
    });

    it('explosion damage = baseDamage * splashRatio', () => {
      const p = new ProjectileModel({
        ...baseConfig,
        damage: 200,
        explosive: { radius: 100, splashRatio: 0.3 },
      });
      const result = p.onHit();
      expect(result.explosion!.damage).toBeCloseTo(60, 1);
    });
  });

  describe('split', () => {
    it('hasSplit=true: onHit returns split data [{angle, damage}...]', () => {
      const p = new ProjectileModel({
        ...baseConfig,
        damage: 100,
        split: { count: 4, ratio: 0.5 },
      });
      const result = p.onHit();
      expect(result.splitProjectiles).toBeDefined();
      expect(result.splitProjectiles!.length).toBe(4);
    });

    it('splitCount=4: returns 4 child projectile configs', () => {
      const p = new ProjectileModel({
        ...baseConfig,
        damage: 100,
        split: { count: 4, ratio: 0.5 },
      });
      const result = p.onHit();
      expect(result.splitProjectiles!.length).toBe(4);
    });

    it('child damage = baseDamage * splitRatio', () => {
      const p = new ProjectileModel({
        ...baseConfig,
        damage: 100,
        split: { count: 2, ratio: 0.6 },
      });
      const result = p.onHit();
      expect(result.splitProjectiles![0].damage).toBeCloseTo(60, 1);
    });
  });

  describe('bounce', () => {
    it('bounceCount=2: can bounce to 2 more enemies', () => {
      const p = new ProjectileModel({ ...baseConfig, bounceCount: 2 });
      expect(p.getBounceCount()).toBe(2);
    });

    it('onBounce(): decrements bounceCount', () => {
      const p = new ProjectileModel({ ...baseConfig, bounceCount: 2 });
      const result = p.onHit();
      expect(result.bounceTarget).toBe(true);
      expect(p.getBounceCount()).toBe(1);
    });

    it('bounceCount=0: no more bounces', () => {
      const p = new ProjectileModel({ ...baseConfig, bounceCount: 0 });
      const result = p.onHit();
      expect(result.bounceTarget).toBe(false);
    });
  });
});
