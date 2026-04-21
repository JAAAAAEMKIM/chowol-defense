import { describe, it, expect } from 'vitest';
import { SpawnScheduler } from '../../services/SpawnScheduler';
import { CYCLE } from '../../constants/BalanceConstants';

function msAt(cycle: number, phase: number, offsetMs = 5000): number {
  return (cycle - 1) * CYCLE.cycleDuration + (phase - 1) * CYCLE.phaseDuration + offsetMs;
}

describe('SpawnScheduler Seed Events', () => {
  const scheduler = new SpawnScheduler();

  it('rush_swarm at cycle 2 phase 3: only rush enemies', () => {
    const ms = msAt(2, 3);
    for (let i = 0; i < 20; i++) {
      const type = scheduler.getEnemyType(ms, () => Math.random());
      expect(type).toBe('rush');
    }
  });

  it('elite_squad at cycle 3 phase 2: all elites', () => {
    const ms = msAt(3, 2);
    for (let i = 0; i < 10; i++) {
      expect(scheduler.isElite(ms, () => 0.99)).toBe(true); // even high roll = elite
    }
  });

  it('tank_wall at cycle 3 phase 3: only tanks', () => {
    const ms = msAt(3, 3);
    for (let i = 0; i < 20; i++) {
      expect(scheduler.getEnemyType(ms, () => Math.random())).toBe('tank');
    }
  });

  it('berserker_pack at cycle 4 phase 2: only berserkers', () => {
    const ms = msAt(4, 2);
    for (let i = 0; i < 20; i++) {
      expect(scheduler.getEnemyType(ms, () => Math.random())).toBe('berserker');
    }
  });

  it('all_elite at cycle 5 phase 4: 100% elite', () => {
    const ms = msAt(5, 4);
    for (let i = 0; i < 10; i++) {
      expect(scheduler.isElite(ms, () => 0.99)).toBe(true);
    }
  });

  it('elite_explosion at cycle 6 phase 6: 100% elite, all types possible', () => {
    const ms = msAt(6, 6);
    for (let i = 0; i < 10; i++) {
      expect(scheduler.isElite(ms, () => 0.99)).toBe(true);
    }
  });

  it('no seed event at cycle 1: normal spawning', () => {
    const ms = msAt(1, 1);
    // cycle 1 phase 1 always returns basic
    expect(scheduler.getEnemyType(ms, () => 0.5)).toBe('basic');
  });

  it('portal_chaos at cycle 5 phase 2: tunneler or rush only', () => {
    const ms = msAt(5, 2);
    const types = new Set<string>();
    for (let i = 0; i < 50; i++) {
      types.add(scheduler.getEnemyType(ms, () => Math.random()));
    }
    expect(types.size).toBeLessThanOrEqual(2);
    for (const t of types) {
      expect(['tunneler', 'rush']).toContain(t);
    }
  });

  it('elite_swarm at cycle 4 phase 5: eliteChanceOverride=0.6, rng<0.6 => elite', () => {
    const ms = msAt(4, 5);
    expect(scheduler.isElite(ms, () => 0.59)).toBe(true);
    expect(scheduler.isElite(ms, () => 0.61)).toBe(false);
  });

  it('berserker_pack at cycle 4 phase 2: eliteChanceOverride=0, never elite', () => {
    const ms = msAt(4, 2);
    for (let i = 0; i < 10; i++) {
      expect(scheduler.isElite(ms, () => 0.0)).toBe(false);
    }
  });

  it('elite_explosion at cycle 7 phase 6 (cycle>=6): also triggers', () => {
    const ms = msAt(7, 6);
    expect(scheduler.isElite(ms, () => 0.99)).toBe(true);
    const type = scheduler.getEnemyType(ms, () => Math.random());
    expect(['basic', 'rush', 'tank', 'split', 'shifter', 'berserker', 'phantom', 'reflector', 'tunneler']).toContain(type);
  });
});
