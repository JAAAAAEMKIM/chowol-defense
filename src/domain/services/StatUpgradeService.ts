// StatUpgradeService — 레벨업 보상용 stat upgrade 추첨 (순수 로직, no Phaser)
//
// GDD §10 line 1158 canonical 데이터(STAT_UPGRADES)는 `domain/constants/BalanceConstants.ts`에 있다.
// 본 서비스는 그 배열에서 N개를 무작위로 뽑아 주는 얇은 헬퍼다.
//
// 기존 `src/data/UpgradeData.ts`의 `getRandomStatUpgrades`를 완전 대체한다 (task-004).

import type { StatUpgrade } from '../interfaces/types';
import { STAT_UPGRADES } from '../constants/BalanceConstants';

/**
 * STAT_UPGRADES 전체 배열을 반환한다 (읽기 전용 뷰).
 */
export function getAllStatUpgrades(): readonly StatUpgrade[] {
  return STAT_UPGRADES;
}

/**
 * 레벨업 시 유저에게 제시할 업그레이드 N개를 무작위로 뽑는다.
 * - count가 전체 개수보다 크면 배열 전체 길이로 clamp.
 * - 동일 업그레이드는 중복 선택되지 않는다 (shuffle 후 slice).
 */
export function getRandomStatUpgrades(count: number = 3): StatUpgrade[] {
  const shuffled = [...STAT_UPGRADES].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
