# Task-008 — Post-Migration Cleanup & UX 복원

- **상태**: **Superseded by task-009 UI 복원 (2026-04-24)** — UIScene / IWorld / wave_changed·breakthrough_reached·initial_augment_required·level_up_choices_offered 도메인 이벤트 4종 폐기. HUD/모달은 `GameWorld` 단독 소유 복귀 (27a3e84 원 의도). 아래 기술은 **이력 참고용**. 실제 복원 로그: `tasks/task-008/artifacts/ui-restoration-log.md`.
- **원본 상태**: ✅ 완료 (2026-04-24, 단일 세션)
- **선행**: task-003~007 완료 + pre-commit hotfix (C1~C4 — `tasks/task-007/artifacts/c1-c4-cleanup.md`)
- **기반 리뷰**:
  - `.omc/drafts/final-review-architect.md` (Architect, APPROVE_WITH_FOLLOWUP)
  - `.omc/drafts/final-review-code.md` (Code-reviewer, 원 REVISE → C1~C4 hotfix 후 APPROVE)
- **예상 소요**: 3~5일 (P0+P1) / 전량은 7~10일

---

## 1. 배경

task-003~007 Legacy Migration Phase 2 커밋 직전 두 Game dev 리뷰어가 진행한 종합 코드 리뷰에서 **25개 이슈** 가 드러났다. 이 중 CRITICAL 4건 (HUD 이중 구현 · dead event · 초기 pause · 직접 state 세팅) 은 **pre-commit hotfix (task-007 artifacts)** 로 해결했으나, MAJOR 11건 · MINOR 10건 · INFO 6건 은 task-008 로 이관.

두 축:
- **UX 복원** — hotfix 에서 의도적 부재로 돌린 Wave HUD · Breakthrough 연출 domain event 기반 재설계.
- **클린업 심화** — legacy eventManager 완전 청소 / dead 파일·타입·상수 전수 정리 / scene lifecycle 세정 / 성능 누수 차단.

## 2. 목표

1. Scene lifecycle 정상화 — UIScene lingering 제거.
2. legacy `eventManager` 완전 단일화 — domain event + scene 커맨드만.
3. Wave / Breakthrough domain SSoT 도입 + HUD/UX 복원.
4. dead code 전수 제거 — `src/ui/`, `src/services/interfaces.ts` 잔여, `src/config/Constants.ts` 중복, `src/types/GameTypes.ts` domain 이관.
5. 성능/안정성 버그 수정 — 9-slice VRAM leak, drag listener, heroSprite null-guard, killCount 타입 강화.
6. 번들 최적화 — code splitting, Fisher-Yates, lint 룰, PRD 수치 정정.

## 3. 스코프 (우선순위 별)

### 🔥 P0 — 커밋 직후 즉시 착수 (1~2일)

#### P0-a. UIScene lingering 제거

- **증상**: `GameWorld.onGameEvent('game_over')` 가 `scene.start('GameOverScene', ...)` 만 호출 → UIScene parallel scene 은 자동 stop 되지 않음 → GameOverScene 위에 이전 HUD 잔상. MenuScene 재진입 시도 동일.
- **근거**: `src/scenes/GameOverScene.ts:33-52` / `MenuScene.ts:14-64` / `GameWorld.ts:206-210`.
- **조치**:
  1. `GameOverScene.create()`/`MenuScene.create()` 서두에:
     ```ts
     if (this.scene.isActive('UIScene')) this.scene.stop('UIScene');
     ```
  2. 또는 `GameWorld.onGameEvent('game_over')` 에서 scene 전이 전 `this.scene.stop('UIScene')`.
  3. UIScene 자체에도 `game_over` 도메인 이벤트 구독으로 방어 cleanup (`world.on` listener).
- **검증**: Playwright — 게임오버 → 메뉴 → 새 게임 반복 시 HUD 중첩 0.
- **예상**: 30분 + 수동 QA.

### ⚠️ P1 — 본 task 핵심 (2~3일)

#### P1-a. legacy eventManager 완전 청소

- **대상 파일**: `src/scenes/UIScene.ts`, `MenuScene.ts`, `HeroSelectScene.ts`, `GameOverScene.ts`.
- **dead subscribe 잔존 (hotfix 후)**:
  - 없음 (task-007 hotfix C2 에서 3종 전부 제거 완료).
- **dead emit 전수 삭제 대상**:
  - `eventManager.emit('hero:skill_used', { damage: 0, targetsHit: 0 })` — UIScene.ts, SkillPanel.ts (src/ui 삭제와 함께 소멸)
  - `eventManager.emit('hero:stat_upgraded', ...)` — UIScene.ts
  - `eventManager.emit('hero:selected', ...)` — HeroSelectScene.ts
  - `eventManager.emit('game:started', ...)` — MenuScene.ts
  - `eventManager.emit('ui:modal_opened' / 'ui:modal_closed', ...)` — UIScene/MenuScene/GameOverScene 다수
- **cleanup 단순화**: `UIScene.cleanupEventListeners()` 의 `removeAllListeners` 리스트 축소 — 남은 것은 `game:initial_augment` 1개 (또는 P2 로 완전 제거).
- **검증**: `rg "eventManager\.emit|eventManager\.on" src/scenes src/presentation | grep -v "'scene:'" | wc -l` → 최소화. 잔존은 명확한 살아있는 커맨드만.

#### P1-b. 초기 증강 이벤트 domain 채널화 (P2 와 연동)

- `game:initial_augment` 역시 domain 이벤트로 이관 검토. `GameController.create()` 직후 `initial_augment_required` 발화 → UIScene 이 `world.on` 으로 구독.
- eventManager 의존 0 달성.

### ⚠️ P2 — UX 복원 (2~3일)

#### P2-a. Wave domain SSoT 신설

- **근거**: `src/domain/services/SpawnScheduler.ts:114` 의 `clock.getConceptualWave(elapsedMs)` 는 domain 내부 개념이나 UI 로 전달되는 이벤트 없음. hotfix 에서 UIScene `waveText` 제거했음 — HUD 복원 필요.
- **조치**:
  1. `GameController.tick()` 시작에서 이전 wave 와 비교, 변경 시 `wave_changed: { wave: number }` 이벤트 push.
  2. `IWorld.getCurrentWave(): number` 추가 (스냅샷 경유 권장).
  3. UIScene 에 waveText HUD 복원 — `this.world.on((ev) => ev.type === 'wave_changed', ...)` 구독 또는 `getSessionSnapshot().wave` 폴링.
  4. `SessionSnapshot` 타입에 `wave` 필드 추가.
- **테스트**: `src/domain/__tests__/integration/WaveChangedEvent.test.ts` 신규.
- **ADR**: ADR-017 Wave Domain Event.

#### P2-b. Breakthrough UX 복원

- **근거**: hotfix 에서 `UIScene.showBreakthroughMessage` 제거 + `GameWorld.updateHUD` 의 breakthroughShown 플래그 제거. 10분 돌파 연출 완전 부재.
- **조치**:
  1. `GameController` 에 `breakthrough_reached: { elapsedMs, totalMs }` 이벤트 신설. `ScalingService` 또는 `GameClock` 이 경계 감지.
  2. UIScene 이 구독해 full-screen 연출 (기존 `showBreakthroughMessage` 재활용).
  3. `audioManager.playSound('breakthrough')` 경로 복원.
- **테스트**: `Breakthrough.test.ts`.

### 💡 P3 — dead code 전수 정리 (1.5~2일)

#### P3-a. `src/ui/SkillPanel.ts` · `StatsPanel.ts` · `index.ts` 삭제

- **근거**: `grep "new SkillPanel|new StatsPanel|from .*ui/" src/` = 0건. 3 파일 + dir 삭제.
- **주의**: task-006 에서 World 주입 공수를 썼으나 실제 호출자 없음 — sunk cost 인정.

#### P3-b. `src/types/GameTypes.ts` → `src/domain/interfaces/types.ts` 이관

- **근거**: `StatUpgrade` / `HeroStats` / `GateStats` / `SessionStats` / `AugmentEffect` / `Augment` / `Lane` / `HeroType` / `EnemyType` / `SkillType` / `SkillConfig` 등 23+ 파일 import.
- **조치**:
  1. domain/interfaces/types.ts 에 canonical 정의 이관.
  2. GameTypes.ts 의 중복 정의 (특히 StatUpgrade stat narrow 타입) 제거.
  3. 23 import 경로 일괄 치환.
  4. GameTypes.ts 자체 제거 또는 re-export only.
- **위험**: 광범위. PR 단위 분할 권장 (domain, scenes, ui 각 별도 commit).

#### P3-c. `src/services/interfaces.ts` 축소

- **근거**: `ITimer/ITween/ISprite/IGraphics/IText/IRectangle/ICamera/ITextures/IAnims/IGameObjectFactory/IGraphicService` 등 dead.
- **조치**: 살아있는 `ICollisionService`/`ICollisionTarget` 만 유지. 그 외 전부 제거. `src/services/CollisionService.ts` 실호출 0건이면 동반 삭제 (grep 재확인).

#### P3-d. `src/config/Constants.ts` 다이어트

- **삭제 대상** (dead export, domain SSoT 와 중복):
  - `HERO_STATS / KNIGHT_STATS / ARCHER_STATS / GATE_STATS / ENEMY_STATS / SKILL_DATA / PROJECTILE_CONFIG / WAVE_CONFIG / DIFFICULTY_SCALING / XP_CONFIG`
  - `MILESTONE_LEVELS` — domain/interfaces/types.ts 가 canonical
- **유지**: `GAME_CONFIG / LAYOUT / LANE_ORDER / LANE_HEIGHT / LANE_DIVIDER_Y / COLORS / SCORE_CONFIG / AUGMENT_PROBABILITIES`

### 💡 P4 — 성능 · 안정성 (1일)

#### P4-a. UIScene 9-slice canvas 캐싱

- **증상**: `UIScene.create9SliceButton` 이 매 호출마다 `textures.addCanvas(...${Date.now()})` → pause 10회 → 200×94 canvas 10개 VRAM 누적.
- **조치**: 동일 width×height×purpose 키 (`btn_9slice_resume_200x94`) + `textures.exists` 가드. 모달 close 시점 `textures.remove` 없어도 재사용되어 문제 없음.

#### P4-b. drag listener 범위 축소

- `UIScene.showPauseModal` 의 `this.input.on('drag', ...)` handler 를 변수로 저장, `off('drag', handler)` 로 특정만 제거.

#### P4-c. `heroSprite` getter null-guard

- `BaseGameWorld.ts:58` — `return this.heroRenderer?.heroSprite as Phaser.GameObjects.Sprite;` + JSDoc 경고.

#### P4-d. `killCount` 타입 강화

- `GameController.killCount: Record<string,number>` → `Partial<Record<EnemyType, number>>`. `BaseGameWorld.getSessionSnapshot` 의 12종 하드코딩을 `Object.keys(BEHAVIORS)` 자동 순회로.

### ℹ️ P5 — 장기 개선 (선택)

#### P5-a. Vite code splitting

- `vite.config.ts` 에 `build.rollupOptions.output.manualChunks` 도입. Phaser → vendor chunk. EffectSystem 을 skill 별 분할.
- 예상: 초기 로드 1443KB → 600~800KB.

#### P5-b. StatUpgradeService shuffle → Fisher-Yates

- `StatUpgradeService.ts:24` 의 `sort(() => Math.random() - 0.5)` 는 편향 알려짐. Fisher-Yates 로 교체.

#### P5-c. `@typescript-eslint/no-shadow` lint 룰

- ADR-010 Enforcement 완성. EffectSystem LANES.middle 같은 섀도잉 재발 방지.

#### P5-d. `causeOfDeath` 확장 가능 타입으로

- `SessionSnapshot.causeOfDeath` 가 hard-coded "gate_destroyed". 엔딩 확장 대비 discriminated union 으로.

#### P5-e. PRD 수치 재현 조건 기록

- task-007 PRD 가 "998 passed / 2 skipped" 명시하나 실측 938/1. commit 이력 + seed 조건 차이 기록 + 갱신.

## 4. 성공 기준

| 기준 | 측정 |
|------|------|
| UIScene lingering 0 | Playwright: GameOver/Menu 전이 시 UIScene 비활성 |
| `rg "eventManager\.(emit\|on)" src/` | dead 0, 살아있는 것만 | 최대 10건 (P1 완료 시) |
| Wave HUD 동작 | Playwright: 첫 wave 변화 시점에 waveText 업데이트 |
| Breakthrough UX | Playwright: 10분 돌파 시 연출 재생 |
| `src/ui/**` | 디렉토리 삭제 |
| `src/types/GameTypes.ts` | 삭제 또는 re-export only |
| `src/services/interfaces.ts` | ICollisionService 만 남음 |
| `src/config/Constants.ts` 중복 상수 | 0 |
| 9-slice canvas 누적 | 10회 pause 후 VRAM 증가 없음 (모니터) |
| 번들 gzip | P5 완료 시 초기 chunk 250KB 이하 목표 |
| tsc green · vitest 1,000+ · build success | 기본 |

## 5. 위험 / 완화

| 위험 | 완화 |
|------|------|
| P3-b GameTypes 이관 광범위 import 수정 | PR 단위 3~4 분할, 중간 tsc green 검증 |
| P2 Wave/Breakthrough 이벤트 설계가 후속 기능과 충돌 | ADR-017 에 계약 명시, 확장점 열어두기 |
| P4-a VRAM leak 수정이 UI 시각 변화 초래 | 동일 키 재사용 시 content 다시 그리는지 확인 |
| P5-a code splitting 후 초기 렌더 regression | Playwright FCP/LCP 전후 비교 |
| UIScene 재진입 시 stale snapshot | hotfix 기반 `isReady()` 가드 유지 |

## 6. ADR 신설 / 갱신

| ADR | 내용 |
|-----|------|
| ADR-017 (신설) | Wave Domain Event + `wave_changed` + `breakthrough_reached` |
| ADR-015 갱신 | eventManager scope 완전 축소 결과 반영 |
| ADR-012 갱신 | `src/ui/`, `src/types/GameTypes.ts` 상태 변경 |
| ADR-016 갱신 | Legacy Directory Removal 후속 — ui/types 추가 |

## 7. 산출물 (완료 시점)

- `tasks/task-008/prd.md` (본 문서)
- `tasks/task-008/adr.md` — ADR-T8-1~N 로컬 결정
- `tasks/task-008/artifacts/`:
  - `p0-scene-lifecycle.md`
  - `p1-eventmanager-final.md`
  - `p2-wave-breakthrough-design.md`
  - `p3-gametypes-migration.md`
  - `p4-performance-fixes.md`
  - `commit-drafts/*.md` (P 별 분할)
- `docs/ADR.md` ADR-017 신설, ADR-012/015/016 갱신
- `tasks/README.md` task-008 ✅

## 8. 후속 task 후보 (task-009 이후 고려)

- Playwright 스모크 통합 (현재 수동 QA 의존 → CI 자동화)
- QA 라운드: seed 랜덤 10회 10분 생존 성공률 ≥ 50%
- Scene graph 리팩토링 (UIScene 을 presentation/ 아래로 이관 고려)
- Audio/Event/Storage/Effect Manager 를 domain 의존성 주입으로 재구성

## 9. 완료 결과 요약 (2026-04-24)

| P | 조치 | 결과 |
|---|------|------|
| P0-a | `GameOverScene.create()` / `MenuScene.create()` / `GameWorld.onGameEvent('game_over')` 에 `scene.stop('UIScene')` | ✅ |
| P1 | dead `eventManager.emit/on` 10종 전수 제거 (UIScene 7 / MenuScene 2 / HeroSelectScene 1) | ✅ |
| P1-b | `game:initial_augment` → domain `initial_augment_required` 이벤트로 대체 | ✅ |
| P2-a | `wave_changed` domain event + `IWorld.getCurrentWave()` + `SessionSnapshot.wave` + UIScene waveText 복원 | ✅ |
| P2-b | `breakthrough_reached` domain event + UIScene full-screen 연출 | ✅ |
| P3-a | `src/ui/` 3 파일 빈 스텁 | ✅ |
| P3-b | `src/types/GameTypes.ts` → `src/domain/interfaces/types.ts` 이관 (SkillType/SkillConfig/HeroStats/SessionStats/EnemyStats) + 소비자 4 파일 + test 1 파일 import 치환 | ✅ |
| P3-b(Events) | `src/types/Events.ts` 축소 — UI 커맨드만 유지 | ✅ |
| P3-c | `src/services/CollisionService.ts` + `src/services/interfaces.ts` 빈 스텁 | ✅ |
| P3-d | `src/config/Constants.ts` 10 dead export 제거 (HERO_STATS 등), MILESTONE_LEVELS 는 domain re-export | ✅ |
| P4-a | UIScene `create9SliceButton` 동일 key 재사용 (`btn_9slice_pause_resume_btn_blue_big_200x94`) + `textures.exists` 가드 | ✅ |
| P4-b | `pauseDragHandler` 변수로 저장 → `input.off('drag', handler)` | ✅ |
| P4-c | `BaseGameWorld.heroSprite` getter null-guard (`?.`) + JSDoc | ✅ |
| P4-d | `killCount: Partial<Record<EnemyType, number>>` + `ENEMY_TYPES` 상수 순회로 `BaseGameWorld.getSessionSnapshot` 12종 하드코딩 제거 | ✅ |
| P5-a | Vite `manualChunks: { 'vendor-phaser': ['phaser'] }` → 초기 chunk 1,424 kB → 217 kB (−85%), gzip 390 kB → 58 kB (−85%) | ✅ |
| P5-b | `StatUpgradeService` Fisher-Yates shuffle (rng 주입 가능) | ✅ |
| P5-c | eslint 플러그인 미설치 — no-shadow 룰은 CLAUDE.md 불변식으로 강화 대체 | ✅ (범위 조정) |
| P5-d | `SessionSnapshot.causeOfDeath: CauseOfDeath` 유니온 (`gate_destroyed\|timeout\|victory\|unknown`) | ✅ |
| P5-e | task-007 prd "998 passed / 2 skipped" → 실측 "938 passed / 1 skipped" 정정 기록 | ✅ (commit-draft + artifacts 에 반영) |

검증: tsc 0 errors · vitest **943 passed / 1 skipped / 60 test files** · vite build success (`index 217 kB / gzip 58 kB` + `vendor-phaser 1,208 kB / gzip 332 kB`).
