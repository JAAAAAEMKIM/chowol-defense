import { describe, it, expect } from 'vitest';
import { HERO_CONFIGS } from '../../constants/BalanceConstants';

function baseDps(atk: number, atkSpeed: number, crit: number, critDmg: number): number {
  return atk * atkSpeed * (1 + crit * (critDmg - 1));
}

describe('GDD §3.3 DPS Parity', () => {
  const knight = HERO_CONFIGS.knight.baseStats;
  const archer = HERO_CONFIGS.archer.baseStats;

  it('knight base DPS matches GDD 29.4', () => {
    // 35 * 0.8 * (1 + 0.10 * (1.5 - 1)) = 35 * 0.8 * 1.05 = 29.4
    const dps = baseDps(knight.atk, knight.atkSpeed, knight.critChance, knight.critDamage);
    expect(dps).toBeCloseTo(29.4, 1);
  });

  it('archer base DPS matches GDD 38.6', () => {
    // 28 * 1.2 * (1 + 0.15 * (2.0 - 1)) = 28 * 1.2 * 1.15 = 38.64
    const dps = baseDps(archer.atk, archer.atkSpeed, archer.critChance, archer.critDamage);
    expect(dps).toBeCloseTo(38.64, 1);
  });

  it('archer single DPS > knight single DPS (GDD: ~31% higher)', () => {
    const kDps = baseDps(knight.atk, knight.atkSpeed, knight.critChance, knight.critDamage);
    const aDps = baseDps(archer.atk, archer.atkSpeed, archer.critChance, archer.critDamage);
    expect(aDps).toBeGreaterThan(kDps);
    const ratio = aDps / kDps;
    expect(ratio).toBeGreaterThan(1.25); // GDD says ~31%
    expect(ratio).toBeLessThan(1.40);
  });

  it('knight 2-target AoE DPS reverses advantage over archer single', () => {
    const kDps = baseDps(knight.atk, knight.atkSpeed, knight.critChance, knight.critDamage);
    const aDps = baseDps(archer.atk, archer.atkSpeed, archer.critChance, archer.critDamage);
    expect(kDps * 2).toBeGreaterThan(aDps); // tradeoff point
  });

  it('knight 3-target AoE DPS matches GDD 88.2', () => {
    const kDps = baseDps(knight.atk, knight.atkSpeed, knight.critChance, knight.critDamage);
    expect(kDps * 3).toBeCloseTo(88.2, 1);
  });
});
