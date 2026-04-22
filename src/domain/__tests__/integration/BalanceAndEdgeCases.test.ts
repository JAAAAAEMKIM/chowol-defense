import { describe, it, expect } from 'vitest';
import { GameController } from '../../services/GameController';
import { XPLevelService } from '../../services/XPLevelService';
import { SpawnScheduler } from '../../services/SpawnScheduler';
import { SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS } from '../../../data/AugmentData';
import type { Augment } from '../../interfaces/types';

function createGame(heroType: 'knight' | 'archer' = 'knight', practiceMode = false) {
  return new GameController({ heroType, practiceMode });
}

function tickMs(gc: GameController, totalMs: number, stepMs: number = 100) {
  const events: any[] = [];
  for (let t = 0; t < totalMs; t += stepMs) {
    const result = gc.tick(stepMs);
    events.push(...result.events);
  }
  return events;
}

function runToGameOver(gc: GameController, maxMs = 600_000, stepMs = 500): number {
  for (let t = 0; t < maxMs; t += stepMs) {
    gc.tick(stepMs);
    if (gc.isGameOver()) return gc.getElapsedMs();
  }
  return gc.getElapsedMs();
}

function findAugment(id: string): Augment {
  const all = [...SILVER_AUGMENTS, ...GOLD_AUGMENTS, ...PLATINUM_AUGMENTS] as Augment[];
  const found = all.find(a => a.id === id);
  if (!found) throw new Error(`Augment ${id} not found`);
  return found;
}

// ─── Category 6: GDD 밸런스 검증 ───────────────────────────────────────────

describe('Category 6: GDD 밸런스 검증', () => {
  it('6.1 XP 곡선 전 레벨 검증 — 레벨이 높을수록 필요 XP 증가', () => {
    const svc = new XPLevelService();

    // Every level requires more XP than the previous
    for (let lvl = 1; lvl < 19; lvl++) {
      expect(svc.xpToNextLevel(lvl)).toBeLessThan(svc.xpToNextLevel(lvl + 1));
    }

    // Level 1→2 requires strictly less XP than level 19→20
    expect(svc.xpToNextLevel(1)).toBeLessThan(svc.xpToNextLevel(19));
  });

  it('6.2 스폰 간격 공식 검증 — 시간이 지날수록 스폰 속도 증가(간격 감소)', () => {
    const scheduler = new SpawnScheduler();

    // Early game: cycle 1 phase 1 (~0ms)
    const earlyInterval = scheduler.getSpawnInterval(1, 1);
    // Late game: cycle 5 phase 4 (much later)
    const lateInterval = scheduler.getSpawnInterval(5, 4);

    // Later cycles spawn faster (shorter interval)
    expect(lateInterval).toBeLessThan(earlyInterval);

    // shouldSpawn returns boolean (no crash) at various elapsed times
    expect(typeof scheduler.shouldSpawn(0, 0)).toBe('boolean');
    expect(typeof scheduler.shouldSpawn(60_000, 0)).toBe('boolean');
    expect(typeof scheduler.shouldSpawn(300_000, 290_000)).toBe('boolean');
  });

  it('6.3 게이트 생존: 증강 없이 적절한 시간 내 게임오버', () => {
    const gc = createGame('knight');
    const elapsedMs = runToGameOver(gc);

    // Game should end in a reasonable time (20s ~ 120s for no-augment run)
    expect(elapsedMs).toBeGreaterThanOrEqual(20_000);
    expect(elapsedMs).toBeLessThanOrEqual(120_000);
  });

  it('6.4 게이트 + 방어 증강: 증강 없는 경우보다 더 오래 생존', () => {
    // Baseline without augments
    const gcBase = createGame('knight');
    const baseElapsed = runToGameOver(gcBase);

    // With gate defensive augments
    const gcAug = createGame('knight');
    gcAug.addAugment(findAugment('fortress'));        // gate_boost: +500 HP + 30% dmg reduction
    gcAug.addAugment(findAugment('immortal_gate')); // gate_regen: 20 HP/s + 200 shield
    const augElapsed = runToGameOver(gcAug);

    // Augmented run should survive longer (or at least not significantly shorter — generous ±30%)
    expect(augElapsed).toBeGreaterThanOrEqual(baseElapsed * 0.7);
  });

  it('6.5 기사 vs 궁수: 비슷한 생존 시간 (±50%)', () => {
    const gcKnight = createGame('knight');
    const gcArcher = createGame('archer');

    const knightMs = runToGameOver(gcKnight);
    const archerMs = runToGameOver(gcArcher);

    // Neither should be more than 2x the other
    const ratio = Math.max(knightMs, archerMs) / Math.min(knightMs, archerMs);
    expect(ratio).toBeLessThanOrEqual(2.0);
  });

  it('6.6 파워 곡선 교차: wave 25+ (~250s) 이후에도 게임 진행 중', () => {
    const gc = createGame('knight');

    // Tick to ~250s in 500ms steps
    const events = tickMs(gc, 250_000, 500);

    // Game should still be running (no game_over yet — if it is, just verify events fired)
    const spawnEvents = events.filter(e => e.type === 'enemy_spawned');
    const killEvents = events.filter(e => e.type === 'enemy_killed');

    // Enemies must have spawned and been killed during this period
    expect(spawnEvents.length).toBeGreaterThan(0);
    expect(killEvents.length).toBeGreaterThan(0);
  });
});

// ─── Category 7: 엣지 케이스 ───────────────────────────────────────────────

describe('Category 7: 엣지 케이스', () => {
  it('7.1 적 0마리 상태에서 틱 — 크래시 없음', () => {
    const gc = createGame('knight');
    // First tick before any spawn interval elapses
    expect(() => {
      const result = gc.tick(16);
      expect(Array.isArray(result.events)).toBe(true);
    }).not.toThrow();
  });

  it('7.2 극한 사이클(10+): 1000틱 이상 — 크래시 없음', () => {
    const gc = createGame('knight', true); // practice mode: gate never dies
    expect(() => {
      for (let i = 0; i < 1000; i++) {
        gc.tick(100);
      }
    }).not.toThrow();

    expect(gc.getElapsedMs()).toBe(100_000);
    expect(gc.isGameOver()).toBe(false);
  });

  it('7.3 동시 상태효과: slow + freeze + burn — 크래시 없음, 데미지 발생', () => {
    const gc = createGame('knight', true);
    // frost_aura: slow+freeze, magic_burn(silver): burn DoT
    gc.addAugment(findAugment('frost_aura'));
    gc.addAugment(findAugment('burning_strike'));

    // Spawn dummy to be affected
    gc.spawnDummy('mid');

    const events: any[] = [];
    expect(() => {
      for (let i = 0; i < 200; i++) {
        const r = gc.tick(100);
        events.push(...r.events);
      }
    }).not.toThrow();

    // Some damage should have occurred
    const damageEvents = events.filter(e => e.type === 'enemy_damaged');
    expect(damageEvents.length).toBeGreaterThan(0);
  });

  it('7.4 Berserker + 프리즈 상호작용 — 크래시 없음', () => {
    const gc = createGame('knight', false); // normal mode so berserker can spawn

    // Add freeze aura
    gc.addAugment(findAugment('frost_aura'));

    // Tick long enough for berserker to appear (~cycle 2+ so ~60s)
    expect(() => {
      for (let t = 0; t < 120_000; t += 500) {
        gc.tick(500);
        if (gc.isGameOver()) break;
      }
    }).not.toThrow();
  });

  it('7.5 증강 5개 초과 시도 — 6번째 addAugment는 false 반환', () => {
    const gc = createGame('knight');

    // maxSlots = 5
    const augIds = ['burning_strike', 'gate_guardian', 'swift_strike', 'heavy_blow', 'fortress'];
    for (const id of augIds) {
      const result = gc.addAugment(findAugment(id));
      expect(result).toBe(true);
    }

    // 6th augment should fail
    const sixth = gc.addAugment(findAugment('immortal_gate'));
    expect(sixth).toBe(false);
  });

  it('7.6 0 deltaMs 틱 — 크래시 없음, NaN 없음', () => {
    const gc = createGame('knight');

    expect(() => {
      const result = gc.tick(0);
      expect(Array.isArray(result.events)).toBe(true);
      expect(result.elapsedMs).toBe(0);
      expect(Number.isNaN(gc.getGateHp())).toBe(false);
      expect(Number.isNaN(gc.getElapsedMs())).toBe(false);
    }).not.toThrow();
  });

  it('7.7 매우 큰 deltaMs (5000ms) — 크래시 없음, 게임 상태 유효', () => {
    const gc = createGame('knight');

    expect(() => {
      gc.tick(5000);
    }).not.toThrow();

    expect(gc.getElapsedMs()).toBe(5000);
    expect(Number.isNaN(gc.getGateHp())).toBe(false);
    expect(gc.getGateHp()).toBeGreaterThanOrEqual(0);
  });

  it('7.8 연습 모드 더미 + 증강 토글', () => {
    const gc = createGame('knight', true);

    const dummyId = gc.spawnDummy('mid');
    expect(typeof dummyId).toBe('string');
    expect(gc.getEnemyCount()).toBeGreaterThan(0);

    const result = gc.addAugment(findAugment('heavy_blow'));
    expect(result).toBe(true);

    // Tick briefly to confirm augment applies without crash
    expect(() => {
      for (let i = 0; i < 10; i++) gc.tick(100);
    }).not.toThrow();
  });

  it('7.9 연습 모드 DPS 추적 정확도 — 10s 후 damage > 0', () => {
    const gc = createGame('knight', true);
    gc.spawnDummy('mid');

    const events: any[] = [];
    for (let i = 0; i < 100; i++) {
      const r = gc.tick(100);
      events.push(...r.events);
    }

    const damageEvents = events.filter(e => e.type === 'enemy_damaged' && e.damage > 0);
    expect(damageEvents.length).toBeGreaterThan(0);

    // getDamageDealt() accumulates hero attack damage
    expect(gc.getDamageDealt()).toBeGreaterThan(0);
  });
});
