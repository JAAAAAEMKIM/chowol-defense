# `src/types/GameTypes.ts` 이관 결정 — 선택 (c) 유지

- **Date**: 2026-04-23 (task-007)
- **Scope**: `src/types/GameTypes.ts` — 23개 파일이 import 하는 공용 타입 모듈의 최종 거취.
- **Decision**: **(c) 중복만 해소, 파일은 유지**. 전면 domain 이관은 후속 별도 task 로 분리.

---

## 1. 현황

| 카테고리 | 심볼 | 현 정의 위치 | domain 중복 | 해결 |
|----------|------|-----------|-----------|------|
| Lane | `Lane` | `src/types/GameTypes.ts` + `src/domain/interfaces/types.ts` | **YES** | (c) 방안에서는 `GameTypes.ts` 의 Lane 을 re-export 로 domain 참조 |
| HeroType | `HeroType` | `src/types/GameTypes.ts` + `src/domain/interfaces/types.ts` | **YES** | 동일 |
| EnemyType | `EnemyType` | `src/types/GameTypes.ts` + `src/domain/interfaces/types.ts` | **YES** | 동일 |
| StatUpgrade | `StatUpgrade` | `src/types/GameTypes.ts` (narrowed) + `src/domain/interfaces/types.ts` (canonical) | **YES — 불일치** | task-004 에서 `Events.ts` 만 domain 으로 switch. `GameTypes.ts` legacy 정의는 GSM 테스트만 import. task-007 최종 rm 시 자동 소멸. |
| Augment / AugmentTier / AugmentEffect | 위 참조 | `src/types/GameTypes.ts` | N/A (domain 내 AugmentData.ts 에 별도 정의가 있지만 타입은 공유) | 현상 유지 (이관 시 50+ 파일 수정 필요) |
| HeroStats / GateStats / SessionStats | interface | `src/types/GameTypes.ts` | domain 내부 사용 없음 (UI/shim 전용) | 유지 |
| DifficultyState | interface | `src/types/GameTypes.ts` | domain N/A | 유지 |
| GameState | interface | `src/types/GameTypes.ts` | domain N/A (shim 내부) | 유지 |

## 2. 대안 분석

| 안 | 기대 효과 | 비용 | 판정 |
|----|---------|-----|------|
| (a) 전부 domain 으로 이관 + 파일 삭제 | 단일 진실 공급원 확립 | **50+ 파일 import 경로 수정**. legacy `StatUpgrade` 협소 타입이 여전히 `GameStateManager.augment.test.ts` 의 mock Augment 에 의존 중 — 테스트 수정 없이는 불가 | 🟥 범위 과다. 별도 task 로 분리 |
| (b) 현 상태 + 주석 | 간편 | 중복 정의 잔존 | 🟡 지뢰 누적 |
| **(c) 중복만 해소 + 파일 유지** | task-004 에서 이미 진행. 핵심 중복(`StatUpgrade`) 은 GSM 테스트와 함께 제거될 때 자동 소멸 | 최소 개입. 추후 task-008 에서 전면 이관 가능 | 🟢 **채택** |
| (d) `src/presentation/types.ts` 로 이동 | presentation 경계 명확화 | 50+ 파일 수정 + domain 과의 관계 재정의 | 🟥 (a) 수준 비용 |

## 3. 후속 — (권장 후속 task 로 분리)

1. **task-008 후보**: `src/types/GameTypes.ts` 전면 이관 — GSM 테스트가 사라진 상태(task-007 rm 직후) 가 prerequisites.
2. 순서:
   - (i) `HeroStats / GateStats / SessionStats / GameState / DifficultyState` 를 `src/domain/interfaces/ui-state.ts` (또는 presentation 쪽) 으로 이동.
   - (ii) `Lane / HeroType / EnemyType` re-export 제거 → import 경로를 `domain/interfaces/types` 로 통일.
   - (iii) `Augment / AugmentTier / AugmentEffect` 를 `domain/interfaces/types` 로 이동 (현재 AugmentData.ts 의 값 정의와 분리).
   - (iv) `src/types/GameTypes.ts` 삭제.

## 4. task-007 에서 본 결정의 영향

- 변경 없음 (status quo 유지).
- GSM 테스트 2개가 rm 되면서 legacy `StatUpgrade` narrow 정의에 의존하던 유일한 import 처가 사라짐 → 다음 task 에서 이 심볼만은 안전하게 domain 으로 단일화 가능.

## 5. 참고

- task-003 `prd.md §3 #9`: UIScene.ts 의 `StatUpgrade` import 는 이미 domain 경로로 swap 됨 (최소 개입 1줄).
- task-004 `artifacts/polished-hero-stats-migration.md`: `Events.ts` 경로 치환 이력.
- task-005 `prd.md §의도적 제외`: GameTypes 이관은 task-007 스코프로 연기.
