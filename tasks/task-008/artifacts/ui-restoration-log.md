# UI 복원 로그 (task-008 Superseded → task-009 UI 복원)

- **날짜**: 2026-04-24
- **목적**: task-005~008 에서 도입되었다가 과도한 레이어링으로 폐하 QA 에서 UX 회귀를 일으킨 UIScene 및 관련 지원층 (IWorld, snapshot 메서드, UI 전용 도메인 이벤트 4종) 을 전량 제거하고, 27a3e84^ 시절의 GamePhaserScene 단독 HUD/모달 (UI_Flat 에셋 적용) 을 GameWorld 로 재이식.
- **원칙**: 도메인 층 (LaneManager / 서브시스템 / Renderer / LANES 제거 / STAT_UPGRADES / BalanceConstants canonical) 은 **한 줄도 건드리지 않는다**. UI 복원은 `src/presentation/`, `src/scenes/`, `src/config/GameConfig.ts`, `src/types/Events.ts`, `src/domain/services/GameController.ts` 중 **UI 전용 이벤트 경로 4종 + XPLevelService.generateStatUpgradeChoices 1개** 에만 국한.

## 1. 삭제한 레거시 8종 (집계)

| # | 대상 | 파일 / 심볼 | 이전 LOC / 참조 수 | 이후 |
|---|------|-------------|-------------------|------|
| 1 | UIScene 자체 | `src/scenes/UIScene.ts` | 1,229 LOC · `ui_*` 키 내부 접근 수 22건 | 빈 스텁 (`export {};` 3 라인) |
| 2 | IWorld 인터페이스 | `src/presentation/interfaces/IWorld.ts` | 72 LOC · 26 메서드 계약 | 빈 스텁 |
| 3 | BaseGameWorld snapshot 메서드 4종 + getCurrentWave | `getHeroSnapshot / getGateSnapshot / getSessionSnapshot / getAugmentSnapshot / getCurrentWave` | 5 메서드 · 본체 약 90 LOC | 전량 제거. 서브클래스가 `this.gameController` 직접 조회. prod grep 잔존 0. |
| 4 | BaseGameWorld 이벤트 버스 | `worldListeners: Set<WorldEventListener>` + `on/off` | 3 필드/메서드 | 제거. subclass hook (`onGameEvent`) + renderer fan-out 2 경로만 남김. |
| 5 | GameController 도메인 이벤트 4종 | GameEvent union 중 `level_up_choices_offered` · `wave_changed` · `breakthrough_reached` · `initial_augment_required` | 4 variant · emit 지점 4곳 · 필드 `lastConceptualWave` / `breakthroughAnnounced` / `initialAugmentEmitted` 3종 | 전량 제거. prod grep 잔존 0 (빈 스텁 테스트 주석만). |
| 6 | XPLevelService.generateStatUpgradeChoices | `src/domain/services/XPLevelService.ts` | 파사드 메서드 1개 (8 LOC) + `getRandomStatUpgrades` import | 제거. `StatUpgradeService` 의 pure util (`getRandomStatUpgrades` / `fisherYatesShuffle`) 은 **유지** — GameWorld 가 local 로 호출 가능하나 현 복원 구현은 27a3e84^ 패턴대로 `STAT_UPGRADES` 에서 직접 shuffle. |
| 7 | `ui:modal_opened/closed` emit 11건 + 타입 | UIScene 7 · MenuScene 2 · GameOverScene 3 · `types/Events.ts:17-18` | emit 11건 + type 2 key | 전량 제거. `GameEvents` 는 `augment:selected` 1 key 만 유지. prod grep 잔존 0. |
| 8 | UI 전용 통합 테스트 4종 | `LevelUpEventFlow.test.ts` · `WaveChangedEvent.test.ts` · `Breakthrough.test.ts` · `XPLevelService.choices.test.ts` | 각각 104 / 78 / 64 / 51 LOC | 빈 스텁 (no-op describe 1건). `RegressionSnapshot.test.ts` 에서도 `levelUpChoicesOffered` 카운트 필드/assert 제거. |

## 2. 복원한 UI_Flat 렌더링 영역

**GameWorld (src/presentation/GameWorld.ts, ~970 LOC)** 가 단독 소유:

| 영역 | 메서드 | UI_Flat 에셋 |
|------|--------|--------------|
| 하단 바 + HP 바 | `createHUD` | `ui_bar_bg` + `ui_bar_fill_green` (crop 기반 비율) |
| XP 바 | `createHUD` | `ui_bar_bg` + `ui_bar_fill_blue` |
| 스킬 버튼 4개 | `createSkillButtons` | `ui_btn_2` (idle) + `ui_btn_4` (cooldown/disabled) + `icon_01/02/03` (skill icons) + Q/W/E/R 키 라벨 |
| R 스킬 락 표시 | `updateHUD` | `ui_btn_4` + "Lv.6" 텍스트 |
| 레인 ▲▼ | `createLaneControls` / `createLaneButton` | `ui_btn_arrow` (up: -90°, down: +90°) |
| Pause 버튼 | `createPauseButton` | `ui_btn_sm_1` + ⏸ 아이콘 |
| Stats 버튼 | `createStatsButton` | `ui_btn_sm_2` + 📊 아이콘 |
| 증강 슬롯 5개 | `createHUD` + `updateHUD` | `ui_slot_1a` (24×24, depth 100~101) |
| 레벨업 모달 | `showLevelUpModal` / `createStatChoiceCard` (인라인) | `ui_frame` (카드 bg, hover gold tint) + `ui_btn_2` (SELECT) |
| 증강 모달 | `showAugmentModal` | `ui_frame` + `ui_btn_2` (SELECT) |
| 일시정지 모달 | `showPauseModal` | `ui_btn_3` (RESUME) + `ui_btn_1` (MENU) + `ui_toggle_on/off` (mute) |
| 스탯 모달 | `showStatsModal` | 텍스트 기반 (현재 스탯 + 증강 목록) |
| 10분 돌파 연출 | `showBreakthroughAnnouncement` | 텍스트 tween (GAME_CONFIG.WIDTH/2, HEIGHT/2-80) |
| 게이트 HP 바 | `BaseGameWorld.updateWallVisual` (기존 유지) | `ui_bar_bg` + `ui_bar_fill_purple` |

**PracticeWorld (src/presentation/PracticeWorld.ts, 886 LOC)**: 변경 없음. 이미 UI_Flat (`ui_btn_2 / ui_btn_4 / ui_btn_1 / ui_btn_3 / ui_btn_plus / ui_btn_minus / ui_toggle_on / ui_toggle_off`) 사용 중. IWorld 의존 0 확인.

**UI_Flat 키 사용 빈도**: `src/presentation/ + src/scenes/` 내 `'ui_*'` 매칭 **96건** (폐하 요구 하한 30건의 320%).

## 3. ADR 갱신 결과

| ADR | 변경 | Line 참조 |
|-----|------|----------|
| ADR-004 Shell Architecture | "HUD/모달은 GameWorld 단독 소유 (27a3e84 원 의도)" 명시 + `BaseGameWorld` public 표면 축소 | `docs/ADR.md:59~76` |
| ADR-007 World Interface Contract | 전면 재작성 — `IWorld` 폐기, 축소된 public 표면 (`pause/resume/isPaused/isGameOver/moveHeroUp/Down`) 명시 | `docs/ADR.md:112~135` |
| ADR-012 Current Architecture Map | UIScene · IWorld 빈 스텁 반영, `GameWorld.ts` 책임에 "HUD/모달 단독 소유 (UI_Flat)" 명시 | `docs/ADR.md:212~266` |
| ADR-013 UIScene World Injection | **Superseded by task-009** 표기 | `docs/ADR.md:324` |
| ADR-015 Domain Event as SSoT for UI State | **Partially Superseded by task-009** 표기 (`level_up_choices_offered` 폐기, 나머지 결정은 유지) | `docs/ADR.md:407` |
| ADR-017 Wave + Breakthrough Domain Events | **Superseded by task-009** 표기 | `docs/ADR.md:558` |

## 4. 검증 결과

| 항목 | 결과 |
|------|------|
| `npx tsc --noEmit` | 0 errors |
| `npx vitest run` | **60 passed / 1 skipped / 61 files · 935 passed / 1 skipped / 936 total** (빈 스텁 테스트 4종은 no-op describe 로 pass) |
| `npx vite build` | success. `index 209.50 kB / gzip 54.90 kB` + `vendor-phaser 1,208.11 kB / gzip 332.22 kB`. 106 modules. |
| `rg "from.*UIScene\|launch\('UIScene'\)" src/` | **0** |
| `rg "getHeroSnapshot\|getGateSnapshot\|getSessionSnapshot\|getAugmentSnapshot\|getCurrentWave" src/` (prod 코드) | **0** (test 파일 주석 제외) |
| `rg "level_up_choices_offered\|wave_changed\|breakthrough_reached\|initial_augment_required" src/` (prod 코드) | **0** (빈 스텁 테스트 주석만 잔존) |
| `rg "ui:modal_opened\|ui:modal_closed" src/` (prod 코드) | **0** |
| `rg "'ui_[a-z_]+[0-9]*'" src/presentation/ src/scenes/` | **96건** (≥ 30 기준의 320%) |

## 5. 보존된 도메인 개선 (폐하 지시대로 불변)

- **LaneManager 분리** (task-001/R1): `src/domain/services/LaneManager.ts` — 변경 0.
- **서브시스템 분리** (R2): `EnemyLifecycleSystem` / `ProjectileSystem` / `HeroCombatSystem` / `AugmentApplierSystem` — 변경 0.
- **Renderer 분리** (R5): `EffectRenderer` / `EnemyRenderer` / `ProjectileRenderer` / `HeroRenderer` — 변경 0.
- **LANES 상수 제거** (task-003): `LANE_Y` 단일 SSoT 유지. `rg "LANES\." src/` = 0 여전.
- **STAT_UPGRADES GDD 값** (task-004): `src/domain/constants/BalanceConstants.ts` canonical 유지. `src/data/UpgradeData.ts` 빈 스텁 유지.
- **BalanceConstants canonical** (ADR-010~016): 유지.

## 6. 폐하 실행 rm 요청 블록 (최종 확정 시)

```bash
#!/usr/bin/env bash
set -eux

ROOT=/Users/nhn/Projects/chowol-defense

rm -f "$ROOT/src/scenes/UIScene.ts"
rm -f "$ROOT/src/presentation/interfaces/IWorld.ts"

# UI 전용 통합 테스트 4종 (빈 스텁 상태, 삭제 가능)
rm -f "$ROOT/src/domain/__tests__/integration/LevelUpEventFlow.test.ts"
rm -f "$ROOT/src/domain/__tests__/integration/WaveChangedEvent.test.ts"
rm -f "$ROOT/src/domain/__tests__/integration/Breakthrough.test.ts"
rm -f "$ROOT/src/domain/__tests__/services/XPLevelService.choices.test.ts"

# interfaces 디렉토리가 비어있으면 제거
rmdir "$ROOT/src/presentation/interfaces" 2>/dev/null || true

echo "rm 완료 — 폐하 다시 tsc / vitest / vite build 로 재검증."
```

위 블록은 **폐하 명시 허락 전까지 실행 금지**. 현 시점에서는 빈 스텁 유지로 충분.

## 7. 폐하 QA 대기 포인트

- 게임 실행 → 레벨 1 초기 증강 모달이 500ms 후 뜨는지
- 적 처치 → 레벨업 시 `LEVEL N!` flash + 스탯 선택 카드 3개 모달이 **한 번만** 뜨는지 (이중 모달 0)
- 레벨 5/10/15/20/25 milestone → 스탯 선택 후 이어서 증강 모달이 자동으로 뜨는지
- 하단 스킬 버튼 Q/W/E/R → 쿨다운 진입 시 `ui_btn_4` 로 텍스처 전환, 쿨다운 종료 시 `ui_btn_2` 복귀
- R 스킬 락 → 레벨 < 6 일 때 "Lv.6" 표시 + 레벨 6 도달 시 해제
- 우측 ▲▼ → 레인 이동 (키보드 ↑↓ 병행 동작)
- 우상단 ⏸ → PAUSE 모달 (RESUME 녹색 `ui_btn_3` / MENU 주황 `ui_btn_1`) + 음소거 토글 `ui_toggle_on/off`
- 우상단 📊 → Stats 모달 (현재 스탯 + 증강 목록)
- ESC → pause 토글 (모달 표시 없이 상태만 바꾸는 경로는 제거됨. ESC 는 모달 열기/닫기)
- 10분 돌파 → `BREAKTHROUGH!` 연출
- 게이트 HP 0 → `GameOverScene` 전이, HUD 잔상 없음
- 연습 모드 → PracticeWorld 단독 UI 유지 (변경 0)

**완료 선언 금지**. 폐하 스크린샷 검증 대기.
