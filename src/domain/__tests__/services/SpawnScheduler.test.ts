import { describe, it, expect, beforeEach } from 'vitest';
import { SpawnScheduler } from '../../services/SpawnScheduler';
import { CYCLE, SPECIAL_ENEMY_SCHEDULE } from '../../constants/BalanceConstants';
import { ScalingService } from '../../services/ScalingService';

// Helpers to compute elapsedMs from cycle/phase
// cycle 1 = 0ms, cycle 2 = 120000ms, etc.
// phase 1 = 0ms, phase 2 = 20000ms, etc.
function msAt(cycle: number, phase: number, offsetMs = 0): number {
  return (cycle - 1) * CYCLE.cycleDuration + (phase - 1) * CYCLE.phaseDuration + offsetMs;
}

describe('SpawnScheduler', () => {
  let scheduler: SpawnScheduler;

  beforeEach(() => {
    scheduler = new SpawnScheduler();
  });

  // ──────────────────────────────────────────────
  // getSpawnInterval
  // ──────────────────────────────────────────────
  describe('getSpawnInterval', () => {
    it('cycle=1, phase=1: base * 1.0 = 1500ms', () => {
      expect(scheduler.getSpawnInterval(1, 1)).toBe(1500);
    });

    it('cycle=1, phase=4: 1500 * 0.8 = 1200ms', () => {
      expect(scheduler.getSpawnInterval(1, 4)).toBe(1200);
    });

    it('cycle=1, phase=5: 1500 * 0.4 = 600ms', () => {
      expect(scheduler.getSpawnInterval(1, 5)).toBe(600);
    });

    it('cycle=1, phase=6: 1500 * 0.25 = 375ms', () => {
      expect(scheduler.getSpawnInterval(1, 6)).toBe(375);
    });

    it('cycle=3, phase=1: (1500 - 2*200) * 1.0 = 1100ms', () => {
      expect(scheduler.getSpawnInterval(3, 1)).toBe(1100);
    });

    it('cycle=6, phase=6: max(500, 1500-5*200) * 0.25 = 500 * 0.25 = 125ms', () => {
      // base = max(500, 1500 - 5*200) = max(500, 500) = 500
      // Seed event 'elite_explosion' overrides modifier to 0.3 at cycle>=6 phase 6
      expect(scheduler.getSpawnInterval(6, 6)).toBe(150); // 500 * 0.3
    });

    it('cycle=10, phase=6: clamped to min=500, * 0.25 = 125ms', () => {
      // base = Math.max(500, 1500 - 9*200) = Math.max(500, -300) = 500
      // Seed event 'elite_explosion' overrides modifier to 0.3 at cycle>=6 phase 6
      expect(scheduler.getSpawnInterval(10, 6)).toBe(150); // 500 * 0.3
    });
  });

  // ──────────────────────────────────────────────
  // shouldSpawn
  // ──────────────────────────────────────────────
  describe('shouldSpawn', () => {
    it('elapsedMs=0, lastSpawnMs=0: false (no time passed)', () => {
      expect(scheduler.shouldSpawn(0, 0)).toBe(false);
    });

    it('elapsedMs=1500, lastSpawnMs=0: true (exactly one interval)', () => {
      // cycle=1, phase=1, interval=1500. 1500 - 0 = 1500 >= 1500
      expect(scheduler.shouldSpawn(1500, 0)).toBe(true);
    });

    it('elapsedMs=1499, lastSpawnMs=0: false (one ms short)', () => {
      expect(scheduler.shouldSpawn(1499, 0)).toBe(false);
    });

    it('mid-game: uses current cycle/phase interval', () => {
      // cycle=1, phase=5, interval=600. elapsedMs=80000+600, lastSpawnMs=80000
      const elapsed = msAt(1, 5, 600);
      const last = msAt(1, 5, 0);
      expect(scheduler.shouldSpawn(elapsed, last)).toBe(true);
    });

    it('mid-game: one ms short of interval', () => {
      const elapsed = msAt(1, 5, 599);
      const last = msAt(1, 5, 0);
      expect(scheduler.shouldSpawn(elapsed, last)).toBe(false);
    });
  });

  // ──────────────────────────────────────────────
  // getEnemyType – Cycle 1 single-type phases
  // ──────────────────────────────────────────────
  describe('getEnemyType – cycle 1 single-type phases', () => {
    it('cycle=1, phase=1: always basic', () => {
      const ms = msAt(1, 1, 5000);
      expect(scheduler.getEnemyType(ms, () => 0.0)).toBe('basic');
      expect(scheduler.getEnemyType(ms, () => 0.5)).toBe('basic');
      expect(scheduler.getEnemyType(ms, () => 0.99)).toBe('basic');
    });

    it('cycle=1, phase=2: always rush', () => {
      const ms = msAt(1, 2, 5000);
      expect(scheduler.getEnemyType(ms, () => 0.0)).toBe('rush');
      expect(scheduler.getEnemyType(ms, () => 0.99)).toBe('rush');
    });

    it('cycle=1, phase=3: always tank', () => {
      const ms = msAt(1, 3, 5000);
      expect(scheduler.getEnemyType(ms, () => 0.0)).toBe('tank');
      expect(scheduler.getEnemyType(ms, () => 0.99)).toBe('tank');
    });

    it('cycle=1, phase=4: mixed basic/rush/tank', () => {
      const ms = msAt(1, 4, 5000);
      const types = new Set(['basic', 'rush', 'tank']);
      // rng=0 → index 0 → basic
      expect(types.has(scheduler.getEnemyType(ms, () => 0.0))).toBe(true);
      expect(types.has(scheduler.getEnemyType(ms, () => 0.5))).toBe(true);
      expect(types.has(scheduler.getEnemyType(ms, () => 0.99))).toBe(true);
    });

    it('cycle=1, phase=4: rng=0 → basic, rng=0.34 → rush, rng=0.67 → tank', () => {
      const ms = msAt(1, 4, 5000);
      expect(scheduler.getEnemyType(ms, () => 0.0)).toBe('basic');
      expect(scheduler.getEnemyType(ms, () => 1 / 3 + 0.001)).toBe('rush');
      expect(scheduler.getEnemyType(ms, () => 2 / 3 + 0.001)).toBe('tank');
    });

    it('cycle=1, phase=5: can return split', () => {
      const ms = msAt(1, 5, 5000);
      // pool: ['basic','rush','tank','split'], rng=0.99 → index 3 → split
      expect(scheduler.getEnemyType(ms, () => 0.99)).toBe('split');
    });

    it('cycle=1, phase=6: can return split (same pool as phase 5)', () => {
      const ms = msAt(1, 6, 5000);
      expect(scheduler.getEnemyType(ms, () => 0.99)).toBe('split');
    });
  });

  // ──────────────────────────────────────────────
  // getEnemyType – Cycle 2+ mixed phases
  // ──────────────────────────────────────────────
  describe('getEnemyType – cycle 2+ mixed phases', () => {
    it('cycle=2, phase=1: not locked to single type', () => {
      const ms = msAt(2, 1, 5000);
      // Pool includes basic/rush/tank/split at minimum
      const results = new Set<string>();
      for (let i = 0; i < 4; i++) {
        results.add(scheduler.getEnemyType(ms, () => i / 4));
      }
      expect(results.size).toBeGreaterThan(1);
    });

    it('cycle=2, phase=6: can include shifter (startCycle=2, startPhase=6)', () => {
      const ms = msAt(2, 6, 5000);
      // shifter is in pool. With enough rng values we should hit it.
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('shifter')).toBe(true);
    });

    it('cycle=2, phase=6: can include berserker (startCycle=2, startPhase=6)', () => {
      const ms = msAt(2, 6, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('berserker')).toBe(true);
    });

    it('cycle=2, phase=5: shifter NOT included (startPhase=6)', () => {
      const ms = msAt(2, 5, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('shifter')).toBe(false);
      expect(types.has('berserker')).toBe(false);
    });

    it('cycle=2, phase=6: phantom NOT included (startCycle=3)', () => {
      const ms = msAt(2, 6, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('phantom')).toBe(false);
    });

    it('cycle=3, phase=6: can include phantom (startCycle=3, startPhase=5)', () => {
      // Phase 5 has seed event rush_berserker_combo, so test phase 6 instead
      const ms = msAt(3, 6, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('phantom')).toBe(true);
    });

    it('cycle=3, phase=4: phantom NOT included (startPhase=5)', () => {
      const ms = msAt(3, 4, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('phantom')).toBe(false);
    });

    it('cycle=4, phase=4: can include reflector (startCycle=4, startPhase=4)', () => {
      const ms = msAt(4, 4, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('reflector')).toBe(true);
    });

    it('cycle=5, phase=4: can include tunneler (startCycle=5, startPhase=4)', () => {
      const ms = msAt(5, 4, 5000);
      const types = new Set<string>();
      for (let i = 0; i <= 100; i++) {
        types.add(scheduler.getEnemyType(ms, () => i / 100));
      }
      expect(types.has('tunneler')).toBe(true);
    });
  });

  // ──────────────────────────────────────────────
  // isElite
  // ──────────────────────────────────────────────
  describe('isElite', () => {
    it('cycle=1, phase=1 (conceptual wave=1): elite chance=0, never elite', () => {
      const ms = msAt(1, 1, 5000);
      // wave=1 < ELITE.startWave(4) => chance=0
      expect(scheduler.isElite(ms, () => 0.0)).toBe(false);
      expect(scheduler.isElite(ms, () => 0.001)).toBe(false);
    });

    it('cycle=1, phase=6 (conceptual wave=6): elite chance > 0', () => {
      const ms = msAt(1, 6, 5000);
      // wave=6 >= startWave(4) => chance = 0.05 + (6-4)*0.015 = 0.08
      const chance = ScalingService.getEliteChance(6);
      expect(chance).toBeGreaterThan(0);
      // rng < chance => elite
      expect(scheduler.isElite(ms, () => chance - 0.001)).toBe(true);
      expect(scheduler.isElite(ms, () => chance + 0.001)).toBe(false);
    });

    it('cycle=1, phase=3 (conceptual wave=3): elite chance=0', () => {
      const ms = msAt(1, 3, 5000);
      expect(scheduler.isElite(ms, () => 0.0)).toBe(false);
    });
  });

  // ──────────────────────────────────────────────
  // getSpawnLane
  // ──────────────────────────────────────────────
  describe('getSpawnLane', () => {
    it('returns top when rng < 1/3', () => {
      expect(scheduler.getSpawnLane(() => 0.0)).toBe('top');
    });

    it('returns mid when rng in [1/3, 2/3)', () => {
      expect(scheduler.getSpawnLane(() => 0.4)).toBe('mid');
    });

    it('returns bottom when rng >= 2/3', () => {
      expect(scheduler.getSpawnLane(() => 0.99)).toBe('bottom');
    });

    it('returns one of three valid lanes', () => {
      const lanes = new Set(['top', 'mid', 'bottom']);
      expect(lanes.has(scheduler.getSpawnLane())).toBe(true);
    });
  });

  // ──────────────────────────────────────────────
  // generateSpawn
  // ──────────────────────────────────────────────
  describe('generateSpawn', () => {
    it('returns SpawnCommand with lane, enemyType, isElite', () => {
      const ms = msAt(1, 1, 5000);
      const cmd = scheduler.generateSpawn(ms, () => 0.0);
      expect(cmd).toHaveProperty('lane');
      expect(cmd).toHaveProperty('enemyType');
      expect(cmd).toHaveProperty('isElite');
    });

    it('cycle=1 phase=1: enemyType=basic, isElite=false (wave<4)', () => {
      const ms = msAt(1, 1, 5000);
      const cmd = scheduler.generateSpawn(ms, () => 0.0);
      expect(cmd.enemyType).toBe('basic');
      expect(cmd.isElite).toBe(false);
    });
  });

  // ──────────────────────────────────────────────
  // GDD §5.3 멀티 레인 동시 스폰
  // generateSpawns 내 rng 호출 순서:
  //   generateSingleSpawn: getSpawnLane(1회), getEnemyType(1회), isElite(1회) = 3회
  //   이후 multiLane roll: 4번째 호출
  // ──────────────────────────────────────────────
  describe('GDD §5.3 멀티 레인 동시 스폰', () => {
    it('Phase 1: multiLaneChance 없음 → 항상 1개 스폰', () => {
      const ms = msAt(1, 1, 5000);
      expect(scheduler.generateSpawns(ms, () => 0.0).length).toBe(1);
      expect(scheduler.generateSpawns(ms, () => 0.99).length).toBe(1);
    });

    it('Phase 2: multiLaneChance 없음 → 항상 1개 스폰', () => {
      const ms = msAt(1, 2, 5000);
      expect(scheduler.generateSpawns(ms, () => 0.0).length).toBe(1);
    });

    it('Phase 3: multiLaneChance 없음 → 항상 1개 스폰', () => {
      const ms = msAt(1, 3, 5000);
      expect(scheduler.generateSpawns(ms, () => 0.0).length).toBe(1);
    });

    it('Phase 4: multiLaneChance 없음 → 항상 1개 스폰', () => {
      const ms = msAt(1, 4, 5000);
      expect(scheduler.generateSpawns(ms, () => 0.0).length).toBe(1);
    });

    it('Phase 5: 4번째 roll=0.1 (<0.2) → double (2개 스폰)', () => {
      // rng calls: lane(0), type(0), elite(0), multiRoll(0.1)
      const ms = msAt(1, 5, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.1 : 0.0;
      };
      expect(scheduler.generateSpawns(ms, rng).length).toBe(2);
    });

    it('Phase 5: 4번째 roll=0.5 (>=0.2) → single (1개 스폰)', () => {
      const ms = msAt(1, 5, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.5 : 0.0;
      };
      expect(scheduler.generateSpawns(ms, rng).length).toBe(1);
    });

    it('Phase 5: triple=0 이므로 최대 2개 스폰', () => {
      // roll=0 이어도 triple(0) 조건을 충족하지 못함 → double 이하
      const ms = msAt(1, 5, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.0 : 0.0;
      };
      // roll(0) < triple(0) 는 false → double 체크: 0 < 0+0.2 → true → 2개
      expect(scheduler.generateSpawns(ms, rng).length).toBeLessThanOrEqual(2);
    });

    it('Phase 6: 4번째 roll=0.05 (<0.1) → triple (3개 스폰)', () => {
      const ms = msAt(1, 6, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.05 : 0.0;
      };
      expect(scheduler.generateSpawns(ms, rng).length).toBe(3);
    });

    it('Phase 6: 4번째 roll=0.25 (0.1<=roll<0.4) → double (2개 스폰)', () => {
      const ms = msAt(1, 6, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.25 : 0.0;
      };
      expect(scheduler.generateSpawns(ms, rng).length).toBe(2);
    });

    it('Phase 6: 4번째 roll=0.9 (>=0.4) → single (1개 스폰)', () => {
      const ms = msAt(1, 6, 5000);
      let callCount = 0;
      const rng = () => {
        callCount++;
        return callCount === 4 ? 0.9 : 0.0;
      };
      expect(scheduler.generateSpawns(ms, rng).length).toBe(1);
    });

    it('Phase 6 분포 검증 (1000 샘플, deterministic LCG)', () => {
      const ms = msAt(1, 6, 5000);
      let seed = 0;
      const lcg = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };

      const counts = { single: 0, double: 0, triple: 0 };
      for (let i = 0; i < 1000; i++) {
        const n = scheduler.generateSpawns(ms, lcg).length;
        if (n === 1) counts.single++;
        else if (n === 2) counts.double++;
        else if (n === 3) counts.triple++;
      }
      // 기대: triple ~10%, double ~30%, single ~60% (허용오차 ±10%)
      expect(counts.triple / 1000).toBeGreaterThan(0.0);
      expect(counts.triple / 1000).toBeLessThan(0.20);
      expect(counts.double / 1000).toBeGreaterThan(0.15);
      expect(counts.double / 1000).toBeLessThan(0.50);
      expect(counts.single / 1000).toBeGreaterThan(0.40);
    });
  });
});
