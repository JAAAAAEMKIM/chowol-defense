import { describe, it, expect } from 'vitest';
import { GateModel } from '../../models/GateModel';
import { GATE } from '../../constants/BalanceConstants';

describe('GateModel', () => {
  it('constructor: initial HP=2000, maxHp=2000 from config', () => {
    const gate = new GateModel({ hp: GATE.hp });
    expect(gate.getHp()).toBe(2000);
    expect(gate.getMaxHp()).toBe(2000);
  });

  it('getHp() returns current HP', () => {
    const gate = new GateModel({ hp: 2000 });
    expect(gate.getHp()).toBe(2000);
  });

  it('getMaxHp() returns max HP', () => {
    const gate = new GateModel({ hp: 2000 });
    expect(gate.getMaxHp()).toBe(2000);
  });

  it('isDestroyed() returns false when HP > 0', () => {
    const gate = new GateModel({ hp: 2000 });
    expect(gate.isDestroyed()).toBe(false);
  });

  it('takeDamage(100): HP becomes 1900', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.takeDamage(100);
    expect(gate.getHp()).toBe(1900);
  });

  it('takeDamage(2000): HP becomes 0, isDestroyed() === true', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.takeDamage(2000);
    expect(gate.getHp()).toBe(0);
    expect(gate.isDestroyed()).toBe(true);
  });

  it('takeDamage(3000): HP cannot go below 0', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.takeDamage(3000);
    expect(gate.getHp()).toBe(0);
  });

  it('heal(100) when HP=1900: HP becomes 2000', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.takeDamage(100);
    gate.heal(100);
    expect(gate.getHp()).toBe(2000);
  });

  it('heal(100) when HP=2000: HP stays 2000 (capped at maxHp)', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.heal(100);
    expect(gate.getHp()).toBe(2000);
  });

  it('addMaxHp(300): maxHp becomes 2300, current HP also increases by 300', () => {
    const gate = new GateModel({ hp: 2000 });
    gate.addMaxHp(300);
    expect(gate.getMaxHp()).toBe(2300);
    expect(gate.getHp()).toBe(2300);
  });

  it('takeDamage with damageReduction: takeDamage(100, 0.3) => actual damage = 70', () => {
    const gate = new GateModel({ hp: 2000 });
    const actual = gate.takeDamage(100, 0.3);
    expect(actual).toBe(70);
    expect(gate.getHp()).toBe(1930);
  });

  it('damageReduction capped at 0.9 (90% max): takeDamage(100, 0.95) => actual damage = 10', () => {
    const gate = new GateModel({ hp: 2000 });
    const actual = gate.takeDamage(100, 0.95);
    expect(actual).toBe(10);
    expect(gate.getHp()).toBe(1990);
  });

  describe('§8.5 게이트 압박 상수 (GDD)', () => {
    it('GATE.enemyAttackInterval은 1000ms (적이 1초마다 한 번 문 공격)', () => {
      expect(GATE.enemyAttackInterval).toBe(1000);
    });

    it('GATE.naturalRegen은 0 (자연 회복 없음)', () => {
      expect(GATE.naturalRegen).toBe(0);
    });
  });
});
