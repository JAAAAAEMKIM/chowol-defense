// StatUpgradeService — 레벨업 보상용 stat upgrade 추첨 (순수 로직, no Phaser)
//
// GDD §10 line 1158 canonical 데이터(STAT_UPGRADES)는 `domain/constants/BalanceConstants.ts`에 있다.
// 본 서비스는 그 배열에서 N개를 무작위로 뽑아 주는 얇은 헬퍼다.
//
// 기존 `src/data/UpgradeData.ts`의 `getRandomStatUpgrades`를 완전 대체한다 (task-004).
// task-008 P5-b: `[...arr].sort(() => Math.random() - 0.5)` 는 편향된 셔플(V8 TimSort 비대칭) 로
//   알려진 안티패턴이라 Fisher-Yates 로 교체. 테스트 결정론(LCG seed 등) 은 `Math.random` mock 으로 그대로 유지됨.

import type { StatUpgrade } from '../interfaces/types';
import { STAT_UPGRADES } from '../constants/BalanceConstants';

/**
 * STAT_UPGRADES 전체 배열을 반환한다 (읽기 전용 뷰).
 */
export function getAllStatUpgrades(): readonly StatUpgrade[] {
  return STAT_UPGRADES;
}

/**
 * Fisher-Yates (Knuth) shuffle — in-place, O(n), uniform distribution.
 * 주어진 rng 는 [0, 1) 범위의 균등 분포를 반환해야 한다. 기본값은 `Math.random`.
 */
export function fisherYatesShuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    if (j !== i) {
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }
  return arr;
}

/**
 * 레벨업 시 유저에게 제시할 업그레이드 N개를 무작위로 뽑는다.
 * - count가 전체 개수보다 크면 배열 전체 길이로 clamp.
 * - 동일 업그레이드는 중복 선택되지 않는다 (Fisher-Yates shuffle 후 slice).
 */
export function getRandomStatUpgrades(count: number = 3, rng: () => number = Math.random): StatUpgrade[] {
  const copy = [...STAT_UPGRADES];
  fisherYatesShuffle(copy, rng);
  return copy.slice(0, Math.min(count, copy.length));
}
