# C1~C4 Pre-Commit Hotfix — UIScene 단독 소유 확립

- **시각**: 2026-04-23
- **맥락**: task-003~007 통합 커밋 직전, code-reviewer 가 REVISE_BEFORE_COMMIT 판정을 낸 CRITICAL 4건 처리.
- **본질 목표**: "UIScene 은 HUD/모달의 단일 소유자" (ADR-013) 원칙을 실제로 완성 + Wave/Breakthrough dead 경로 정리 + pause 경로 일원화.
- **파일**: `src/presentation/GameWorld.ts`, `src/scenes/UIScene.ts`.

---

## C1 — UIScene ↔ GameWorld HUD/모달/버튼 이중 구현 제거

### Before
`GameWorld.ts` (1033 LOC) 가 UIScene 과 **완전히 중복되는** HUD + 모달 + 버튼을 모두 자체 렌더링.

- `createHUD()` (218-323) — 하단바, HP/XP 바, 우측 Level/Score/Kills, 5개 augment slot 그래픽.
- `createSkillButtons()` (325-420) — UIScene 과 동일 좌표/키/interactive. 두 번 pointerdown 소비.
- `createLaneControls()` / `createLaneButton()` (422-474) — UIScene 과 동일 좌표 `x = WIDTH - 80`.
- `createPauseButton()` (998-1004), `createStatsButton()` (1006-1011) — UIScene 과 5~40px 오차로 겹침.
- `showStatsModal()` (1013-1052) + `showPauseModal()` (1054-1116) + `resumeGame()` (1118-1123).
- `onLevelUp()` (642-675) + `showLevelUpModal()` (677-701) + `onStatUpgradeSelected()` + `createCardModal()` (791-979) — **UIScene 의 `level_up_choices_offered` 핸들러와 동시에 모달 2개**.
- `showAugmentModal()` (725-746) + `onAugmentSelected()` + `selectRandomAugments()` (748-773) + `closeAugmentModal()`.
- `showBreakthroughAnnouncement()` (1129-1156).
- 필드: `hudTexts`, `heroHpBarGraphics`, `xpBarGraphics`, `skillButtons`, `bottomBar`, `augmentSlotGraphics`, `pauseModalElements`, `rSkillLockText`, `breakthroughShown`.
- `updateHUD()` (476-636) 는 위 필드들을 매 tick polling + HP/XP/augment slot/breakthrough UX 전부 주도.

### After
`GameWorld.ts` (222 LOC) 를 **game mode 고유 경로만 남긴 얇은 셸**로 축소.

남은 책임:
- `init()` — gameController 생성 + scene restart reset.
- `create()` — BaseGameWorld.create() 호출 → ESC/pointer input → visibilityHandler → audio → `scene.launch('UIScene')` → **`this.pause()`** → delayedCall(0) 로 `eventManager.emit('game:initial_augment', {level:1})`.
- `setupInput()` — ESC 토글 + 화면 터치로 레인 이동. pause/gameOver guard 추가.
- `moveToLane()` — 게임 모드 고유 3-lane 터치 매핑 (UIScene 은 `moveHeroUp/Down` 만 호출).
- `tryUseSkill()` — R 스킬 Lv.6 gate.
- `onGameEvent()` — `level_up` 이면 `showLevelUpAnnouncement()` (연출 텍스트 **only**, 모달 X), `game_over` 이면 GameOverScene 전이.
- `createHUD()` — **no-op**. BaseGameWorld 의 abstract 계약만 충족.
- `updateHUD()` — phase/cycle **console 로그만** 유지.
- `showLevelUpAnnouncement()` — "LEVEL N!" 텍스트 연출. 스탯 업그레이드 모달은 UIScene 담당.

제거된 메서드:
```
createHUD (implementation)         createCardModal        showAugmentModal
createSkillButtons                 closeModal             selectRandomAugments
createLaneControls                 closeLevelUpModal      closeAugmentModal
createLaneButton                   onStatUpgradeSelected  onAugmentSelected
createPauseButton                  showLevelUpModal       showBreakthroughAnnouncement
createStatsButton                  onLevelUp              showPauseModal
showStatsModal                     resumeGame             updateLaneIndicators
moveHeroUpWithAnimation            moveHeroDownWithAnimation
```
제거된 필드: `hudTexts`, `heroHpBarGraphics`, `xpBarGraphics`, `skillButtons`, `bottomBar`, `augmentSlotGraphics`, `pauseModalElements`, `rSkillLockText`, `breakthroughShown`.

**LOC**: GameWorld.ts 1033 → 222 (**-811**, -78.6%).

### UIScene 단독 확인 (grep)
```
$ rg -n "private createHUD|private createSkillButtons|private createLaneControls|\
private createPauseButton|private createStatsButton|private showLevelUpModal|\
private showAugmentModal|private showPauseModal|private showStatsModal|\
private createCardModal" src/presentation/GameWorld.ts
(0 matches)
```

### 외부 호출자 영향
- `PracticeWorld.ts` — 영향 없음. Practice 는 BaseGameWorld 직접 상속이며 자체 HUD/augment 패널/stat 조절기 유지. UIScene 을 launch 하지 **않음** (기존 주석 참조).
- `UIScene.ts` — 제거된 GameWorld 메서드에 **접근하지 않음**. IWorld 계약으로만 연결.

---

## C2 — UIScene 의 dead event 구독 정리 + Wave 제거

### Before
`UIScene.ts` 가 3종 이벤트 구독:
```ts
eventManager.on('game:initial_augment', ...)       // emit 0건
eventManager.on('difficulty:breakthrough', ...)    // emit 0건
eventManager.on('wave:started', ...)               // emit 0건
eventManager.on('hero:skill_key_pressed', ...)     // emit 0건
```

- `waveText` 영구 "Wave 1" 고정 표시 → 유저에게 "이게 어디 동작 중인 HUD 인가?" 회귀.
- `showBreakthroughMessage` / `showWaveAnnouncement` dead 연출.

### After
- `game:initial_augment` — **GameWorld.create() 끝에서 emit 하도록 복원**. UIScene 이 `showAugmentModal(1)` 로 응답. 실제 활성 경로가 되었음.
- `wave:started`, `difficulty:breakthrough`, `hero:skill_key_pressed` — 3종 구독 + `showWaveAnnouncement` + `showBreakthroughMessage` **전면 삭제**.
- `waveText` 필드 및 생성 코드 제거. `createTopHUD()` 는 `timeText` 만 남김.
- `cleanupEventListeners()` 의 `removeAllListeners` 리스트도 `game:initial_augment` 하나로 축소 (나머지는 dead 였으므로 불필요한 방어적 제거).

### 이관된 이슈 (task-008 PRD 대상)
- **Wave 개념 domain SSoT 신설** (architect review §12 Issue #4): `GameController` 에 `wave_changed` 이벤트 신설 + `IWorld.getCurrentWave()` getter → UIScene 에 Wave HUD 재도입.
- **Difficulty Breakthrough UX 복원**: 10분 돌파 시 domain 에서 이벤트 발행 + UIScene 연출.

### grep 확인
```
$ rg -n "eventManager\.on\('wave:started|difficulty:breakthrough|hero:skill_key_pressed'" src/scenes/UIScene.ts
(0 active subscriptions; only comment references remain)

$ rg -n "eventManager\.on\('game:initial_augment" src/scenes/UIScene.ts
456:    eventManager.on('game:initial_augment', ({ level }) => {
```

---

## C3 — 초기 500ms pause 없이 tick 방지

### Before
`GameWorld.create()` (102-104):
```ts
this.time.delayedCall(500, () => { this.showAugmentModal(1); });
```
- 500ms 동안 `isPausedState = false`. tick 이 돌고 입력이 활성. 초기 증강 선택 이전에 적 다수 스폰 → 킬 → 레벨업 edge race 가능.

### After
`GameWorld.create()` 끝:
```ts
this.scene.launch('UIScene', { world: this });
this.pause();                                                    // tick 즉시 차단
this.time.delayedCall(0, () => {
  eventManager.emit('game:initial_augment', { level: 1 });       // UIScene hook
});
```

- `this.pause()` 로 BaseGameWorld.update() 의 `isPausedState` early return 활성화 → tick 0건.
- `delayedCall(0)` 로 next event loop 에 emit → UIScene.setupEventListeners 등록 완료 후 hook 실행 보장.
- UIScene 이 `showAugmentModal(1)` 을 열고, 선택 후 `onAugmentSelected` 가 `world.resume()` 호출 → tick 재개.

### UIScene side guard
`showAugmentModal()` 서두에 idempotent pause 보장:
```ts
if (!this.world.isPaused()) {
  this.world.pause();
}
```
- 초기 경로에서는 GameWorld 가 이미 paused → no-op.
- Milestone 경로에서는 `showLevelUpModal` 이 먼저 `world.pause()` 호출 → 역시 no-op.
- 어느 경로든 모달 노출 시점의 pause 상태를 보증.

---

## C4 — `isPausedState = false` 직접 세팅 제거

### Before
`GameWorld.ts`:
- `:713` — `onStatUpgradeSelected` 내 non-milestone 경로. `resume()` 우회.
- `:780` — `onAugmentSelected` 내 resume. `resume()` 우회.
- `:804, :1014, :1056, :1121, :1050` — 모달 open/close 전용.

→ UIScene 쪽 `world.resume()` 경로와 상태 비동기. Stale UI 위험.

### After
`GameWorld.ts` 런타임 경로에서의 직접 세팅 **전부 제거** (모달 자체가 UIScene 으로 이관되며 해결).

남은 한 곳:
- `:37` — `init(data)` 내 scene-restart 라이프사이클 reset. 새 게임 진입 시 이전 세션의 `paused=true` 가 남아있으면 tick 이 얼어붙음. BaseGameWorld 의 필드 초기값은 컨스트럭션 시점 1회만 유효하므로 Phaser scene 재사용 시엔 명시적 reset 필수. 주석으로 정당성 명시.

### grep 확인
```
$ rg -n "this\.isPausedState\s*=" src/presentation/GameWorld.ts
39:    this.isPausedState = false;    # init() reset only
```

---

## 검증 결과 (fresh output)

### tsc
```
$ npx tsc --noEmit
(exit 0, no output)
```

### vitest
```
$ npx vitest run
Test Files  58 passed | 1 skipped (59)
     Tests  938 passed | 1 skipped (939)
  Duration  4.57s
```
기존 938/1 동일 — **regression 0**.

### vite build
```
$ npx vite build
✓ 109 modules transformed.
dist/assets/index-CCDpsFWf.js  1,424.34 kB │ gzip: 389.99 kB
✓ built in 7.83s
```
기존 1,443 kB → **1,424 kB (-19 kB, gzip -4 kB)**. 중복 HUD/모달 코드 제거 효과.

### grep (미션 요구 3종)
```
# C1
$ rg -n "private createHUD|private createSkillButtons|..." src/presentation/GameWorld.ts
(0 matches)

# C2
$ rg -n "eventManager\.on\('wave:started|difficulty:breakthrough|hero:skill_key_pressed'" src/scenes/UIScene.ts
(0 active subscriptions)

# C4
$ rg -n "this\.isPausedState\s*=" src/presentation/GameWorld.ts
39:    this.isPausedState = false;    # init-only reset (comment 명시)
```

---

## LOC 변화

| 파일 | Before | After | Delta |
|------|-------:|------:|------:|
| `src/presentation/GameWorld.ts` | 1,033 | 222 | **-811** |
| `src/scenes/UIScene.ts` | 1,172 | 1,126 | **-46** |
| **합계** | 2,205 | 1,348 | **-857 LOC** |

UIScene 감소분은 dead 구독 4종 + `showWaveAnnouncement` + `showBreakthroughMessage` + `waveText` 제거.

---

## Regression 가능성 있는 지점 (수동 QA)

1. **초기 증강 선택** — 게임 시작 즉시 augment 3개 카드가 떠야 함. 500ms 딜레이 없이. 선택 전에는 적/hero/projectile 모두 정지.
2. **레벨업 모달** — 레벨업 시 스탯 선택 모달 **1개만** 노출. 카드 클릭 시 스탯이 **정확히 1회만** 상승.
3. **milestone 레벨 (5/10/15/20/25)** — 스탯 모달 → augment 모달 순서로 1회씩만 노출. augment 중복 add 없음.
4. **ESC 토글** — 게임 중 ESC → `world.pause()` 로 상태 정지. UIScene 의 pauseButton 과 일관.
5. **Pause 버튼 (UIScene)** — 우상단 pause 버튼 → UIScene pause 모달 (볼륨 슬라이더 포함). "계속하기" → resume 정상.
6. **Stats 버튼 (UIScene)** — 스탯 모달 개방 시 world 자동 pause → "닫기" 시 resume.
7. **Lane 이동** — 화면 터치 3-zone 매핑 + 우측 ▲▼ 버튼 (UIScene 단독). pause 중에는 이동 불가.
8. **브레이크스루 (10분)** — 연출 **표시되지 않음**. task-008 복원 예정 (문서 이관 완료).
9. **Wave HUD** — 화면에서 사라짐 ("Wave 1" 고정 표시가 보이지 않음). task-008 복원 예정.
10. **게임오버 전이** — `scene.start('GameOverScene', {...})` 시 UIScene 잔상. **architect review §11.1 (UIScene lingering) 이슈는 이번 hotfix 범위 외**. task-008 Issue #2 로 이관.

---

## task-008 PRD 로 이관한 잔여 이슈

| 코드 | 내용 | 근거 |
|------|------|------|
| P0-a | UIScene lingering (GameOver/Menu 진입 시 HUD 잔존) | architect §11.1, §12 Issue #2 |
| P1 | legacy eventManager 완전 단일화 (dead emit 7종 포함) | architect §3.3, §12 Issue #3 |
| P2 | **Wave domain SSoT 신설** (`wave_changed` 이벤트, `IWorld.getCurrentWave()`) → Wave HUD/연출 복원 | 본 hotfix C2 직접 연관 |
| P2 | **Difficulty Breakthrough UX 복원** — domain event 신설 후 UIScene 연출 재도입 | 본 hotfix C2 직접 연관 |
| P3 | `src/types/GameTypes.ts` → domain 이관 (StatUpgrade 이중화 [M1]) | code-review §M1 |
| P3 | `src/services/interfaces.ts` dead exports 정리 | code-review §M2 |
| P3 | `src/ui/SkillPanel.ts` / `StatsPanel.ts` 삭제 또는 재편입 | code-review §M3 |
| P3 | `src/config/Constants.ts` dead exports 정리 (HERO_STATS 등) | code-review §M5 |
| P4 | UIScene 9-slice canvas VRAM 누적 | code-review §M8 |
| P4 | UIScene drag listener 범위 축소 | code-review §M7 |

---

## 최종 판정

C1~C4 4건 전부 클린하게 제거. tsc/vitest/vite build 모두 녹색. grep 3종 요구 충족. **커밋 가능 상태**.

단, Wave HUD 및 Breakthrough 연출은 **의도적으로 dead 제거 후 task-008 로 이관** — 커밋 메시지에 "Wave/Breakthrough UX 는 task-008 에서 domain event 기반으로 재도입 예정" 명시 권장.
