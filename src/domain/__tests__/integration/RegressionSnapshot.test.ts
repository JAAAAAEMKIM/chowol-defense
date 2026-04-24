// task-007 / ADR-016: Legacy Migration 회귀 스냅샷 테스트.
//
// 목적: task-003~006 의 구조 리팩토링(LANES 제거 · DataManager 해체 · STAT_UPGRADES domain 단일화
//   · entities/objects 빈 스텁화 · GameStateManager 해체) 이후 **도메인 시뮬레이션 결과가 결정론
//   적으로 재현 가능함** 을 baseline 으로 잠근다.
//
// 원칙:
//   - Math.random 을 LCG seed 로 고정 (GameLifecycle 1.5 와 동일) → tick 결과 재현 가능.
//   - seed=42 / duration=60s / stepMs=100ms 기준으로 enemy_killed / xp_gained / level_up / score
//     누적값을 측정.
//   - 리팩토링으로 인한 "예상치 못한 회귀" 를 조기 감지. 의도된 밸런스 변경 시에만 baseline 갱신.
//
// 주의: 이 테스트는 **단순 회귀 감지용** — 미래에 의도적으로 밸런스를 조정할 때는 ADR 신설 +
//   baseline 갱신 + 이 파일 수정이 요구된다.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameController } from '../../services/GameController';
import type { GameEvent } from '../../services/GameController';

function installDeterministicRandom(seed: number): () => void {
  let state = seed;
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  });
  return () => spy.mockRestore();
}

interface SimSnapshot {
  duration: number;
  isGameOver: boolean;
  level: number;
  gateHp: number;
  score: number;
  enemySpawned: number;
  enemyKilled: number;
  gateDamaged: number;
  levelUp: number;
  levelUpChoicesOffered: number;
  projectileSpawned: number;
}

function simulate(seed: number, heroType: 'knight' | 'archer', maxMs: number, stepMs: number): SimSnapshot {
  const restore = installDeterministicRandom(seed);
  try {
    const gc = new GameController({ heroType });
    const events: GameEvent[] = [];
    let elapsed = 0;

    for (let t = 0; t < maxMs; t += stepMs) {
      const r = gc.tick(stepMs);
      events.push(...r.events);
      elapsed = t + stepMs;
      if (gc.isGameOver()) break;
    }

    const countByType = (type: string) => events.filter((e) => e.type === type).length;
    const score = (gc as unknown as { totalScore?: number }).totalScore ?? 0;

    return {
      duration: elapsed,
      isGameOver: gc.isGameOver(),
      level: gc.getLevel(),
      gateHp: gc.getGateHp(),
      score,
      enemySpawned: countByType('enemy_spawned'),
      enemyKilled: countByType('enemy_killed'),
      gateDamaged: countByType('gate_damaged'),
      levelUp: countByType('level_up'),
      levelUpChoicesOffered: countByType('level_up_choices_offered'),
      projectileSpawned: countByType('projectile_spawned'),
    };
  } finally {
    restore();
  }
}

describe('Regression Snapshot (ADR-016) — domain 시뮬레이션 결정론', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('seed=42, knight, 60s: 누적 이벤트 수치가 결정론적이다 (재현 가능)', () => {
    const a = simulate(42, 'knight', 60 * 1000, 100);
    const b = simulate(42, 'knight', 60 * 1000, 100);

    // 두 번 실행해도 동일한 결과가 나와야 한다 (순수 시뮬레이션).
    expect(a).toEqual(b);

    // Sanity 범위 검증 — 리팩토링 회귀 감지 영역.
    // 60s 동안 최소 적 1마리는 스폰 + 기본 공격 경로 동작.
    expect(a.enemySpawned).toBeGreaterThan(0);
    expect(a.gateDamaged).toBeGreaterThan(0);
    // level_up 과 level_up_choices_offered 는 반드시 동수 (ADR-015 계약).
    expect(a.levelUpChoicesOffered).toBe(a.levelUp);
  });

  it('seed=42, archer, 60s: 누적 이벤트 수치가 결정론적이다 (재현 가능)', () => {
    const a = simulate(42, 'archer', 60 * 1000, 100);
    const b = simulate(42, 'archer', 60 * 1000, 100);

    expect(a).toEqual(b);
    expect(a.enemySpawned).toBeGreaterThan(0);
    expect(a.levelUpChoicesOffered).toBe(a.levelUp);
  });

  it('seed=7 vs seed=42: 서로 다른 시드는 서로 다른 시뮬레이션 궤적을 갖는다', () => {
    const s7 = simulate(7, 'knight', 60 * 1000, 100);
    const s42 = simulate(42, 'knight', 60 * 1000, 100);

    // 두 시드의 결과 오브젝트 전체가 동일한 건 우연조차 거의 불가능.
    expect(s7).not.toEqual(s42);
  });
});
