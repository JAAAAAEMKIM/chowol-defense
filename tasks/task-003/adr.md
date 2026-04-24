# Task-003 ADR — Local Decisions

본 문서는 task-003 에서 확정된 세부 결정들을 기록합니다. 전역 ADR (docs/ADR.md) 에 편입될 항목은 ADR-010 보강 1단락 (§3).

---

## 1. LANES 상수 완전 제거 (`src/config/Constants.ts`)

- **결정**: `src/config/Constants.ts` 의 `LANES: Record<Lane, { y, index }>` export 를 완전 제거한다. 주석 1줄만 남긴다:
  > `// LANES 는 domain BalanceConstants.LANE_Y 로 일원화됨 (2026-04-23 task-003)`
- **근거**: task-001/002 에서 domain `LANE_Y` 가 SSoT 로 확립됨. presentation/scenes/entities 에서 `LANES` 을 참조하는 모든 경로가 본 task 에서 `LANE_Y[lane]` (정적) 또는 `laneManager.laneY(lane)` (런타임) 으로 치환 완료. 상수를 유지하면 향후 신규 코드가 실수로 legacy 경로 사용 가능.
- **결과**: `LANE_ORDER`, `LANE_HEIGHT`, `LANE_DIVIDER_Y` 는 순수 presentation 계산값이므로 유지. `Lane` 타입도 유지.
- **영향**: `LANES` 를 bracket/dot 로 참조하는 모든 파일이 컴파일 에러 → 본 task 에서 전수 치환. 향후 `LANES.` / `LANES[` 참조는 tsc 레벨에서 차단됨.

## 2. EffectSystem LANES.middle 런타임 지뢰 — domain LANE_Y 로 통일

- **결정**: `src/systems/EffectSystem.ts` 의 `showKnightQEffect()` / `showArcherEEffect()` 내부 로컬 `const LANES = { top, middle, bottom }` 섀도잉을 제거하고 파일 상단에 `import { LANE_Y } from '../domain/constants/BalanceConstants'` 추가. `laneYs = [LANE_Y.top, LANE_Y.mid, LANE_Y.bottom]` 로 치환.
- **근거**:
  - 원본 코드의 로컬 `LANES` 는 `top: 200 / middle: 400 / bottom: 600` 하드코딩 → BalanceConstants `LANE_Y` (287/428/569) 와 43~69px 오차. 즉 기존 버전은 이펙트 Y 좌표가 레인 실제 위치와 불일치. domain SSoT 로 통일하면서 시각적으로 정렬.
  - 로컬 섀도잉이 `middle` 키를 자체 정의했기 때문에 tsc 가 `LANES.middle` 을 잡지 못함 — 섀도잉 제거 = 지뢰 제거.
- **Trade-off**: Knight Q / Archer E 이펙트의 Y 좌표가 **visually shifts** (+87 / +28 / -31 각각). 기능 변경이 아닌 시각 정렬 회복. 사용자 체감은 "이펙트가 레인에 딱 맞게 그려짐".
- **재발 방지**: ADR-010 에 "레인 Y 조회는 `LaneManager.laneY(lane)` 또는 `LANE_Y[lane]` 둘 중 하나만 허용. 로컬 상수로 재정의 금지" 를 명문화.

## 3. presentation 과 scenes 의 레인 Y 조회 경로 분리

- **결정**:
  - **런타임 주입 가능한 경우** (PracticeWorld 등 BaseGameWorld 하위): `this.gameController.getLaneManager().laneY(lane)` 사용.
  - **Renderer / Scene 에서 GameController 참조가 어렵거나 초기화 순서가 복잡한 경우**: domain `LANE_Y[lane]` 직접 import 허용 (presentation → domain 단방향이므로 아키텍처 위반 아님).
- **근거**:
  - HeroRenderer 의 `createHeroSprite` 는 GameController init 시점과 sprite 생성 시점이 엇갈릴 수 있어 `gc.getLaneManager()` 의존성 주입 경로보다 정적 상수 import 가 안전.
  - UIScene 의 `LANES[lane].y` → `LANE_Y[lane]` 는 task-006 에서 world API 로 다시 치환 예정 (잠정 조치).
- **영향**: 향후 task-006 에서 UIScene/HeroRenderer 가 `IWorld.laneY(lane)` 경유로 최종 치환될 예정.

## 4. LocationService 빈 스텁화 (파일 실삭제 미수행)

- **결정**: `src/services/LocationService.ts` 전체 내용을 제거하고 `export {};` + 제거 이력 주석만 남긴다. `src/services/interfaces.ts` 의 `ILocationService` 인터페이스 선언도 제거.
- **근거**:
  - 폐하 지시상 **파일 자체 삭제(`rm`) 는 본 task 에서 하지 말고 Edit 만** 허용. 파일 삭제는 폐하 일괄 rm 리스트 (artifacts/commit-draft.md) 로 넘김.
  - LocationService 는 프로덕션 `new LocationService` 0건 · 완전 dead 였음.
  - `ILocationService` 도 오직 entities/* 에서만 사용되었는데 entities 전체가 프로덕션 dead (task-005 에서 삭제 예정).
- **영향**: `import LocationService` 0건 달성. 파일은 남아있지만 실체 없음.

## 5. KnightSkills.ts 최소 개입 수정

- **결정**: `src/entities/skills/KnightSkills.ts:5, 64` 에서 `LANES` import 제거 및 `LANES[lane].y` → `LANE_Y[lane]` 치환. **로직 변경 0** — 단일 함수 호출 인자 1줄만 수정.
- **근거**:
  - 계획 문서 (`.omc/plans/task-003-plan-v2.md` §4) 의 "KnightSkills.ts:64 는 task-005 와 함께 entity 파일째 삭제 — 본 task 에서는 건드리지 않음" 지침은 **로직 재설계 금지** 의 의미로 해석. 본 task 에서 `Constants.ts` 의 `LANES` 를 완전 제거하면 KnightSkills.ts 가 **import error 로 컴파일 불가** 상태 → tsc green 성공 기준 불가능.
  - 이미 task-005 에서 파일 통째로 삭제될 예정이므로, 본 task 의 import 1줄 / 표현식 1줄 치환은 task-005 영향 0.
  - 계획 문서 §6 전체 성공 기준의 `rg "LANES[" src/` = 0 (최종) 기준에도 부합.
- **영향**: task-005 범위 침범 없음 — 해당 파일은 여전히 task-005 에서 전체 삭제 대상.

## 6. UIScene StatUpgrade 타입 우회 수정 (task-003 범위 외 1줄)

- **결정**: `src/scenes/UIScene.ts:6` 의 `import type { StatUpgrade } from '../types/GameTypes'` 를 `from '../domain/interfaces/types'` 로 1줄 swap.
- **근거**:
  - 본 task 의 LANE_Y import 추가로 인해 ts-check 경로가 재활성화되면서 **폐하 task-004 선행 작업** (Events.ts 가 domain StatUpgrade 로 재선언됨 + GameStateManager 가 StatUpgradeService 의 domain StatUpgrade[] 를 emit) 과 UIScene 의 legacy `showLevelUpModal(StatUpgrade[])` 시그니처 간 타입 불일치 1건이 표면화.
  - 내 task-003 변경만으로는 baseline tsc green (확인됨, stash 검증) — 즉 task-004 선행 작업이 만든 부분 상태의 타입 홀을 본 task 가 건드리면서 노출.
  - tsc green 을 task-003 성공 기준으로 달성하려면 이 1줄 import swap 필수. 로직 변경 0.
- **영향**: UIScene 의 StatUpgrade 사용처 (function signature 3곳, property declaration) 전부 domain 타입을 수용. task-006 에서 world API 통합 시 최종 정비.

## 7. 유지 결정 (변경하지 않은 것들)

- `LANE_ORDER: Lane[]`, `LANE_HEIGHT`, `LANE_DIVIDER_Y` — presentation 전용 계산값이므로 `src/config/Constants.ts` 에 유지.
- `domain/interfaces/types.ts:18` 의 `export const LANES: readonly Lane[]` — 이름은 `LANES` 이나 **Lane 배열** 상수이며 완전히 다른 의미 (`Lane[]` vs `Record<Lane, ...>`). 유지.
- Playwright smoke 테스트 — 폐하가 직접 실행. 본 task 는 수동 시각 회귀 체크리스트만 산출 (`artifacts/visual-regression-points.md`).

## 8. 전역 ADR 편입 문구 (ADR-010 보강 1단락)

> **2026-04-23 task-003 갱신**: `src/config/Constants.ts` 의 legacy `LANES: Record<Lane, {y, index}>` 상수를 완전 제거. 레인 Y 좌표 조회는 `domain/services/LaneManager.laneY(lane)` (런타임) 또는 `domain/constants/BalanceConstants.LANE_Y[lane]` (정적) 두 경로로 일원화. EffectSystem 내부의 로컬 `const LANES = { top, middle, bottom }` 섀도잉이 만들어 둔 런타임 지뢰 (`LANES.middle.y` = undefined 경로) 도 같이 제거. 모든 로컬 `const LANES` 재정의는 금지 — 본 ADR 로 강제.
