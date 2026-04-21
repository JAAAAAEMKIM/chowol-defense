import { describe, it, expect } from 'vitest';
import { CombatCalculator } from '../../services/CombatCalculator';

describe('CombatCalculator', () => {
  const calc = new CombatCalculator();

  it('base damage equals attacker ATK (no crit)', () => {
    const result = calc.calculate(
      { atk: 35, critChance: 0, critDamage: 1.5 },
      () => 0.5,
    );
    expect(result.damage).toBe(35);
    expect(result.isCrit).toBe(false);
    expect(result.isExecute).toBe(false);
  });

  it('crit: rng < critChance → damage = atk * critDamage', () => {
    const result = calc.calculate(
      { atk: 35, critChance: 0.10, critDamage: 1.5 },
      () => 0.05,
    );
    expect(result.damage).toBe(52); // floor(35 * 1.5) = 52
    expect(result.isCrit).toBe(true);
  });

  it('no crit: rng >= critChance → base damage', () => {
    const result = calc.calculate(
      { atk: 35, critChance: 0.10, critDamage: 1.5 },
      () => 0.15,
    );
    expect(result.damage).toBe(35);
    expect(result.isCrit).toBe(false);
  });

  it('momentum: 5 stacks at 3% each = +15%', () => {
    const result = calc.calculate(
      {
        atk: 100, critChance: 0, critDamage: 1.5,
        momentumStacks: 5, momentumStackPercent: 0.03,
      },
      () => 0.5,
    );
    expect(result.damage).toBe(114); // FP: 100 * 1.15 = 114.999... → floor=114
  });

  it('executioner: target HP below threshold → bonus damage', () => {
    const result = calc.calculate(
      {
        atk: 100, critChance: 0, critDamage: 1.5,
        targetHpPercent: 0.25,
        hasExecutioner: true,
        executeThreshold: 0.3,
        executeDamageBonus: 1.0,
      },
      () => 0.5,
    );
    expect(result.damage).toBe(200); // 100 * (1 + 1.0)
    expect(result.isExecute).toBe(true);
  });

  it('executioner not triggered when HP above threshold', () => {
    const result = calc.calculate(
      {
        atk: 100, critChance: 0, critDamage: 1.5,
        targetHpPercent: 0.5,
        hasExecutioner: true,
        executeThreshold: 0.3,
        executeDamageBonus: 1.0,
      },
      () => 0.5,
    );
    expect(result.damage).toBe(100);
    expect(result.isExecute).toBe(false);
  });

  it('combined: crit + momentum + executioner', () => {
    // atk=100, crit(rng=0.05 < critChance=0.10) → 100*1.5=150
    // momentum: 3 stacks * 0.03 = +9% → 150 * 1.09 = 163.5 → floor=163
    // executioner: targetHpPercent=0.2 < 0.3, bonus=0.5 → 163 * 1.5 = 244.5 → floor=244
    const result = calc.calculate(
      {
        atk: 100, critChance: 0.10, critDamage: 1.5,
        momentumStacks: 3, momentumStackPercent: 0.03,
        targetHpPercent: 0.2,
        hasExecutioner: true, executeThreshold: 0.3, executeDamageBonus: 0.5,
      },
      () => 0.05,
    );
    expect(result.isCrit).toBe(true);
    expect(result.isExecute).toBe(true);
    expect(result.damage).toBe(245); // floor applied once at end: 150*1.09*1.5=245.25→245
  });

  it('no crit, no momentum, no executioner → just base ATK', () => {
    const result = calc.calculate(
      { atk: 50, critChance: 0, critDamage: 1.5 },
      () => 0.9,
    );
    expect(result.damage).toBe(50);
    expect(result.isCrit).toBe(false);
    expect(result.isExecute).toBe(false);
  });

  it('rng parameter is optional (uses Math.random by default)', () => {
    const result = calc.calculate({ atk: 10, critChance: 0, critDamage: 1.5 });
    expect(result.damage).toBe(10);
    expect(typeof result.isCrit).toBe('boolean');
    expect(typeof result.isExecute).toBe('boolean');
  });
});
