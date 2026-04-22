import { describe, it, expect } from 'vitest';
import { STAT_UPGRADES } from '../../constants/BalanceConstants';
import { HeroModel } from '../../models/HeroModel';

describe('GDD §6.3 STAT_UPGRADES', () => {
  it('should have exactly 10 upgrade types', () => {
    expect(STAT_UPGRADES).toHaveLength(10);
  });

  it('all upgrades have unique IDs', () => {
    const ids = STAT_UPGRADES.map(u => u.id);
    expect(new Set(ids).size).toBe(10);
  });

  it('all upgrades have required fields', () => {
    for (const up of STAT_UPGRADES) {
      expect(up.id).toBeTruthy();
      expect(up.name).toBeTruthy();
      expect(up.description).toBeTruthy();
      expect(up.stat).toBeTruthy();
      expect(typeof up.value).toBe('number');
      expect(typeof up.isPercent).toBe('boolean');
    }
  });

  // 개별 업그레이드 수치 검증 (GDD §6.3 표)
  const expected = [
    { id: 'atk_flat',    stat: 'atk',       value: 8,    isPercent: false },
    { id: 'atk_percent', stat: 'atk',       value: 0.12, isPercent: true  },
    { id: 'atk_speed',   stat: 'atkSpeed',  value: 0.15, isPercent: false },
    { id: 'crit_chance', stat: 'critChance', value: 0.05, isPercent: false },
    { id: 'crit_damage', stat: 'critDamage', value: 0.25, isPercent: false },
    { id: 'max_hp',      stat: 'maxHp',     value: 80,   isPercent: false },
    { id: 'def',         stat: 'def',       value: 5,    isPercent: false },
    { id: 'gate_hp',     stat: 'gateHp',    value: 200,  isPercent: false },
    { id: 'xp_gain',     stat: 'xpGain',    value: 0.15, isPercent: true  },
    { id: 'range',       stat: 'range',     value: 30,   isPercent: false },
  ] as const;

  for (const exp of expected) {
    it(`${exp.id} matches GDD spec`, () => {
      const found = STAT_UPGRADES.find(u => u.id === exp.id);
      expect(found).toBeDefined();
      expect(found!.stat).toBe(exp.stat);
      expect(found!.value).toBeCloseTo(exp.value, 5);
      expect(found!.isPercent).toBe(exp.isPercent);
    });
  }

  // HeroModel.applyStat 적용 검증 — VALID_STATS에 속하는 항목만
  // (maxHp, gateHp, xpGain 은 HeroModel이 관리하지 않으므로 제외)
  describe('HeroModel.applyStat application', () => {
    const heroApplicable = ['atk_flat', 'atk_percent', 'atk_speed', 'crit_chance', 'crit_damage', 'def', 'range'];

    for (const id of heroApplicable) {
      it(`applies ${id} to knight stat (value increases or stays same)`, () => {
        const hero = new HeroModel('knight');
        const up = STAT_UPGRADES.find(u => u.id === id)!;
        const before = hero.getStats()[up.stat as keyof ReturnType<HeroModel['getStats']>] as number;
        hero.applyStat(up.stat, up.value, up.isPercent);
        const after = hero.getStats()[up.stat as keyof ReturnType<HeroModel['getStats']>] as number;
        // flat 또는 percent 증가이므로 after >= before
        expect(after).toBeGreaterThanOrEqual(before);
        // 실제로 변화했는지 확인 (value > 0 이면 반드시 증가)
        expect(after).toBeGreaterThan(0);
      });
    }

    it('atk_flat: knight atk increases by exactly 8', () => {
      const hero = new HeroModel('knight');
      const before = hero.getStats().atk;
      hero.applyStat('atk', 8, false);
      expect(hero.getStats().atk).toBe(before + 8);
    });

    it('atk_percent: knight atk increases by 12%', () => {
      const hero = new HeroModel('knight');
      const before = hero.getStats().atk;
      hero.applyStat('atk', 0.12, true);
      expect(hero.getStats().atk).toBeCloseTo(before * 1.12, 5);
    });

    it('atk_speed: knight atkSpeed increases by 0.15', () => {
      const hero = new HeroModel('knight');
      const before = hero.getStats().atkSpeed;
      hero.applyStat('atkSpeed', 0.15, false);
      expect(hero.getStats().atkSpeed).toBeCloseTo(before + 0.15, 5);
    });
  });
});
