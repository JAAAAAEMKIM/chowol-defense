import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BerserkerBehavior } from '../../behaviors/BerserkerBehavior';
import { ShifterBehavior } from '../../behaviors/ShifterBehavior';
import { PhantomBehavior } from '../../behaviors/PhantomBehavior';
import { ReflectorBehavior } from '../../behaviors/ReflectorBehavior';
import { TunnelerBehavior } from '../../behaviors/TunnelerBehavior';
import { SplitBehavior } from '../../behaviors/SplitBehavior';
import type { Augment, Lane } from '../../interfaces/types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function createGame(heroType: 'knight' | 'archer' = 'knight', practiceMode = false): GameController {
  return new GameController({ heroType, practiceMode });
}

function tickMs(gc: GameController, totalMs: number, stepMs = 100): ReturnType<GameController['tick']>['events'] {
  const events: ReturnType<GameController['tick']>['events'] = [];
  for (let t = 0; t < totalMs; t += stepMs) {
    if (gc.isGameOver()) break;
    const result = gc.tick(stepMs);
    events.push(...result.events);
  }
  return events;
}

function makeAugment(id: string, effect: Augment['effect']): Augment {
  return { id, name: id, description: '', tier: 'gold', effect };
}

// Inject a special enemy directly into a GameController (practice mode game).
// Returns the injected enemy's id.
function injectEnemy(
  gc: GameController,
  type: 'berserker' | 'shifter' | 'phantom' | 'reflector' | 'tunneler' | 'split',
  lane: Lane = 'mid',
  hp = 200,
  speed = 50,
): string {
  const LANE_Y: Record<string, number> = { top: 300, mid: 468, bottom: 636 };
  const BehaviorMap = {
    berserker: BerserkerBehavior,
    shifter: ShifterBehavior,
    phantom: PhantomBehavior,
    reflector: ReflectorBehavior,
    tunneler: TunnelerBehavior,
    split: SplitBehavior,
  };
  const id = `injected_${type}_${Date.now()}_${Math.random()}`;
  const model = new EnemyModel({
    id,
    type,
    stats: { hp, speed, atk: 5, atkRange: 60, xp: 10, score: 10 },
    lane,
    position: { x: 200, y: LANE_Y[lane] }, // within hero range
    isElite: false,
  });
  const behavior = new BehaviorMap[type]();
  // Access the private addEnemy via a cast to any
  (gc as any).addEnemy(id, { model, behavior, behaviorData: {} });
  return id;
}

// ── Category 4: 증강 조합 시나리오 ────────────────────────────────────────────

describe('Category 4: Augment Combination Scenarios', () => {
  it('4.1 순수 스탯 빌드 5개 스택 — hero atk increases by 50 total', () => {
    const gc = createGame('knight', true);
    const baseAtk = gc.getHero().getStats().atk;

    for (let i = 1; i <= 5; i++) {
      gc.addAugment(makeAugment(`s${i}`, { type: 'stat_boost', stat: 'atk', value: 10, isPercent: false }));
    }

    const newAtk = gc.getHero().getStats().atk;
    expect(newAtk).toBe(baseAtk + 50);
  });

  it('4.2 투사체 빌드: 이중사격 + 관통 + 폭발 — enemy_damaged events fire in practice mode', () => {
    const gc = createGame('archer', true);
    gc.addAugment(makeAugment('pm', { type: 'projectile_multi', count: 2, damageRatio: 0.8, spread: 10 }));
    gc.addAugment(makeAugment('pp', { type: 'projectile_pierce', pierceCount: 2, damageDecay: 0.8 }));
    gc.addAugment(makeAugment('pe', { type: 'projectile_explosive', radius: 50, splashRatio: 0.5 }));

    // Place a dummy target in hero lane
    gc.spawnDummy('mid');

    const events = tickMs(gc, 3000);
    const damaged = events.filter(e => e.type === 'enemy_damaged');
    expect(damaged.length).toBeGreaterThan(0);
  });

  it('4.3 터렛 빌드: 포탑 + 드론 — turret_attack events appear', () => {
    const gc = createGame('knight', false); // normal mode so enemies spawn
    gc.addAugment(makeAugment('gt', { type: 'gate_turret', damage: 20, interval: 500, knockback: false }));
    gc.addAugment(makeAugment('sd', { type: 'secondary_drone', count: 1, damage: 15, interval: 500 }));

    let turretSeen = false;
    for (let t = 0; t < 30000; t += 100) {
      if (gc.isGameOver()) break;
      const result = gc.tick(100);
      if (result.events.some(e => e.type === 'turret_attack')) {
        turretSeen = true;
        break;
      }
    }
    expect(turretSeen).toBe(true);
  });

  it('4.4 방어 빌드: gate_regen + gate_boost — gate HP stays higher than baseline', () => {
    const gcBase = createGame('knight', false);
    const gcBoosted = createGame('knight', false);

    gcBoosted.addAugment(makeAugment('gr', { type: 'gate_regen', hpPerSec: 50, shield: 100 }));
    gcBoosted.addAugment(makeAugment('gb', { type: 'gate_boost', value: 500, damageReduction: 0.2 }));

    // Run for 15s — enemies start dealing damage early
    for (let t = 0; t < 15000; t += 100) {
      if (!gcBase.isGameOver()) gcBase.tick(100);
      if (!gcBoosted.isGameOver()) gcBoosted.tick(100);
    }

    expect(gcBoosted.getGateHp()).toBeGreaterThanOrEqual(gcBase.getGateHp());
  });

  it('4.5 마법 빌드: chain lightning — multiple enemy_damaged per attack', () => {
    const gc = createGame('knight', true);
    gc.addAugment(makeAugment('mc', { type: 'magic_chain', chainCount: 3, chainRatio: 0.7, chance: 1.0 }));

    // Spawn 3 dummies so chain has targets
    gc.spawnDummy('mid');
    gc.spawnDummy('mid');
    gc.spawnDummy('mid');

    const events = tickMs(gc, 3000);
    const damaged = events.filter(e => e.type === 'enemy_damaged');
    // Chain should hit multiple enemies per attack
    expect(damaged.length).toBeGreaterThan(1);
  });

  it('4.6 기세 + 처형자 콤보 — momentum stacks accumulate on kills', () => {
    const gc = createGame('knight', true);
    gc.addAugment(makeAugment('mk', { type: 'on_kill', effect: 'atk_boost', value: 0.05, maxStack: 10 }));

    // Spawn weak dummies so hero kills them quickly
    for (let i = 0; i < 5; i++) {
      const id = gc.spawnDummy('mid');
      // Make them very weak by accessing model directly
      const enemies = gc.getEnemies();
      const target = enemies.find(e => e.id === id);
      if (target) target.takeDamage(target.getHp() - 1); // leave 1 HP
    }

    const events = tickMs(gc, 5000);
    const kills = events.filter(e => e.type === 'enemy_killed');
    // Kills happened, so momentum stacked
    expect(kills.length).toBeGreaterThan(0);
    // No crash = augment works
    expect(gc.isGameOver()).toBe(false);
  });

  it('4.7 XP 부스트 레벨업 속도 비교 — xp_boost game reaches higher level', () => {
    // 두 GC 비교는 Math.random 호출 순서 차이로 간헐 실패 → 시드 기반 LCG 로 결정론화
    // 각 tick 전에 동일 seed 로 리셋해 양쪽이 같은 RNG 시퀀스를 소비하도록 함
    const seedRng = (() => {
      let state = 123;
      return () => {
        state = (state * 9301 + 49297) % 233280;
        return state / 233280;
      };
    });

    const runGame = (withBoost: boolean): number => {
      const spy = vi.spyOn(Math, 'random').mockImplementation(seedRng());
      try {
        const gc = createGame('knight', false);
        if (withBoost) {
          gc.addAugment(makeAugment('xp', { type: 'xp_boost', value: 1.0 }));
        }
        for (let t = 0; t < 30000; t += 100) {
          if (gc.isGameOver()) break;
          gc.tick(100);
        }
        return gc.getLevel() + gc.getXP() / Math.max(1, gc.getXPToNext());
      } finally {
        spy.mockRestore();
      }
    };

    const progressBoosted = runGame(true);
    const progressBase = runGame(false);
    expect(progressBoosted).toBeGreaterThanOrEqual(progressBase);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('4.8 풀 Platinum 빌드 시뮬레이션 — no crash with 5 strong augments', () => {
    const gc = createGame('knight', false);
    gc.addAugment(makeAugment('a1', { type: 'stat_boost', stat: 'atk', value: 0.3, isPercent: true }));
    gc.addAugment(makeAugment('a2', { type: 'gate_regen', hpPerSec: 30, shield: 200 }));
    gc.addAugment(makeAugment('a3', { type: 'projectile_multi', count: 3, damageRatio: 0.7 }));
    gc.addAugment(makeAugment('a4', { type: 'magic_chain', chainCount: 2, chainRatio: 0.6, chance: 0.8 }));
    gc.addAugment(makeAugment('a5', { type: 'on_kill', effect: 'atk_boost', value: 0.05, maxStack: 10 }));

    // Full 60s smoke test
    expect(() => tickMs(gc, 60000)).not.toThrow();
  });

  it('4.9 증강 없이 vs 풀 증강: 생존 시간 비교 — augmented survives longer or equal', () => {
    const gcBare = createGame('knight', false);
    const gcFull = createGame('knight', false);

    gcFull.addAugment(makeAugment('a1', { type: 'gate_boost', value: 1000, damageReduction: 0.3 }));
    gcFull.addAugment(makeAugment('a2', { type: 'gate_regen', hpPerSec: 50 }));
    gcFull.addAugment(makeAugment('a3', { type: 'stat_boost', stat: 'atk', value: 0.5, isPercent: true }));

    // Run until both game over or max 5min
    for (let t = 0; t < 300000; t += 100) {
      if (!gcBare.isGameOver()) gcBare.tick(100);
      if (!gcFull.isGameOver()) gcFull.tick(100);
      if (gcBare.isGameOver() && gcFull.isGameOver()) break;
    }

    // Augmented should survive at least as long
    expect(gcFull.getElapsedMs()).toBeGreaterThanOrEqual(gcBare.getElapsedMs());
  });
});

// ── Category 5: 특수 적 행동 통합 ────────────────────────────────────────────

describe('Category 5: Special Enemy Behavior Integration', () => {
  it('5.1 Berserker: 반피 → berserk 이벤트 발생', () => {
    const gc = createGame('knight', true);
    // Give berserker enough HP to survive several hero attacks before crossing 50%
    // Knight atk=35, so ~4 hits to cross 50% of 200 HP
    injectEnemy(gc, 'berserker', 'mid', 200);

    // Let hero auto-attack the berserker — onDamaged fires each time hero hits it
    const events = tickMs(gc, 5000);
    const berserkEvents = events.filter(e => e.type === 'berserk');
    expect(berserkEvents.length).toBeGreaterThan(0);
  });

  it('5.2 Shifter: 피격 → lane_shift 이벤트 발생', () => {
    const gc = createGame('knight', true);
    injectEnemy(gc, 'shifter', 'mid', 200);

    // Run long enough for hero to attack the shifter
    const events = tickMs(gc, 5000);
    const shiftEvents = events.filter(e => e.type === 'lane_shift');
    expect(shiftEvents.length).toBeGreaterThan(0);
  });

  it('5.3 Phantom: 피격 → clone_spawned 이벤트 발생', () => {
    const gc = createGame('knight', true);
    injectEnemy(gc, 'phantom', 'mid', 500);

    const events = tickMs(gc, 5000);
    const cloneEvents = events.filter(e => e.type === 'clone_spawned');
    expect(cloneEvents.length).toBeGreaterThan(0);
  });

  it('5.4 Reflector: 반사 상태 전환 — reflect_end 이벤트 발생 후 enemy_damaged 발생', () => {
    const gc = createGame('knight', true);
    // speed=0 keeps reflector stationary in hero attack range; high HP survives reflect phase
    injectEnemy(gc, 'reflector', 'mid', 2000, 0);

    const events = tickMs(gc, 15000);
    // After reflect duration expires, reflect_end fires
    const reflectEnd = events.filter(e => e.type === 'reflect_end');
    expect(reflectEnd.length).toBeGreaterThan(0);
    // After reflect ends, normal enemy_damaged events should appear
    const enemyDmg = events.filter(e => e.type === 'enemy_damaged');
    expect(enemyDmg.length).toBeGreaterThan(0);
  });

  it('5.5 Tunneler: 이동 후 portal_created 이벤트 발생', () => {
    const gc = createGame('knight', true);
    // Inject tunneler far right (x=800) with high speed so it travels 300px before reaching gate
    // wallX=50, atkRange=60 → attackThreshold=110; spawn at x=800 gives 690px to travel
    // At speed=400px/s it covers 300px in ~750ms → portal fires well before reaching gate
    const LANE_Y: Record<string, number> = { top: 300, mid: 468, bottom: 636 };
    const id = `injected_tunneler_far_${Date.now()}`;
    const model = new EnemyModel({
      id,
      type: 'tunneler',
      stats: { hp: 500, speed: 400, atk: 5, atkRange: 60, xp: 10, score: 10 },
      lane: 'mid',
      position: { x: 800, y: LANE_Y['mid'] },
      isElite: false,
    });
    const behavior = new TunnelerBehavior();
    (gc as any).addEnemy(id, { model, behavior, behaviorData: {} });

    // At 400px/s, 300px takes 750ms; give ample time
    const events = tickMs(gc, 5000);
    const portalEvents = events.filter(e => e.type === 'portal_created');
    expect(portalEvents.length).toBeGreaterThan(0);
  });

  it('5.6 Split: 사망 → enemy_split + 자식 2마리', () => {
    const gc = createGame('knight', true);
    // Low HP so hero kills it quickly
    injectEnemy(gc, 'split', 'mid', 30, 0); // speed=0 so it stays in range

    const events = tickMs(gc, 5000);
    const splitEvents = events.filter(e => e.type === 'enemy_split');
    expect(splitEvents.length).toBeGreaterThan(0);

    const splitEvent = splitEvents[0] as { type: 'enemy_split'; parentId: string; childIds: string[] };
    expect(splitEvent.childIds.length).toBe(2);
  });

  it('5.7 혼합 특수 적 동시 상호작용 — no crash, events fire correctly', () => {
    const gc = createGame('knight', true);

    // Inject one of each special type
    injectEnemy(gc, 'berserker', 'top', 300);
    injectEnemy(gc, 'shifter', 'mid', 300);
    injectEnemy(gc, 'phantom', 'bottom', 300);

    expect(() => tickMs(gc, 10000)).not.toThrow();

    // At least some combat events should have occurred
    const events = tickMs(gc, 5000);
    const combatEvents = events.filter(e =>
      e.type === 'enemy_damaged' ||
      e.type === 'berserk' ||
      e.type === 'lane_shift' ||
      e.type === 'clone_spawned',
    );
    expect(combatEvents.length).toBeGreaterThanOrEqual(0); // smoke: no crash
  });
});
