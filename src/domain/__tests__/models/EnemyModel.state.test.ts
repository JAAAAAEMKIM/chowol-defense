import { describe, it, expect, beforeEach } from 'vitest';
import { EnemyModel } from '../../models/EnemyModel';
import { ENEMY_STATE } from '../../constants/BalanceConstants';

function makeEnemy(initialX = 500): EnemyModel {
  return new EnemyModel({
    id: 'test',
    type: 'basic',
    stats: { hp: 50, speed: 120, atk: 8, atkRange: 80, xp: 10, score: 10 },
    lane: 'mid',
    position: { x: initialX, y: 360 },
    isElite: false,
  });
}

describe('EnemyModel state machine — GDD §4.7', () => {
  let enemy: EnemyModel;

  beforeEach(() => {
    enemy = makeEnemy();
  });

  describe('default state', () => {
    it('starts in walking state', () => {
      expect(enemy.getAnimState()).toBe('walking');
      expect(enemy.isDying()).toBe(false);
      expect(enemy.isTargetable()).toBe(true);
      expect(enemy.canAttack()).toBe(true);
    });

    it('allows movement in walking state', () => {
      const startX = enemy.getPosition().x;
      enemy.move(1000);
      expect(enemy.getPosition().x).toBeLessThan(startX);
    });
  });

  describe('attacked state (knockback + stagger)', () => {
    it('enters attacked state with knockback target', () => {
      const startX = enemy.getPosition().x;
      enemy.enterAttacked(1000);
      expect(enemy.getAnimState()).toBe('attacked');
      expect(enemy.canAttack()).toBe(false);
      // Still targetable (HP > 0)
      expect(enemy.isTargetable()).toBe(true);
      // Position not yet moved (tickKnockback advances it)
      expect(enemy.getPosition().x).toBe(startX);
    });

    it('blocks regular movement', () => {
      enemy.enterAttacked(1000);
      const startX = enemy.getPosition().x;
      enemy.move(1000);
      expect(enemy.getPosition().x).toBe(startX);
    });

    it('interpolates knockback linearly over KNOCKBACK_DURATION_MS', () => {
      const startX = enemy.getPosition().x;
      enemy.enterAttacked(1000);

      // Halfway through knockback (50ms / 100ms)
      enemy.tickKnockback(1000 + ENEMY_STATE.knockbackDurationMs / 2);
      const halfwayX = enemy.getPosition().x;
      expect(halfwayX).toBeCloseTo(startX + ENEMY_STATE.knockbackDistance / 2, 1);

      // Full knockback after duration
      enemy.tickKnockback(1000 + ENEMY_STATE.knockbackDurationMs);
      expect(enemy.getPosition().x).toBeCloseTo(startX + ENEMY_STATE.knockbackDistance, 5);
    });

    it('holds final knockback position after duration', () => {
      const startX = enemy.getPosition().x;
      enemy.enterAttacked(1000);
      enemy.tickKnockback(1000 + ENEMY_STATE.knockbackDurationMs + 500);
      expect(enemy.getPosition().x).toBeCloseTo(startX + ENEMY_STATE.knockbackDistance, 5);
    });

    it('knockback pushes AWAY from gate (+X direction)', () => {
      const startX = enemy.getPosition().x;
      enemy.enterAttacked(1000);
      enemy.tickKnockback(1000 + ENEMY_STATE.knockbackDurationMs);
      expect(enemy.getPosition().x).toBeGreaterThan(startX);
    });

    it('expires back to walking after staggerDurationMs', () => {
      enemy.enterAttacked(1000);
      enemy.maybeExpireState(1000 + ENEMY_STATE.staggerDurationMs - 1);
      expect(enemy.getAnimState()).toBe('attacked');

      enemy.maybeExpireState(1000 + ENEMY_STATE.staggerDurationMs);
      expect(enemy.getAnimState()).toBe('walking');
      expect(enemy.canAttack()).toBe(true);
    });

    it('does not enter attacked state if already dying', () => {
      enemy.enterDying(1000);
      enemy.enterAttacked(1500);
      expect(enemy.getAnimState()).toBe('dying');
    });
  });

  describe('dying state (despawn delay)', () => {
    it('enters dying and blocks targeting', () => {
      enemy.enterDying(1000);
      expect(enemy.isDying()).toBe(true);
      expect(enemy.getAnimState()).toBe('dying');
      expect(enemy.isTargetable()).toBe(false);
      expect(enemy.canAttack()).toBe(false);
    });

    it('blocks movement during dying', () => {
      const startX = enemy.getPosition().x;
      enemy.enterDying(1000);
      enemy.move(5000);
      expect(enemy.getPosition().x).toBe(startX);
    });

    it('shouldDespawn triggers only after dyingTotalDurationMs', () => {
      enemy.enterDying(1000);
      expect(enemy.shouldDespawn(1000 + ENEMY_STATE.dyingTotalDurationMs - 1)).toBe(false);
      expect(enemy.shouldDespawn(1000 + ENEMY_STATE.dyingTotalDurationMs)).toBe(true);
      expect(enemy.shouldDespawn(1000 + ENEMY_STATE.dyingTotalDurationMs + 10000)).toBe(true);
    });

    it('dying state does not auto-expire to walking', () => {
      enemy.enterDying(1000);
      enemy.maybeExpireState(1000 + ENEMY_STATE.dyingTotalDurationMs + 1000);
      expect(enemy.getAnimState()).toBe('dying');
    });

    it('getStateElapsedMs tracks time since dying started', () => {
      enemy.enterDying(1000);
      expect(enemy.getStateElapsedMs(1500)).toBe(500);
      expect(enemy.getStateElapsedMs(1000 + ENEMY_STATE.dyingAnimPhaseMs)).toBe(ENEMY_STATE.dyingAnimPhaseMs);
    });
  });

  describe('isTargetable', () => {
    it('true while alive and not dying', () => {
      expect(enemy.isTargetable()).toBe(true);
      enemy.enterAttacked(1000);
      expect(enemy.isTargetable()).toBe(true);
    });

    it('false when dying', () => {
      enemy.enterDying(1000);
      expect(enemy.isTargetable()).toBe(false);
    });

    it('false when HP 0 even without dying state', () => {
      enemy.takeDamage(9999);
      expect(enemy.isAlive()).toBe(false);
      expect(enemy.isTargetable()).toBe(false);
    });
  });
});
