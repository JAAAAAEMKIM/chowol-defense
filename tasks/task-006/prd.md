# task-006 — GameStateManager 해체 + UIScene World API (IWorld 주입)

**Status:** ✅ 완료 (2026-04-23)
**Plan:** `.omc/plans/task-003-plan-v2.md` §task-006, `.omc/prompts/task-006-executor.md`
**ADR 신설:** ADR-013 (docs/ADR.md) — UIScene World Injection (A안)
**ADR 갱신:** ADR-007 — IWorld 인터페이스로 확장
**Local ADR:** `adr.md` (ADR-T6-1 ~ ADR-T6-5)

---

## 1. 배경

task-001 R1~R8 이후 잔여 레거시는 `GameStateManager` (이하 GSM) singleton 중심의 UI ↔ domain 상태 파이프라인. 실측 사용:

| 파일 | 건수 | 소유권 |
|---|---|---|
| `src/scenes/UIScene.ts` | 45 | 최대 |
| `src/ui/SkillPanel.ts` | 12 | dead export 이지만 치환 |
| `src/ui/StatsPanel.ts` | 5 | dead export 이지만 치환 |
| `src/scenes/GameOverScene.ts` | 2 | session stats |
| `src/scenes/MenuScene.ts` | 1 | reset() |

병발 버그 2건:
1. **`scene.pause('GameScene')` 8곳 silently fail**: 실제 scene key 는 `GamePhaserScene`/`PracticeScene`. UI 모달이 열려도 tick 이 멈추지 않던 상태.
2. **`eventManager.on('hero:level_up', {choices})`**: legacy 이벤트. task-005 에서 domain `level_up_choices_offered` 이벤트를 신설했으나 UIScene 이 이 이벤트를 구독할 경로 없음.

## 2. 목표

1. `IWorld` 인터페이스 신설. `BaseGameWorld implements IWorld`.
2. UI 레이어 (`UIScene`, `SkillPanel`, `StatsPanel`, `GameOverScene`) 의 `gameState.*` 호출 전량 제거, `IWorld` 또는 payload 주입 경유.
3. `scene.pause/resume('GameScene')` 8곳 제거 — `world.pause/resume()` 로 단일화.
4. Scene 주입 경로 정비: HeroSelectScene 은 target scene 만 start, target scene 의 create() 에서 UIScene launch.
5. GSM prod public API 축소 + `gameState` singleton export 제거.
6. 문서화 (prd.md / adr.md / artifacts / ADR-013).

## 3. 6-Phase 실행 결과

### Phase 6a — World API 신설

- `src/presentation/interfaces/IWorld.ts` (직전 executor 가 생성. 본 executor 가 계약 검증 + 보강).
- `BaseGameWorld` 가 IWorld 구현. 20+ 메서드 단일 구현: 읽기(스칼라 10 + 스냅샷 4 + 파생 2), 쓰기(game flow 2 + hero 6 + event bus 2).
- `GameController.applyStatUpgrade(upgrade)` 추가: `gateHp` → `Gate.addMaxHp(value)`, `xpGain` → 무시, 그 외 → `Hero.applyStat(stat, value, isPercent)`.
- `GameController.removeAugment(id)` 추가.
- **GameWorld 의 private override 3개 rename** (IWorld 계약 충돌 해결):
  - `selectStatUpgrade(u, l, m)` → `onStatUpgradeSelected(u, l, m)` (레벨업 모달 콜백)
  - `selectAugment(a)` → `onAugmentSelected(a)` (증강 모달 콜백)
  - `moveHeroUp/Down()` → `moveHeroUp/DownWithAnimation()` (mobile 버튼 콜백)
- 산출물: `artifacts/phase-6a-world-api.md`.
- 검증: tsc 0 errors.

### Phase 6b — UIScene 치환

- 1797 LOC → **1169 LOC (628 LOC 감소, 35.0% 감소)** — 목표 30% 달성.
- init 경로 추가: `init(data: { world: IWorld })`. 미주입 시 즉시 throw.
- 45건 `gameState.*` 전량 `this.world.*` 치환.
- 8건 `scene.pause/resume('GameScene')` 제거 → `world.pause/resume()` 단일화.
- `eventManager.on('hero:level_up')` 제거 → `world.on((ev) => ev.type === 'level_up_choices_offered')` 전환.
- stat-upgrade 분기 (healGate/updateHeroStat) 를 `world.selectStatUpgrade(upgrade)` 단일 경로로 축소.
- 스킬 쿨다운을 domain-owned polling 으로 전환 (`world.getSkillCooldown(key)`). UIScene 이 setSkillCooldown 하지 않음.
- 산출물: `artifacts/phase-6b-uiscene-call-sites.md`, `artifacts/phase-6b-pause-scene-fix.md`.

### Phase 6c — SkillPanel / StatsPanel 치환

- `src/ui/SkillPanel.ts` constructor: `(scene, world: IWorld, config?)`. 내부 12건 gameState 호출 → world 경유.
- `src/ui/StatsPanel.ts` constructor: `(scene, world: IWorld, config)`. wave 는 domain SSoT 부재로 `setWave(wave)` 메서드로 외부 setter 유지.
- prod 사용처는 현재 0 (index.ts export 만 유지) — 향후 재사용 가능성 위해 인터페이스 정비.

### Phase 6d — Scene 주입 경로 정비

- `HeroSelectScene.selectHero()` 에서 `scene.launch('UIScene')` 제거. target scene 만 start.
- `GameWorld.create()` 에 `this.scene.launch('UIScene', { world: this })` 추가.
- `PracticeWorld.create()` 는 UIScene 미런치 — 자체 HUD 사용 (notepad 2026-02-23 이슈 확정 답).
- `MenuScene.create()` 에서 `gameState.reset()` 제거 — GameController 가 scene.init 에서 자연 리셋.
- `GameOverScene.init(data: { sessionStats, augments })` 로 payload 주입. GameWorld.onGameEvent 의 `game_over` 처리에서 `scene.start('GameOverScene', { sessionStats: this.getSessionSnapshot(), augments: this.getAugmentSnapshot().slice() })` 전달.
- `GameConfig.ts` scene 배열 코멘트 업데이트. UIScene 클래스 constructor 에서 `super({ key: 'UIScene', active: false, visible: false })` 로 auto-start 방지.

### Phase 6e — GSM public API 축소

- `gameState` singleton export 제거.
- `damageGate()` 내부의 `eventManager.emit('gate:damaged'/'game:over')` 제거 — domain `GameController` 의 `gate_damaged`/`game_over` 이벤트가 SSoT (ADR-015).
- class-level JSDoc 에 `@deprecated` + "task-007 에서 rm 예정" 마킹.
- 테스트용 `__testOnlyRegisterHeroMock` + 기존 getter/setter 는 유지 (테스트 호환).
- 산출물: `artifacts/phase-6e-gsm-api-reduction.md`.

### Phase 6f — GSM test-only 경로로 최소화

- `gameState` singleton export 제거 확인.
- prod 경로에서 GSM 참조 0 (grep 검증).
- 테스트 2개 (`GameStateManager.test.ts`, `GameStateManager.augment.test.ts`, 689 LOC) 는 그대로 — task-007 에서 일괄 제거.

## 4. 성공 기준 — 모두 충족

| 기준 | 측정 |
|---|---|
| `rg "\bgameState\b" src/ --glob '!__tests__/**'` | ✅ 주석만 (5건), 실코드 참조 0 |
| `rg "from.*GameStateManager" src/ --glob '!__tests__/**'` | ✅ 0 hits |
| `rg "pause\('GameScene'\)|resume\('GameScene'\)" src/` | ✅ 0 hits |
| UIScene LOC 감소 ≥ 30% | ✅ 35.0% (1797 → 1169) |
| 각 phase tsc 0 errors | ✅ |
| vitest | ✅ 994 passed / 1 skipped / 1 pre-existing fail (LevelUpEventFlow 시간예산 — task-006 이전부터 존재, 무관) |
| vite build | ✅ success (5.04s) |

## 5. 측정값

- **UIScene LOC**: 1797 → 1169 (-628, -35.0%)
- **GameStateManager LOC**: 652 → 320 (prod 경로 축소 + `gameState` singleton/`eventManager.emit` 제거)
- **prod 의 `gameState` 참조**: 31 → 0 (주석 제외)
- **prod 의 `scene.pause('GameScene')` 미스매치**: 8 → 0

## 6. 후속 (task-007)

- `src/managers/__tests__/GameStateManager.test.ts` + `.augment.test.ts` 삭제.
- `src/managers/GameStateManager.ts` 빈 스텁화 or rm.
- `src/managers/DataManager.ts` 빈 스텁 rm.
- `src/entities/` `src/behaviors/` `src/data/` `src/objects/` 디렉토리 rmdir.
- ADR-012 아키텍처 지도 갱신, ADR-016 (Legacy Directory Removal) 신설.

## 7. 폐하 rm 요청 블록

```bash
# task-006 종료 시점 기준: 이 파일 자체는 테스트 호환 shim 으로 유지 (task-007 에서 테스트와 함께 제거 예정).
# 본 task-006 에서는 별도 rm 요청 없음.
```
