# Task-003 수동 시각 회귀 체크리스트

task-003 의 EffectSystem 치환은 **Knight Q / Archer E** 두 스킬의 3레인 이펙트 Y 좌표를 변경합니다 (하드코딩 `200/400/600` → `LANE_Y 287/428/569`). 그 외 1:1 값 치환(287/428/569 동일값) 경로는 시각 변화 없어야 합니다.

## 1. 값 변화가 있는 지점 (필수 확인)

### 1.1 Knight Q — 대지 가르기 (3레인 슬래시)
- **위치**: `src/systems/EffectSystem.ts:showKnightQEffect()`
- **기대**: Q 스킬 시전 시 3레인 각각에 가로 슬래시 + directional_impact 이펙트 발생. 각 레인 **정확히 한가운데** Y 위치에 표시돼야 함 (기존: 약간 어긋남).
- **구체 이동**:
  - top 라인 이펙트: y=200 → y=287 (**+87px 아래로**) — 이전엔 상단 UI 영역에 걸쳐 있었을 가능성
  - middle 라인 이펙트: y=400 → y=428 (+28px 아래로)
  - bottom 라인 이펙트: y=600 → y=569 (**-31px 위로**)
- **체크 방법**: Knight 영웅으로 게임 시작 → Q 키 시전 → 3레인 각각의 슬래시가 레인 한가운데 정확히 배치되는지 시각 확인.

### 1.2 Archer E — 관통 사격 (3레인 투사체)
- **위치**: `src/systems/EffectSystem.ts:showArcherEEffect()`
- **기대**: E 스킬 시전 시 3레인 각각에 발사 플래시 + 관통 화살 투사체 + 폭발 트레일 발생. 각 레인 **정확히 한가운데** Y 위치.
- **구체 이동**: Knight Q 와 동일 (y=200/400/600 → 287/428/569).
- **체크 방법**: Archer 영웅으로 게임 시작 → E 키 시전 → 3레인 각각의 muzzleFlash + projectile 이 레인 한가운데 정확히 배치되는지 확인.

## 2. 값 변화가 없는 지점 (회귀 없음 확인)

### 2.1 HeroRenderer — 영웅 초기 위치
- **위치**: `src/presentation/renderers/HeroRenderer.ts:createHeroSprite()`
- **치환**: `LANES.mid.y` (428) → `LANE_Y.mid` (428). 값 동일.
- **체크**: Knight / Archer 각각으로 게임 시작 → 영웅이 중간 레인(428px) 에 정확히 위치하는지. 변화 0 이 기대.

### 2.2 PracticeWorld — 바닥 그리드선
- **위치**: `src/presentation/PracticeWorld.ts:createLaneVisuals()`
- **치환**: `LANES.top.y` / `LANES.mid.y` → `lm.laneY('top')` / `lm.laneY('mid')`. LaneManager 내부에서 LANE_Y 반환 → 값 동일.
- **체크**: Practice 모드 진입 → top/mid 레인 경계선이 기존 위치에 그려지는지. 변화 0 이 기대.

### 2.3 PracticeWorld — 바위 오브젝트 위치
- **위치**: `src/presentation/PracticeWorld.ts:createDecorations()` (변경 없음 — 이미 task-002 에서 `lm.laneY(lane)` 사용 중)
- **체크**: Practice 모드 진입 → 3개 바위가 각 레인 + 50~60 offset 위치에 그려지는지.

### 2.4 UIScene — 레인 인디케이터 (왼쪽 HUD)
- **위치**: `src/scenes/UIScene.ts:updateLaneIndicators()`
- **치환**: `LANES[lane].y` → `LANE_Y[lane]`. 값 동일.
- **체크**: 게임 진입 → 왼쪽 HUD 에 3레인 인디케이터가 각 레인 Y 와 일치해서 표시되는지. 영웅 레인 변경 시 active 하이라이트가 올바른 레인에 오는지.

### 2.5 Knight Skill E — 검기
- **위치**: `src/entities/skills/KnightSkills.ts:KnightSkillE.execute()`
- **치환**: `LANES[context.currentLane].y` → `LANE_Y[context.currentLane]`. 값 동일.
- **참고**: entities/* 는 프로덕션 dead 라서 실제 호출 0건. 하지만 domain path 컴파일만 검증.

## 3. 기타 회귀 체크 (음영/기능)

### 3.1 EffectSystem 다른 이펙트 (변경 없음)
- Knight W/E/R, Archer Q/W/R — 본 task 에서 변경 없음. 회귀 없어야 함.

### 3.2 영웅 레인 이동 (Up/Down)
- HeroRenderer.animateHeroMove 는 `gc.getLaneManager().laneY(lane)` 사용 → task-001 이후 이미 domain 경로. 변경 없음.
- **체크**: 게임 중 Up/Down 키로 영웅 레인 이동 시 tween 정상 동작 + 목적지 Y 가 287/428/569 중 하나.

### 3.3 Gate / Wall
- Gate 위치는 별도 경로. 본 task 변경 영향 없음.
- **체크**: 게이트 위치 변화 없는지.

### 3.4 하단 UI 바 (BOTTOM_UI)
- `LAYOUT.BOTTOM_UI_START_Y` = 640 (720-80). 본 task 변경 영향 없음.
- **체크**: 스킬 아이콘 / HP 바 / 점수 표시 기존 위치 유지.

## 4. Playwright Smoke (폐하 실행)

폐하께서 Playwright smoke 를 돌리실 때 최소한 아래 3개 시나리오는 포함해야 합니다:

1. **Knight — Q 스킬 시전** (`scenes/GamePhaserScene` 또는 Practice): 3레인 슬래시 이펙트가 레인 한가운데 정렬.
2. **Archer — E 스킬 시전**: 3레인 관통 사격 이펙트가 레인 한가운데 정렬.
3. **Practice 모드 진입**: 바위/바닥선/영웅 위치 모두 정렬.

회귀 발견 시 `tasks/task-003/prd.md` 와 `artifacts/commit-draft.md` 에 이슈 기록.
