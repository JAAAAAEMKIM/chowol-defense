# Task-003 — LANES 전수 제거 + EffectSystem LANES.middle 런타임 지뢰 제거 + LocationService 정리

- **상태**: ✅ 완료 (2026-04-23)
- **작성·실행**: 2026-04-23 단일 세션 (task-003 ralph-loop, deep-executor)
- **선행**: task-001 (R1~R8), task-002 (Phase 1: LANES.y 1차 치환 + UIScene 등록)
- **후속**: task-004 (DataManager α + STAT_UPGRADES domain 단일화), task-005 (entities 일괄 삭제)
- **계획 문서**: `.omc/plans/task-003-plan-v2.md` §task-003

---

## 1. 배경

task-001(R1~R8) 및 task-002 Phase 1 이후 전수 리뷰에서 다음 3가지 확인:

1. **LANES 참조 11건 잔존** — task-002 의 1차 치환 이후에도 presentation/scenes/services 층에 11건 남아있었음.
2. **`LANES.middle` 런타임 지뢰** — `src/systems/EffectSystem.ts:806, 1565` 에 **함수 내부 로컬 `const LANES = { top, middle, bottom }` 섀도잉** 으로 전역 `LANES` 와 다른 키셋(`middle`) 사용. 전역 `LANES` 는 `top/mid/bottom` 이므로 만일 로컬 섀도잉이 실수로 제거되면 `LANES.middle.y` 가 `undefined.y` 로 런타임 크래시.
3. **TypeScript 가 2 번을 잡지 못한 원인** — 로컬 `const LANES` 선언이 전역 `LANES` 를 섀도잉하면서 동시에 자체 `middle` 키를 포함하므로 타입 체크가 로컬 기준으로 통과. 전역 심볼만 검사하는 grep 로는 파악 가능, tsc 의 shadowing 경고(`noShadowRestrictedNames` 류)는 lint 설정이 아니므로 발견 불가.

그 외 `src/services/LocationService.ts` 는 프로덕션 `new LocationService` 호출 0건 · 완전 dead 상태였으며, `src/services/interfaces.ts:231` 의 `ILocationService` 인터페이스도 같은 운명.

## 2. 목표

1. LANES 참조 **완전 제거** (선언·import·사용 모두)
2. EffectSystem 런타임 지뢰 해소 (`LANES.middle` → `LANE_Y.mid`)
3. TS 가 지뢰를 잡지 못한 원인 명확화 + 재발 방지용 문서화
4. `LocationService` / `ILocationService` 정리
5. presentation/scenes 의 레인 Y 조회 경로를 **domain SSoT** 로 일원화
   - 런타임(GameController 주입): `laneManager.laneY(lane)`
   - 정적 상수 직접 사용: `LANE_Y[lane]` (from `domain/constants/BalanceConstants`)

## 3. 스코프 및 결과

| # | 파일 | 변경 |
|---|------|------|
| 1 | `src/systems/EffectSystem.ts:4 / 806 / 1565` | **🔥버그 수정** — 상단에 `import { LANE_Y } from '../domain/constants/BalanceConstants'` 추가. 두 메서드 내부의 로컬 `const LANES = { top, middle, bottom }` 섀도잉 전부 제거. `laneYs = [LANES.top.y, LANES.middle.y, LANES.bottom.y]` → `laneYs = [LANE_Y.top, LANE_Y.mid, LANE_Y.bottom]` 치환. |
| 2 | `src/presentation/PracticeWorld.ts:6 / 159-161` | import 에서 `LANES` 제거. `createLaneVisuals()` 가 `this.gameController.getLaneManager().laneY(...)` 로 레인 Y 조회. |
| 3 | `src/presentation/renderers/HeroRenderer.ts:5 / 128` | `LANES` import 제거. `LANE_Y, LAYOUT` 을 BalanceConstants 에서 직접 import. `createHeroSprite` 의 `LANES.mid.y` → `LANE_Y.mid` 치환. |
| 4 | `src/scenes/UIScene.ts:4 / 1670` | import 에서 `LANES` 제거. `LANE_Y` 를 BalanceConstants 에서 import. `LANES[lane].y` → `LANE_Y[lane]` 치환. (world API 경유 치환은 task-006 6b 에서 예정.) |
| 5 | `src/entities/skills/KnightSkills.ts:5 / 64` | import 에서 `LANES` 제거 + `LANE_Y` BalanceConstants import 추가. `LANES[context.currentLane].y` → `LANE_Y[context.currentLane]` 치환. (파일 자체 삭제는 task-005 예정. 본 task 에서는 Constants.ts 의 LANES 제거와 동시에 깨진 import 를 복구하기 위한 **최소 개입 1줄 수정만**.) |
| 6 | `src/services/interfaces.ts:231-240` | `ILocationService` 인터페이스 선언 제거 + 제거 이력 주석. |
| 7 | `src/services/LocationService.ts` | 파일 전체를 **빈 스텁으로 교체** (`export {};` + 제거 이력 주석). 실제 파일 삭제는 폐하 `rm` 요청 리스트 (artifacts/commit-draft.md) 참조. |
| 8 | `src/config/Constants.ts:162-172` | `LANES` 상수 선언 완전 제거. "LANES 는 domain BalanceConstants.LANE_Y 로 일원화됨 (2026-04-23 task-003)" 주석 1줄. `LANE_ORDER/LANE_HEIGHT/LANE_DIVIDER_Y` 는 유지. |
| 9 | `src/scenes/UIScene.ts` StatUpgrade import | 우회 수정 — LANE_Y import 추가로 인해 선행 task-004 작업 (polymorphic StatUpgrade 타입 이중화) 의 잠재 에러가 표면화. 최소 개입으로 `import type { StatUpgrade } from '../types/GameTypes'` → `from '../domain/interfaces/types'` 1줄 swap. 실제 StatUpgrade 전면 domain 화는 task-004/006 범위. |

## 4. 성공 기준 (모두 달성)

| 기준 | 측정 | 결과 |
|------|------|------|
| `rg "\bLANES\." src/` | 0 | **0** ✅ |
| `rg "LANES\[" src/` | 0 | **0** ✅ (KnightSkills.ts 1건도 최소 개입으로 동시 해소) |
| `rg "LANES\.middle" src/` | 0 | **0** ✅ |
| `rg "from.*services/LocationService" src/` | 0 | **0** ✅ |
| `rg "ILocationService" src/` | 0 (코드) | **0** (주석 1건만 `services/interfaces.ts:228`) ✅ |
| `grep LANES src/systems/EffectSystem.ts` | 0 | **0** ✅ |
| `tsc --noEmit` | 0 errors | **0 errors** ✅ |
| 전체 vitest | 988 + 녹색 | **988 passed / 1 skipped / 57 test files** ✅ |
| `vite build` | success | **built in 7.92s** ✅ |
| `rg "\bLANES\b" src/` (word boundary) | 코드 참조 0 | **0** (잔존 2건은 `domain/interfaces/types.ts` 의 `Lane[]` 배열 = 다른 심볼 · `Constants.ts` 주석 1건) ✅ |

## 5. 런타임 지뢰 원인 분석 및 재발 방지

### 5.1 원인
`src/systems/EffectSystem.ts:806, 1565` 의 두 메서드 (`showKnightQEffect` / `showArcherEEffect`) 는 다음과 같이 **로컬 상수로 전역 `LANES` 를 섀도잉** 하고 있었음:

```ts
const LANES = { top: { y: 200 }, middle: { y: 400 }, bottom: { y: 600 } };
const laneYs = [LANES.top.y, LANES.middle.y, LANES.bottom.y];
```

- 이 파일은 전역 `LANES` import 가 없음.
- 로컬 `LANES` 는 자체적으로 `middle` 키를 정의하고 자체 사용 → TypeScript 타입 체크 통과.
- 하드코딩된 Y 값 `200/400/600` 은 BalanceConstants `LANE_Y = {top: 287, mid: 428, bottom: 569}` 와 **43~69px 오차**. 즉 기존 런타임에서도 이 두 스킬의 이펙트 Y 좌표는 게이트/스프라이트 실제 레인보다 위쪽으로 표시됨 — **시각 회귀** 수정이 내포됨.
- 만약 누군가 "LANES.middle 을 수정하자" 며 로컬 섀도잉을 지우고 전역 LANES 로 대체 시도했다면 `LANES.middle.y === undefined.y` 로 즉시 런타임 크래시. **지뢰**.

### 5.2 재발 방지
- 로컬 섀도잉을 완전히 제거하고 domain SSoT `LANE_Y` import 로 통일 → 동일 이름 로컬 상수 자체 사라짐.
- 향후 tsconfig 에 `@typescript-eslint/no-shadow` 또는 lint 룰 도입 권장 (본 task 에서는 미적용 — tsconfig 범위 외).
- ADR-010 (Lane Coordinate System) 에 **"LANES (bracket/dot notation) 은 금지. 레인 Y 조회는 `LaneManager.laneY(lane)` 또는 `LANE_Y[lane]` 둘 중 하나만 사용"** 으로 명문화.

## 6. 시각 회귀 위험

- `showKnightQEffect` (Knight Q 대지 가르기 3레인 슬래시) — laneY 이동 폭: `200→287` (`+87`), `400→428` (`+28`), `600→569` (`-31`).
- `showArcherEEffect` (Archer E 관통 사격 3레인) — 동일 이동 폭.
- 그 외 `LANES.mid.y` 등을 `LANE_Y.mid` 로 1:1 치환한 경우는 값 변화 없음 (287/428/569 동일값 이관).

수동 시각 회귀 체크리스트는 `artifacts/visual-regression-points.md` 참조.

## 7. 산출 파일

### 수정
- `src/systems/EffectSystem.ts` (import 추가 + 로컬 LANES 섀도잉 2곳 제거)
- `src/presentation/PracticeWorld.ts` (import 제거 + laneManager 경유)
- `src/presentation/renderers/HeroRenderer.ts` (import 교체 + LANE_Y 사용)
- `src/scenes/UIScene.ts` (import 교체 + LANE_Y 사용 + StatUpgrade 우회)
- `src/entities/skills/KnightSkills.ts` (import 교체 + LANE_Y 사용 — **최소 개입**)
- `src/services/interfaces.ts` (ILocationService 제거)
- `src/services/LocationService.ts` (빈 스텁화)
- `src/config/Constants.ts` (LANES 선언 제거 + 주석)

### 신설 (tasks 지식베이스)
- `tasks/task-003/prd.md` (본 문서)
- `tasks/task-003/adr.md`
- `tasks/task-003/artifacts/visual-regression-points.md`
- `tasks/task-003/artifacts/commit-draft.md`

### 문서 갱신
- `tasks/README.md` (task-003 인덱스 추가)
- `docs/ADR.md` ADR-010 단락 보강 (LANES 상수 완전 제거 반영)

## 8. 폐하 rm 요청 리스트 (task 외부 처리)

아래 파일은 task-003 의 Edit 으로 **빈 스텁 처리** 완료. 실제 파일 삭제(`rm`)는 폐하께서 일괄 처리하시기 바랍니다:

- `src/services/LocationService.ts` — 빈 스텁 (`export {};`). 프로덕션 참조 0건.

## 9. 선행 task-004 작업과의 관계

본 task 착수 시점 워킹트리에는 폐하가 진행 중인 task-004 선행 작업의 변경이 함께 존재했음:
- `src/domain/services/StatUpgradeService.ts` (신규 파일)
- `src/entities/Gate.ts`, `src/entities/Hero.ts` (DataManager → BalanceConstants)
- `src/managers/GameStateManager.ts` (동일)
- `src/scenes/BootScene.ts`, `src/data/*` (DataManager 해체 일부)
- `src/types/Events.ts` (StatUpgrade → domain)

task-003 단독으로는 tsc green 이었으나 폐하 task-004 선행 변경과 결합 시 **UIScene.ts:657 → GameStateManager.ts:317** 경로에서 StatUpgrade 타입 불일치 1건 노출. 우회 수정(§3 #9) 으로 해소.

## 10. 후속 task

- **task-004** (DataManager α + STAT_UPGRADES domain 단일화) — 폐하가 현재 진행 중인 선행 작업 마무리 + UpgradeData 완전 제거.
- **task-005** (entities/behaviors/objects 일괄 삭제) — KnightSkills.ts:64 포함 entity 파일 전체 제거.
- **task-006** (GameStateManager 해체 + UI World API) — UIScene 의 StatUpgrade 전면 domain 이관, `world.laneY(lane)` 기반 레인 조회로 최종 이관.
