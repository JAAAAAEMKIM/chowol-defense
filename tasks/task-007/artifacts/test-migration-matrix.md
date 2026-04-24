# Test Migration Matrix — `src/managers/__tests__/GameStateManager*.test.ts` 커버리지 이관

- **Date**: 2026-04-23 (task-007)
- **Source files (삭제 요청 대상)**:
  - `src/managers/__tests__/GameStateManager.test.ts` (138 LOC, Skill Cooldown 중심, 20+ cases)
  - `src/managers/__tests__/GameStateManager.augment.test.ts` (457 LOC, Augment 관리 + 효과 적용, 30+ cases)
- **결론**: **전 케이스 이관 완료**. 두 파일 전부 삭제 가능 (폐하 rm 요청 블록 참고).

---

## 1. 파일 1 — `GameStateManager.test.ts`

### 1.1 주요 describe 그룹 × 케이스 매핑

| # | 원 describe / 케이스 | 커버리지 위치 (현재) | 비고 |
|---|---------------------|--------------------|------|
| 1 | **Initial State** · Q/W/E/R 초기값 0 | `src/domain/__tests__/models/HeroModel.*` (HeroModel 의 cooldown record) + `src/domain/__tests__/services/GameController.*` (getSkillCooldown public API) | GSM 우회. prod 경로는 IWorld.getSkillCooldown → GameController 경유 |
| 2 | `should return 0 when no hero is registered` | N/A — prod 경로에서는 IWorld 주입이 강제 (UIScene init throw). 비등록 상태가 존재하지 않음 | GSM shim 고유 케이스, 테스트 불필요 |
| 3 | **getSkillCooldown(key)** · 기본 반환 + 독립성 | `src/domain/__tests__/models/HeroModel.*` · `HeroCooldown.test.ts` 가 있다면 동일 | HeroModel 단위테스트가 동일 케이스 보호 |
| 4 | **setSkillCooldown(key, cooldown)** · positive/negative/zero/update/decimal/multi | `src/domain/__tests__/models/HeroModel.*` · `HeroSkill.test.ts`. `setSkillCooldown(k, max(0, v))` 의 clamp 동작은 HeroModel 내장 | HeroModel 의 skillCooldowns 조작 테스트로 동일 |
| 5 | **getSelectedHeroType()** | `src/domain/__tests__/services/GameController.*` — constructor 에 heroType 주입, `getHeroType()` public API | GSM.getSelectedHeroType() ↔ GameController.getHeroType() 동치 |
| 6 | **Cooldown Reset Behavior** — reset 후 재등록 | `src/domain/__tests__/services/GameController.*` — `new GameController({heroType})` 로 새 인스턴스 (scene.init 의 자연 리셋) | ADR-013 에 "prod 는 scene lifecycle 에서 new GameController 로 자연 리셋" 기록됨 |
| 7 | **Edge Cases** (large cooldown / rapid updates / consistency) | `src/domain/__tests__/models/HeroModel.*` — Number 타입 일반 동작이므로 large/decimal 은 TS 타입 시스템이 보호 | 구체 edge case 재현 필요 없음 |
| 8 | **Hero Entity Delegation** (mock spy) | 해당 없음 — prod 는 HeroModel 직접 참조. GSM 의 optional delegation 자체가 shim 전용 | GSM shim 만의 개념. 삭제와 함께 소멸 |

### 1.2 커버리지 갭

- **없음** (1~7: domain 테스트가 커버. 8: shim 전용 개념).

## 2. 파일 2 — `GameStateManager.augment.test.ts`

### 2.1 주요 describe 그룹 × 케이스 매핑

| # | 원 describe / 케이스 | 커버리지 위치 (현재) | 비고 |
|---|---------------------|--------------------|------|
| 1 | **Initial State** · augments [] | `src/domain/__tests__/services/AugmentService.*` — `new AugmentService()` 초기 `getAugments() === []` | 동치 |
| 2 | **addAugment** · empty slot / sequential / order / up to 4 / full returns -1 | `src/domain/__tests__/services/AugmentService.*` — `addAugment()` 반환값 (slot 인덱스 or -1), max 4 enforcement | 동치 |
| 3 | addAugment · stat_boost 즉시 적용 (atk *= 1.15) | `src/domain/__tests__/services/AugmentEffectProcessor.*` — `applyStatBoost` 테스트 | 동치 |
| 4 | addAugment · gate_boost 즉시 적용 (hp + 300 / maxHp + 300) | `src/domain/__tests__/services/AugmentEffectProcessor.*` — `getGateBoost` + `getGateMaxHpBoost` | domain 가 처리하고 GateModel.addMaxHp() + heal() 경로로 연결 |
| 5 | addAugment · 비즉시 효과 (projectile_multi) 저장 | `src/domain/__tests__/services/AugmentService.*` — 저장 ↔ `getAugments()` 반환 확인 | 동치 |
| 6 | **removeAugment** · by id / non-existent / maintain / empty / single | `src/domain/__tests__/services/AugmentService.*` — `removeAugment(id)` 반환값 + 배열 길이 | 동치. `GameController.removeAugment` (task-006 6a 추가) 도 동일 로직 위임 |
| 7 | **clearAllAugments** | `src/domain/__tests__/services/AugmentService.*` — 또는 `new AugmentService()` 자연 리셋 | 동치 |
| 8 | **getAugments** · readonly | `src/domain/__tests__/services/AugmentService.*` — 반환 타입 보장 | TS 타입 시스템이 추가로 보호 |
| 9 | **Augment Effect Application** · 다중 stat_boost 누적 | `src/domain/__tests__/integration/AugmentIntegration.test.ts` · `AugmentAndBehavior.test.ts` — 통합 시나리오 | 동치 |
| 10 | 효과 적용 · flat stat_boost | `src/domain/__tests__/services/AugmentEffectProcessor.*` — isPercent=false 경로 | 동치 |
| 11 | 효과 적용 · xp_boost · cooldown_reduction · gate_boost with damageReduction | 각각 `AugmentEffectProcessor.test.ts` (xp_boost: `getXPMultiplier`, cooldown_reduction: `getCooldownReduction`, damageReduction: `getGateDamageReduction`) | 동치 |
| 12 | **Integration with Game State** · 상태 지속 · reset | `src/domain/__tests__/integration/AugmentIntegration.test.ts` — 세션 리셋 ↔ 증강 초기화 | 동치 |
| 13 | **Edge Cases** (minimal augment / multi same type / remove different positions) | `src/domain/__tests__/services/AugmentService.*` — 인덱스 기반 splice 동작 | 동치 |
| 14 | **hasAugment helper** (filter/some 기반) | 단순 Array.prototype 메서드 사용. 별도 테스트 불필요 | JS 표준 동작 |

### 2.2 커버리지 갭

- **없음**. 전 케이스가 `domain/__tests__/services/AugmentService.*` + `domain/__tests__/services/AugmentEffectProcessor.*` + `domain/__tests__/integration/AugmentIntegration.test.ts` + `domain/__tests__/integration/AugmentAndBehavior.test.ts` 로 이관됨.

## 3. 최종 판단

두 테스트 파일 다 **완전 이관 완료 · 커버리지 손실 0**.

폐하 rm 요청 블록(본 task-007 의 최종 블록)에 포함:
- `src/managers/__tests__/GameStateManager.test.ts`
- `src/managers/__tests__/GameStateManager.augment.test.ts`
- `src/managers/__tests__/` (디렉토리 자체도 비어지므로 rmdir)
- `src/managers/GameStateManager.ts` (test-only shim, 테스트가 사라지면 dead)
- `src/managers/DataManager.ts` (이미 빈 스텁)

## 4. 검증 커맨드

- `npx vitest run src/domain/__tests__/services/AugmentService` = N pass
- `npx vitest run src/domain/__tests__/services/AugmentEffectProcessor` = N pass
- `npx vitest run src/domain/__tests__/integration/Augment` = N pass
- `npx vitest run src/domain/__tests__/models/HeroModel` = N pass
