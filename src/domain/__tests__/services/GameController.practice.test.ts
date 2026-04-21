import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';

describe('GameController Practice Mode', () => {
  let ctrl: GameController;

  beforeEach(() => {
    ctrl = new GameController({ heroType: 'knight', practiceMode: true });
  });

  it('gate has very high HP in practice mode', () => {
    expect(ctrl.getGateHp()).toBeGreaterThan(99000);
  });

  it('does not auto-spawn enemies', () => {
    ctrl.tick(5000);
    expect(ctrl.getEnemyCount()).toBe(0);
  });

  it('spawnDummy creates a stationary enemy', () => {
    ctrl.spawnDummy('mid');
    expect(ctrl.getEnemyCount()).toBe(1);
    const enemies = ctrl.getEnemies();
    expect(enemies[0].getSpeed()).toBe(0);
    expect(enemies[0].getHp()).toBe(99999);
  });

  it('hero attacks dummies', () => {
    ctrl.spawnDummy('mid');
    for (let i = 0; i < 20; i++) {
      ctrl.tick(100);
    }
    expect(ctrl.getDamageDealt()).toBeGreaterThan(0);
  });

  it('tracks cumulative damage', () => {
    ctrl.spawnDummy('mid');
    for (let i = 0; i < 50; i++) {
      ctrl.tick(100);
    }
    const damage = ctrl.getDamageDealt();
    expect(damage).toBeGreaterThan(0);

    for (let i = 0; i < 50; i++) {
      ctrl.tick(100);
    }
    expect(ctrl.getDamageDealt()).toBeGreaterThan(damage);
  });

  it('resetDamageTracking resets counter', () => {
    ctrl.spawnDummy('mid');
    for (let i = 0; i < 20; i++) ctrl.tick(100);
    expect(ctrl.getDamageDealt()).toBeGreaterThan(0);
    ctrl.resetDamageTracking();
    expect(ctrl.getDamageDealt()).toBe(0);
  });

  it('clearEnemies removes all dummies', () => {
    ctrl.spawnDummy('top');
    ctrl.spawnDummy('mid');
    ctrl.spawnDummy('bottom');
    expect(ctrl.getEnemyCount()).toBe(3);
    ctrl.clearEnemies();
    expect(ctrl.getEnemyCount()).toBe(0);
  });

  it('resetDummies clears and respawns fresh dummies', () => {
    ctrl.spawnDummy('mid');
    for (let i = 0; i < 50; i++) ctrl.tick(100);
    const enemies1 = ctrl.getEnemies();
    expect(enemies1[0].getHp()).toBeLessThan(99999);

    ctrl.resetDummies();
    const enemies2 = ctrl.getEnemies();
    expect(enemies2[0].getHp()).toBe(99999);
  });

  it('game never ends in practice mode', () => {
    for (let i = 0; i < 1000; i++) ctrl.tick(100);
    expect(ctrl.isGameOver()).toBe(false);
  });

  it('augments affect damage in practice mode', () => {
    ctrl.spawnDummy('mid');

    // Baseline damage
    for (let i = 0; i < 50; i++) ctrl.tick(100);
    const baseDamage = ctrl.getDamageDealt();
    ctrl.resetDamageTracking();

    // Add ATK boost augment directly
    ctrl.addAugment({
      id: 'test_atk_boost',
      name: 'Test ATK Boost',
      description: 'Test',
      tier: 'silver',
      effect: { type: 'stat_boost', stat: 'atk', value: 50, isPercent: false },
    });

    // Reset dummies so they have full HP again
    ctrl.resetDummies();

    // Boosted damage
    for (let i = 0; i < 50; i++) ctrl.tick(100);
    const boostedDamage = ctrl.getDamageDealt();

    expect(boostedDamage).toBeGreaterThan(baseDamage);
  });
});
