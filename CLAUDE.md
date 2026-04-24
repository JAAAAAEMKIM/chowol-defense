# 지켜라! 초월 (Defend the Transcendence)

## 필수 참조 문서

작업 전 반드시 읽을 것:
- **[GDD](docs/GDD.md)** — 밸런스 수치의 Single Source of Truth. 코드 변경 시 GDD 동기화 필수.
- **[ADR](docs/ADR.md)** — 아키텍처 결정 기록 + **현재 구조 지도(ADR-012)** + **ADR-017 Wave/Breakthrough domain events**. 편집 전 반드시 통독.
- **[PRD_ARCHITECTURE_REFACTOR](docs/PRD_ARCHITECTURE_REFACTOR.md)** — 구조 리팩토링 계획 (R1~R8).
- **[tasks/](tasks/README.md)** — task-001~008 진행 이력. 각 task 의 prd/adr 로 상세 결정 확인.

## 아키텍처 요약 (상세는 ADR-012)

```
src/domain/          ← 순수 TypeScript, Phaser 없음, 943 테스트
  constants/          BalanceConstants (GDD SSoT — LANE_Y, LANE_SUBLANES_Y, HERO_ATTACK, ENEMY_STATE, STAT_UPGRADES, SCORE, CYCLE), HeroRenderConfig
  models/             EnemyModel(상태머신), Hero, Gate, Projectile, Turret, Aura, GroundEffect
  behaviors/          12종 적 행동 (IEnemyBehavior Strategy)
  skills/             8종 스킬 (ISkill Strategy) + SkillRegistry
  combat/             CombatPipeline + Chain/Explosive/Burn modifiers
  services/           GameController(비대 — R2 분리 대상), EnemyFactory, SpawnScheduler, AugmentService, AugmentEffectProcessor, ScoreService, XPLevelService, StatUpgradeService (Fisher-Yates), ScalingService, LaneManager, GameClock, CombatCalculator
  interfaces/         types (canonical — Lane/EnemyType/EnemyAnimState/HeroStats/GateStats/SessionStats/SkillConfig/SkillType/CauseOfDeath/Augment/AugmentEffect/ENEMY_TYPES/MILESTONE_LEVELS/StatUpgrade/HeroSnapshot/GateSnapshot/SessionSnapshot), IEnemyBehavior, IEnemyActionContext
  data/               AugmentData, SkillData
  __tests__/          60 test files · 943 passed · 1 skipped

src/presentation/    ← Phaser 렌더링 (도메인에 의존)
  interfaces/IWorld.ts  UI→도메인 단일 창구 (ADR-007/013). getCurrentWave() 포함 (task-008).
  renderers/          HeroRenderer, EnemyRenderer, ProjectileRenderer, EffectRenderer
  BaseGameWorld.ts    공통 렌더링 (R5 분리 대상): 이벤트 분배, 스프라이트 동기화, IWorld 구현, ENEMY_TYPES 자동 순회
  GameWorld.ts        게임 모드 Shell (얇음 — HUD/모달은 UIScene 단독)
  PracticeWorld.ts    연습 모드 Shell (자체 HUD — UIScene 미런치)

src/scenes/          ← Phaser scene graph
  BootScene, MenuScene, HeroSelectScene, GameOverScene, StoryScene, UIScene
  GamePhaserScene / PracticeScene (thin wrappers)

src/systems/EffectSystem.ts  ← Visual effects (slash, impact, damage number)
src/managers/        ← 4 singletons: AudioManager · EventManager · StorageManager · EffectManager
src/config/Constants.ts  ← GAME_CONFIG / LAYOUT / LANE_ORDER / LANE_HEIGHT / LANE_DIVIDER_Y / COLORS / SCORE_CONFIG / AUGMENT_PROBABILITIES (MILESTONE_LEVELS 는 domain re-export)
src/types/Events.ts      ← UI 커맨드 이벤트 전용: `ui:modal_opened/closed` + `augment:selected`

src/ui/              ← **빈 스텁 (task-008 P3-a)**. SkillPanel/StatsPanel/index.ts → rm 대기.
src/services/        ← **빈 스텁 (task-008 P3-c)**. CollisionService + interfaces.ts → rm 대기.
src/types/GameTypes.ts ← **빈 스텁 (task-008 P3-b)**. 타입 전수 domain 이관 → rm 대기.
```

**레거시 제거 완료**:
- task-003~007 (ADR-016): `src/entities/`, `src/behaviors/` (top-level), `src/data/`, `src/objects/`, `src/services/{LocationService, GraphicService}.ts`, `src/managers/{GameStateManager, DataManager}.ts` — 전부 삭제됨.
- task-008 (ADR-012/015/016/017): `src/ui/`, `src/services/`, `src/types/GameTypes.ts` 빈 스텁화. `src/config/Constants.ts` 10종 dead export 제거. eventManager dead 경로 단일화.

## 확장 가이드

| 추가 항목 | 필요한 작업 |
|----------|-----------|
| 새 스킬 | `domain/skills/NewSkill.ts` 생성 + SkillRegistry 등록 |
| 새 영웅 | BalanceConstants + HeroRenderConfig + 스킬 파일들 + SkillRegistry |
| 새 적 (근접/원거리 공통) | `domain/behaviors/NewBehavior.ts` + BalanceConstants (ENEMY_BASE_STATS / SPECIAL_ENEMY_BASE_STATS / RANGED_ENEMY_BASE_STATS) + BEHAVIORS 맵 + ENEMY_RENDER_CONFIGS + **`ENEMY_TYPES` 배열 갱신** (task-008 P4-d — SessionSnapshot 자동화) |
| 새 원거리 적 | BasicBehavior 상속 + `performAttack`에서 `actions.beginRangedAttack(...)` + `getRecoveryMs` 오버라이드 |
| 새 증강 (기존 타입) | AugmentData.ts에 항목 추가만 |
| 새 증강 (새 타입) | AugmentEffect 유니온 + AugmentEffectProcessor 케이스 추가 |
| 새 domain 이벤트 | `GameController.GameEvent` 유니온 추가 + emit 지점 + IWorld/UIScene 구독자 (필요 시) + integration test |
| 새 엔딩 | `CauseOfDeath` 유니온 확장 + `BaseGameWorld.getSessionSnapshot` 분기 + GameOverScene 표시 |

## 핵심 불변식 (NEVER break)

### 도메인 경계
- 도메인 → 프리젠테이션 단방향. 도메인 코드에 Phaser import 금지. (`grep -r 'phaser' src/domain/` = 0)
- 프레젠테이션에 게임 로직 금지 (도메인 호출만).
- `as any` / `as unknown` 캐스트 금지 — discriminated union 사용.

### 전투 / AI
- 적 Kill 경로는 **항상 `processKill()` → `beginDyingFor(id, events)`**. 직접 `removeEnemy()` 금지.
- `isAlive()`(hp>0)와 `isTargetable()`(살아있고 dying 아님) 구분.
- Lane 쿼리는 `LaneManager.getEnemiesInLane(lane)` 경유.
- GDD 수치 변경 시 BalanceConstants.ts 동기화 필수. STAT_UPGRADES / HERO_CONFIGS / GATE / LANE_Y 전부 domain SSoT.
- Model y === sprite.y — 레거시 origin(0.5, 0.75) 은 **더 이상 없음**.
- 영웅/적 렌더링은 HeroRenderConfig/EnemyRenderConfig 사용 (ternary 금지).

### UI ↔ Domain 계약 (ADR-007/013/015/017)
- UI ↔ domain 통신은 **`IWorld`** 경유. `gameState` singleton 금지.
- UI state 의 SSoT = **domain 이벤트**. `world.on((ev) => ev.type === '...', ...)` 로 구독.
- `eventManager` 는 **UI 내부 분석 훅 전용** (`ui:modal_opened/closed`). dead emit 금지. domain 상태 변화 emit 금지.
- `scene.pause/resume('GameScene')` 금지 — 실제 key 는 `GamePhaserScene`/`PracticeScene`. UI 는 `world.pause()/resume()`.
- Wave / Breakthrough / InitialAugment 는 **domain event** (`wave_changed / breakthrough_reached / initial_augment_required`) — ADR-017.
- UIScene lingering 방어: `GameOverScene.create()` / `MenuScene.create()` / `GameWorld.onGameEvent('game_over')` 세 경로 모두 `scene.stop('UIScene')`.

### 좌표 / 상수 (ADR-010)
- `LANES.x`, `LANES[x]` notation 금지 — 상수 자체 제거됨. `LANE_Y[lane]` 또는 `LaneManager.laneY(lane)` 만.
- **로컬 상수 섀도잉 금지** (특히 LANE_Y / ENEMY_TYPES / STAT_UPGRADES). task-003 EffectSystem.LANES.middle 지뢰 재발 방지.

### 타입 경계 (task-008)
- `HeroStats / GateStats / SessionStats / EnemyStats / SkillConfig / SkillType / CauseOfDeath / Augment / AugmentEffect / StatUpgrade` 는 **`src/domain/interfaces/types.ts` 가 canonical**. legacy `src/types/GameTypes.ts` 는 빈 스텁이므로 신규 코드에서 import 금지.
- KillCount 는 `Partial<Record<EnemyType, number>>`. snapshot 순회는 `ENEMY_TYPES` 상수 기반.
- causeOfDeath 는 `CauseOfDeath` 유니온 (`'gate_destroyed' | 'timeout' | 'victory' | 'unknown'`).

### 성능 / 안정성 (task-008 P4)
- 9-slice canvas 는 **결정론적 key** — `Date.now()` 금지 (VRAM leak 방지).
- drag listener 는 handler 참조로 특정만 off — `input.off('drag')` 전역 해제 금지.
- `heroSprite` getter 는 `?.` null-guard 필수 — `init()` 에서 접근 시 undefined 가능.

## 명령어

- 테스트: `npx vitest run`
- 타입 체크: `npx tsc --noEmit`
- 빌드: `npx vite build` (`vendor-phaser` chunk 분리됨 — task-008 P5-a)

## 현재 검증 상태 (task-008 완료 시점, 2026-04-24)

- `npx tsc --noEmit` → 0 errors
- `npx vitest run` → **943 passed / 1 skipped / 60 test files** (신규 Wave 3 + Breakthrough 2)
- `npx vite build` → success. `index-*.js` 217 kB / gzip 58 kB + `vendor-phaser-*.js` 1,208 kB / gzip 332 kB
- grep 10+ 항목 전부 0 — `tasks/task-008/artifacts/final-grep-snapshot.md` 참조
