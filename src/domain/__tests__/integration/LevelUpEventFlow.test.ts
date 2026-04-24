// task-005 / ADR-015: level_up_choices_offered 이벤트 시퀀스 통합 테스트.
// level_up 이 emit 되면 동일 tick 내에서 level_up_choices_offered 가 바로 뒤이어 emit 되어야 하며,
// payload 는 newLevel / isMilestone / choices(StatUpgrade[3]) 를 모두 포함해야 한다.
//
// task-007 회귀 수정 (2026-04-23): 원래 구현은 raw Math.random 에 의존해, 다른 integration
// 테스트가 먼저 실행되면 Math.random 호출 히스토리가 누적되어 스폰 순서가 바뀌고 gate 가
// level_up 전에 파괴되는 flaky 현상이 있었다. GameLifecycle 1.5 와 동일한 LCG seed-mock 을
// 적용해 결정론적 실행을 보장한다. (seed=42 시뮬레이션 실측: 30.6s 시점에 level 2 도달.)

import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameController } from '../../services/GameController';
import type { GameEvent } from '../../services/GameController';
import { XP } from '../../constants/BalanceConstants';

type LevelUpEvent = Extract<GameEvent, { type: 'level_up' }>;
type ChoicesOfferedEvent = Extract<GameEvent, { type: 'level_up_choices_offered' }>;

/**
 * 결정론적 LCG seed (GameLifecycle 1.5 와 동일) 를 설정한다.
 * 각 테스트가 동일한 난수열을 받도록 보장.
 */
function installDeterministicRandom(): () => void {
  let state = 42;
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  });
  return () => spy.mockRestore();
}

/**
 * 레벨업이 유발될 때까지 일반 게임 tick 을 돌린다.
 * seed=42 기준 약 30s 시점에 level 2 도달 — 5분 예산은 충분히 넉넉.
 * gameOver 도달 시에도 종료(이 경우 테스트는 실패).
 */
function tickUntilLevelUp(gc: GameController, maxMs: number = 5 * 60 * 1000, stepMs: number = 200): GameEvent[] {
  const collected: GameEvent[] = [];
  for (let t = 0; t < maxMs; t += stepMs) {
    const ev = gc.tick(stepMs);
    collected.push(...ev.events);
    if (gc.isGameOver()) break;
    if (collected.some((e) => e.type === 'level_up')) break;
  }
  return collected;
}

describe('level_up_choices_offered 이벤트 시퀀스 (ADR-015)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1) level_up 발생 직후 동일 tick 에서 level_up_choices_offered 가 뒤이어 emit 된다', () => {
    const restore = installDeterministicRandom();
    try {
      const gc = new GameController({ heroType: 'knight' });
      const events = tickUntilLevelUp(gc);

      const levelUpIdx = events.findIndex((e) => e.type === 'level_up');
      expect(levelUpIdx).toBeGreaterThanOrEqual(0);

      // 바로 다음(또는 매우 근접한) 이벤트가 level_up_choices_offered 여야 한다.
      const offeredIdx = events.findIndex(
        (e, i) => i > levelUpIdx && e.type === 'level_up_choices_offered',
      );
      expect(offeredIdx).toBe(levelUpIdx + 1);

      const levelUp = events[levelUpIdx] as LevelUpEvent;
      const offered = events[offeredIdx] as ChoicesOfferedEvent;
      expect(offered.newLevel).toBe(levelUp.newLevel);
      expect(offered.isMilestone).toBe(levelUp.isMilestone);
    } finally {
      restore();
    }
  }, 30000);

  it('2) level_up_choices_offered payload 는 StatUpgrade 3개를 포함한다 (중복 id 없음)', () => {
    const restore = installDeterministicRandom();
    try {
      const gc = new GameController({ heroType: 'knight' });
      const events = tickUntilLevelUp(gc);

      const offered = events.find(
        (e): e is ChoicesOfferedEvent => e.type === 'level_up_choices_offered',
      );
      expect(offered).toBeDefined();
      if (!offered) return;

      expect(offered.choices).toHaveLength(3);
      const ids = offered.choices.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const c of offered.choices) {
        expect(typeof c.id).toBe('string');
        expect(typeof c.stat).toBe('string');
        expect(typeof c.value).toBe('number');
        expect(typeof c.isPercent).toBe('boolean');
      }

      // XP 상수는 정상 로드된 상태여야 한다 (smoke).
      expect(XP.base).toBeGreaterThan(0);
    } finally {
      restore();
    }
  }, 30000);
});
