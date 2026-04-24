// task-005 / ADR-015: XPLevelService.generateStatUpgradeChoices 단위 테스트.
// StatUpgradeService.getRandomStatUpgrades 의 얇은 파사드이지만, 이 공개 API 가
// GameController level_up_choices_offered 이벤트 payload 의 근원 (SSoT) 이므로
// 독립적인 계약 테스트로 보호한다.

import { describe, it, expect } from 'vitest';
import { XPLevelService } from '../../services/XPLevelService';
import { STAT_UPGRADES } from '../../constants/BalanceConstants';

describe('XPLevelService.generateStatUpgradeChoices', () => {
  const svc = new XPLevelService();

  it('기본 count=3 일 때 3개의 StatUpgrade 를 반환한다', () => {
    const choices = svc.generateStatUpgradeChoices();
    expect(choices).toHaveLength(3);
    for (const c of choices) {
      expect(c).toHaveProperty('id');
      expect(c).toHaveProperty('name');
      expect(c).toHaveProperty('stat');
      expect(typeof c.value).toBe('number');
      expect(typeof c.isPercent).toBe('boolean');
    }
  });

  it('반환된 choices 는 중복 id 가 없다', () => {
    const choices = svc.generateStatUpgradeChoices(3);
    const ids = choices.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('count 가 STAT_UPGRADES 전체 길이보다 크면 전체 길이로 clamp 된다', () => {
    const choices = svc.generateStatUpgradeChoices(STAT_UPGRADES.length + 5);
    expect(choices.length).toBe(STAT_UPGRADES.length);
    const ids = choices.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('반환된 모든 choices 는 STAT_UPGRADES canonical 배열의 원소이다', () => {
    const canonicalIds = new Set(STAT_UPGRADES.map((u) => u.id));
    const choices = svc.generateStatUpgradeChoices(5);
    for (const c of choices) {
      expect(canonicalIds.has(c.id)).toBe(true);
    }
  });

  it('count=1 일 때 정확히 1개만 반환한다', () => {
    const choices = svc.generateStatUpgradeChoices(1);
    expect(choices).toHaveLength(1);
  });
});
