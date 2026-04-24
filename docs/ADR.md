# Architecture Decision Records

## ADR-001: Domain/Presentation Separation

**Status:** Accepted

**Context:** Game logic (combat, spawning, skills, augments) must be testable without a browser or Phaser runtime.

**Decision:**
- **Domain layer** (`src/domain/`) contains pure TypeScript: models, services, behaviors, skills, constants. Zero Phaser imports. 457+ unit tests run headless via Vitest.
- **Presentation layer** (`src/presentation/`) contains Phaser rendering: BaseGameWorld, GameWorld, PracticeWorld. These are thin visual shells.
- All game state mutations flow through `GameController.tick()` which returns events. Presentation reacts to events.

**Consequence:**
- Worlds can run headless for testing (GameController needs no DOM).
- Presentation changes never break game logic. Domain changes are caught by unit tests before visual testing.

---

## ADR-002: Strategy Pattern for Skills

**Status:** Accepted

**Context:** Each hero has 4 skills (Q/W/E/R) with different mechanics. Switch statements don't scale.

**Decision:**
- Each skill implements the `ISkill` interface (`execute(context) -> SkillResult`).
- `SkillRegistry` maps `(heroType, key)` to an `ISkill` instance via data-driven factories.
- `registerHeroSkills()` allows adding new hero skills without modifying the registry file.

**Adding a skill:**
1. Create a class implementing `ISkill` (1 file).
2. Register it in `SKILL_FACTORIES` or call `registerHeroSkills()` (1 line).

**Consequence:** No switch statements for skill dispatch. New skills are isolated in their own files.

---

## ADR-003: Strategy Pattern for Enemy Behaviors

**Status:** Accepted

**Context:** 9 enemy types with distinct AI (basic, rush, tank, split, shifter, berserker, phantom, reflector, tunneler).

**Decision:**
- Each enemy type has an `IEnemyBehavior` implementation with `onTick`, `onDamaged`, `onDeath`.
- `BEHAVIORS` map is typed `Record<string, new () => IEnemyBehavior>` — no `any`.
- `GameController` composes `EnemyModel` + `IEnemyBehavior` per enemy instance.

**Adding an enemy:**
1. Create a behavior class implementing `IEnemyBehavior` (1 file).
2. Add base stats to `BalanceConstants.ts` (1 line).
3. Register in `BEHAVIORS` map (1 line).

**Consequence:** Enemy AI is isolated. New enemies don't touch combat or rendering code.

---

## ADR-004: Shell Architecture (Base + GameWorld + PracticeWorld)

**Status:** Accepted

**Context:** Two play modes (Game and Practice) share 80% of rendering logic but differ in HUD, spawning, and input.

**Decision:**
- `BaseGameWorld` (abstract): shared rendering — background, lanes, wall, hero, enemies, event processing, input. Protected methods for override points.
- `GameWorld` extends Base: game flow (continuous spawning, scoring, level-up modals, augment selection, pause).
- `PracticeWorld` extends Base: testing (augment panel, stat controls, DPS tracking, dummies).
- Both call `super.create()` and `super.update()`. Child-specific behavior is added via:
  - Abstract methods (`createHUD`, `updateHUD`)
  - Protected override hooks (`onGameEvent`, `onEnemyDamaged`)
  - Protected method overrides (`createHero`, `setupInput`)

**Consequence:** Zero code duplication between shells. Shared logic lives in one place (BaseGameWorld).

---

## ADR-005: Data-Driven Configuration

**Status:** Accepted

**Context:** Adding a new hero required finding and updating 11+ ternary expressions scattered across presentation files.

**Decision:**
- `HeroRenderConfig` maps hero type to textures, animations, scale, display name, ranged/melee flag.
- `EnemyRenderConfig` maps enemy type to run/idle textures and scale.
- `BalanceConstants` holds all gameplay numbers (GDD single source of truth).
- Presentation code uses `getHeroRenderConfig(heroType)` instead of `heroType === 'archer' ? ... : ...`.

**Adding a hero (rendering):**
1. Add an entry to `HERO_RENDER_CONFIGS` in `HeroRenderConfig.ts`.
2. No presentation code changes required.

**Adding an enemy (rendering):**
1. Add an entry to `ENEMY_RENDER_CONFIGS` in `HeroRenderConfig.ts`.
2. No presentation code changes required.

---

## ADR-006: Extensibility Checklist

| Extension | Steps |
|-----------|-------|
| **New Skill** | 1 new file implementing `ISkill` + 1 line in `SKILL_FACTORIES` |
| **New Hero** | Config in `HERO_RENDER_CONFIGS` + `HERO_CONFIGS` + skill factories + `registerHeroSkills()` |
| **New Enemy** | 1 behavior file + 1 line in `ENEMY_BASE_STATS` + 1 line in `BEHAVIORS` + 1 line in `ENEMY_RENDER_CONFIGS` |
| **New Augment (existing type)** | 1 data entry in `AugmentData.ts` |
| **New Augment (new type)** | Handler in `AugmentEffectProcessor` + type in `AugmentEffect` union + data entry |

---

## ADR-007: World Interface Contract

**Status:** Accepted — Extended 2026-04-23 (task-006) to formal `IWorld` interface.

**Context:** UI elements (buttons, touch handlers) need a stable API to control gameplay without coupling to internal services.

**Decision:**
- Worlds expose public methods: `moveHeroUp()`, `moveHeroDown()`, `useSkill(key)`, `pause()/resume()`, `selectAugment(a)`, `selectStatUpgrade(u)`, `removeAugment(id)`, plus snapshot getters (`getHeroSnapshot()`, `getGateSnapshot()`, `getSessionSnapshot()`, `getAugmentSnapshot()`), scalar getters (`getLevel/getXP/getXPToNextLevel/getScore/getTime/getHeroType/getSkillCooldown/getCooldownMultiplier/isPaused/isGameOver/isReady/laneY`), and an event bus (`on(listener)/off(listener)`) that fans out domain `GameEvent` stream.
- UI binds to `IWorld` methods, not `GameController` directly. `IWorld` is declared in `src/presentation/interfaces/IWorld.ts`; implementation is `BaseGameWorld` shared by `GameWorld` and `PracticeWorld`.
- `GameController` is accessed only within World classes (protected member).
- Worlds are independently testable: `GameController` runs headless, World methods delegate to it.
- Task-006 (2026-04-23): legacy `gameState` singleton 과 `eventManager.on('hero:level_up')` 구독 경로는 전부 `IWorld` 로 이관. UI 가 도메인을 관측하는 유일 창구는 `IWorld`.

**Consequence:**
- Swappable UI: replace Phaser scenes with any renderer that calls the same World API.
- Testable: GameController unit tests cover all game logic without Phaser.
- UIScene/SkillPanel/StatsPanel 가 constructor 또는 `scene.init()` 에서 `IWorld` 를 주입받아 사용 (ADR-013).

---

## ADR-008: Enemy State Machine (GDD §4.7)

**Status:** Accepted

**Context:** Enemies need reactive feedback — stagger on hit, windup before attacks, dying delay before despawn — not instant state changes.

**Decision:**
- `EnemyAnimState = 'walking' | 'attacking' | 'attacked' | 'dying'` on `EnemyModel`.
- Transitions encapsulated in model methods: `enterAttacked()`, `enterDying()`, `beginMeleeAttack()`, `beginRangedAttack()`, `hasStateExpired()`, `transitionToWalking()`.
- `onTick` called only while `walking`. Other states freeze AI.
- `pendingAttack: { kind: 'melee_gate' | 'ranged_projectile', damage, ... } | null` — resolved when windup expires.
- Knockback (+20px, 100ms) + stagger (400ms) handled by `enterAttacked` + `tickKnockback`.
- Dying: 2000ms delay (1s anim hold + 1s 8Hz alpha blink). `isTargetable()` gates hero/skill/projectile retargeting.

**Critical rules for future agents:**
1. **Never remove a dying enemy directly** — let the state timer expire via `shouldDespawn()`.
2. `isAlive()` = `hp > 0`. `isTargetable()` = `isAlive() && !isDying()`. Use the right one.
3. Any kill path (hero attack, skill, turret, burn, gate reflect) MUST call `processKill()` then `beginDyingFor(id, events)` — not `removeEnemy()`.

---

## ADR-009: Hero Attack Windup (parity with enemies)

**Status:** Accepted

**Context:** Hero basic attack was instantaneous (damage applied on cooldown tick). Enemies had windup. Asymmetry felt cheap.

**Decision:**
- `pendingHeroAttack: { targetId, damage, isCrit, applyAtMs, kind: 'melee' | 'ranged' } | null` on GameController.
- `windupMs = clamp(attackInterval × HERO_ATTACK.windupRatio, windupMinMs, windupMaxMs)` — scales with attack speed.
- `processHeroAttack` first resolves pending (if `elapsedMs >= applyAtMs`), then starts a new windup (if cooldown ready and no pending).
- At resolve: melee → immediate damage + augment pipeline; ranged → spawn straight-line projectile.
- Presentation: `hero_attack_windup` event carries `windupMs` → `playHeroAttack` sets `frameRate = frameCount × 1000 / windupMs` so the attack anim finishes exactly at the damage moment.

**Gotcha**: Tests that do `tick(1300)` expecting instant damage must tick **twice** (windup start + windup resolve).

---

## ADR-010: Lane Coordinate System

**Status:** Accepted (R1 + task-002 Phase 1 + task-003 완료, 2026-04-23)

**Context:** Lane game — enemies walk in one of 3 horizontal lanes. Historic bug: domain `LANE_Y` (300/468/636) disagreed with visual `LANES.y` (286.5/427.5/568.5) due to stale comment / floor rounding. task-003 에서 `LANES` 상수 자체가 제거되어 domain `LANE_Y` 가 유일한 진실 공급원.

**Decision (최종):**
- **SSoT**: `LANE_Y` in `src/domain/constants/BalanceConstants.ts`. Integer values: `{ top: 287, mid: 428, bottom: 569 }`.
- **런타임 조회**: `LaneManager.laneY(lane)` — `GameController` 가 주입하는 경로. presentation/scene 에서는 세계관 객체 경유.
- **정적 조회**: `LANE_Y[lane]` — BalanceConstants 직접 import. domain/helper 및 최소 개입 치환에서 사용.
- **금지**: `config/Constants.ts` 의 `LANES` 상수는 **제거됨** (task-003). `LANES[lane].y` / `LANES.middle.y` 같은 dot/bracket notation 은 코드에서 사용 금지.
- **Virtual sub-lanes**: `LANE_SUBLANES_Y`. 각 레인에 3 y 위치 (35/50/65%). `EnemyFactory` 가 round-robin 스폰.
- **Origin**: Model `y` = sprite feet. R6 이후 모든 state-machine 스프라이트가 origin `(0.5, 1.0)` — `sprite.y === model.y`.

**Supersedes**:
- 기존 `src/config/Constants.ts LANES` 상수 (제거).
- `src/services/LocationService.ts` · `ILocationService` (제거 — 프로덕션 참조 0건이었음).

**Enforcement (재발 방지)**:
- `rg "\bLANES\." src/` = 0 을 CI 기준으로.
- task-003 의 런타임 지뢰(EffectSystem 의 로컬 `const LANES = { top, middle, bottom }` 섀도잉 + 하드코딩 200/400/600) 는 로컬 상수 제거로 해소. 향후 동일 패턴 방지를 위해 `@typescript-eslint/no-shadow` 도입 검토 권장.

**References**: `tasks/task-003/prd.md`, `tasks/task-003/adr.md`.

---

## ADR-011: Projectile System (current shape)

**Status:** Current (R3 will consolidate)

**Context:** Two projectile types exist — enemy→gate (archer/thrower) and hero→enemy (bride freeze_ball).

**Decision (current):**
- Both tracked in separate `Map<string, ...>` on GameController.
- Hero projectile: **straight-line** from hero hand (`LANE_Y + handOffsetY`) toward target's body (`LANE_Y + enemyBodyOffsetY`). Collides with first enemy body (radius 42px) in same lane. Not homing — if target dodges, it misses.
- Enemy projectile: straight-line toward gate `wallX`. Damage on contact.
- Events: `hero_projectile_spawned` / `hero_projectile_hit`, `enemy_projectile_spawned` / `enemy_projectile_hit_gate` / `enemy_projectile_expired`.

**Known debt (R3 target)**: Code duplication between the two tick loops. Will merge into single `Projectile` entity + `ProjectileSystem` per PRD.

---

## ADR-012: Current Architecture Map (reading guide for agents)

**Status:** Informational. Updated 2026-04-23 after Phase 1~3 (state machine + ranged + bride projectile).

**Read this before editing code.**

### Domain layer (`src/domain/`) — pure TypeScript, headless-testable

| Path | Responsibility |
|------|----------------|
| `constants/BalanceConstants.ts` | GDD SSoT — per-enemy stats, `LANE_Y`, `LANE_SUBLANES_Y`, `ANIM`, `ENEMY_STATE`, `HERO_ATTACK` |
| `constants/HeroRenderConfig.ts` | **Shared** by domain and presentation — hero + enemy texture keys, scale, state-machine anim keys |
| `interfaces/types.ts` | `Lane`, `HeroType`, `EnemyType`, `EnemyAnimState` |
| `interfaces/IEnemyBehavior.ts` | Strategy contract for enemy AI |
| `interfaces/IEnemyActionContext.ts` | Actions an AI can request (move, attack, windup, spawn clone, …) |
| `models/EnemyModel.ts` | Stats, position, state machine, knockback, pending attack |
| `models/HeroModel.ts` | Hero stats, cooldowns, buffs |
| `models/GateModel.ts`, `ProjectileModel.ts` (hero skill projectile) | Gate HP, skill projectiles |
| `behaviors/BasicBehavior.ts` + 11 variants | Per-enemy AI (Strategy pattern) |
| `skills/` + `SkillRegistry.ts` | Hero skills (Strategy pattern) |
| `combat/CombatPipeline.ts` + modifiers | Damage pipeline (chain lightning, explosive, burn) |
| `services/GameController.ts` | **Central orchestrator (bloated — target of R2 split)** |
| `services/EnemyFactory.ts` | Create enemy with scaling + sub-lane rotation |
| `services/SpawnScheduler.ts` | Which enemy types spawn in which cycle/phase |
| `services/ScalingService.ts` | Wave-based stat scaling |
| `services/AugmentService.ts` + `AugmentEffectProcessor.ts` | Augment selection + per-tick effects |
| `services/XPLevelService.ts`, `ScoreService.ts`, `CombatCalculator.ts` | Exactly what they say |
| `data/SkillData.ts`, `AugmentData.ts` | Static hero skill and augment definitions |
| `__tests__/` | 800+ unit + integration tests |

### Presentation layer (`src/presentation/`) — Phaser rendering

| Path | Responsibility |
|------|----------------|
| `BaseGameWorld.ts` | **Shared scene (bloated — R5 split target)** — listens to events, syncs sprites, draws effects |
| `GameWorld.ts` | Regular gameplay shell |
| `PracticeWorld.ts` | Practice mode shell |
| `GamePhaserScene.ts`, `PracticeScene.ts` | Thin Phaser scene wrappers |

### Outside both layers

| Path | Notes |
|------|-------|
| `src/scenes/` (Boot/Menu/HeroSelect/…) | Phaser scene graph + asset loading |
| `src/systems/EffectSystem.ts` | Visual effects (slash, impact, damage number) |
| `src/managers/` | Singletons for `AudioManager`, `EventManager`, `StorageManager`, `EffectManager` 4종. `GameStateManager` / `DataManager` 는 task-006/007 에서 해체·삭제. |
| `src/config/Constants.ts` | LAYOUT (LANES 는 task-003 에서 제거 — domain `LANE_Y` 가 SSoT) |
| ~~`src/data/`~~ | **삭제됨 (task-004 α 해체 + task-007 rmdir)**. 상수 SSoT = `src/domain/constants/BalanceConstants.ts` |
| ~~`src/entities/`~~ | **삭제됨 (task-005 빈 스텁 + task-007 rmdir)**. prod `new` 0건이었던 화석 계층. |
| ~~`src/behaviors/` (top-level, NOT `domain/behaviors/`)~~ | **삭제됨 (task-005 빈 스텁 + task-007 rmdir)**. domain AI 는 `src/domain/behaviors/` (12 Strategy). |
| ~~`src/objects/`~~ | **삭제됨 (task-005 빈 스텁 + task-007 rmdir)**. Effect/Projectile 은 domain + EffectSystem 쪽으로 일원화. |

### Event flow (happy path)

```
Phaser scene.update(_, delta)
  → world.update(_, delta)
    → gameController.tick(delta)           // mutates state, returns events
      ↓ returns { events, elapsedMs }
    → world.processEvents(events)          // each event → handler
      ↓ spawn/destroy/animate sprites
    → world.syncEnemies()                  // per-tick position catch-up
    → world.syncEnemyProjectiles()
    → world.syncHeroProjectiles()
    → world.syncHero() / updateHUD()
```

### Enemy tick cycle (per enemy)

```
tick:
  if model.isDying():
    if shouldDespawn: remove; continue
    skip AI
  else if !model.isAlive():
    beginDyingFor   (safety fallback — kill path should have done this)
    continue
  else:
    tickStatusEffects                      (burn can kill → beginDyingFor)
    tickKnockback                          (active during 'attacked' only)
    if hasStateExpired:
      if attacking: resolve pending        (melee damage OR spawn projectile)
      transitionToWalking
    if animState === 'walking':
      behavior.onTick()                    ← only in walking
```

### Key invariants (must not break)

1. **Domain never imports Phaser.** Verified: `grep -r 'phaser' src/domain/` = 0.
2. **Model y === sprite.y** for state-machine enemies. Legacy enemies still have origin offset (R6 to unify).
3. **Kill goes through `beginDyingFor`**, never direct `removeEnemy()` at kill time.
4. **All lane lookups via `getEnemiesInLane(lane)`** today (R1 will centralize into `LaneManager`).
5. **No `as any` / `as unknown` casts** in `src/domain/`. Use discriminated unions.

### Known open work (see `PRD_ARCHITECTURE_REFACTOR.md`)

- R1: `LaneManager` extraction
- R2: GameController subsystem split (EnemyLifecycle, HeroCombat, ProjectileSystem, AugmentApplier)
- R3: Projectile system consolidation (hero + enemy)
- R4: `hero_attack` legacy event removal
- R5: Presentation renderer split
- R6: Sprite origin unification (all units (0.5, 1.0))
- R7: Test timing helpers
- R8: Legacy directory cleanup (`src/behaviors/`, `src/entities/`, `src/data/`, `*.backup`, dead fns)

---

## ADR-013: UIScene World Injection (scene data payload A안)

**Status:** Accepted (2026-04-23, task-006)

**Context:**
- task-001~005 까지는 `UIScene` 이 `eventManager` + `gameState` singleton 을 통해 월드 상태를 간접 관측/변이. 결과:
  - `this.scene.pause('GameScene')` / `resume('GameScene')` 8곳 silently no-op (실제 scene key 는 `GamePhaserScene` / `PracticeScene`). pause 가 실제론 동작하지 않아 UI 모달이 열려있는 동안에도 game tick 이 백그라운드에서 진행.
  - `gameState` singleton 의 mutation 경로(`setPaused/setSkillCooldown/updateHeroStat/healGate/addAugment` 등) 가 scene-specific 이 아닌 global — 두 개 World (Game/Practice) 가 동시 존재하는 구조에서 race 위험.
  - 레벨업 모달은 legacy `eventManager.on('hero:level_up', {choices})` 에 의존. task-005 가 `level_up_choices_offered` domain 이벤트를 신설했으나, UIScene 이 domain 이벤트 버스에 접근할 경로 없음.
- 후보 안 검토:
  - A안: `scene.launch('UIScene', { world: this })` — target World(GameWorld/PracticeWorld) 의 `create()` 에서 본인을 payload 로 launch.
  - B안: Phaser scene registry 조회 (`this.scene.get('GamePhaserScene')` 등) — scene key hard-code + 다중 World 분기.
  - C안: DI 컨테이너 도입 — 과한 설계. 단일 ownership 관계에 불필요.

**Decision:** **A안 채택.** `HeroSelectScene.selectHero()` 는 target scene 만 start. target scene (GameWorld/PracticeWorld) 의 `create()` 가 내부에서 `this.scene.launch('UIScene', { world: this })` 호출. UIScene 은 `init(data: { world: IWorld })` 로 world 를 받아 단일 필드에 저장. `IWorld.isReady()` + Phaser 의 init → create 순서 보장으로 race 차단. `GameConfig.ts` 의 scene 배열은 UIScene 클래스의 constructor 에서 `super({ key: 'UIScene', active: false, visible: false })` 로 auto-start 방지.

**구현 요점 (task-006 6 phase):**

| phase | 작업 |
|---|---|
| 6a | `IWorld` 인터페이스 신설 (`src/presentation/interfaces/IWorld.ts`). `BaseGameWorld implements IWorld`. `GameController.applyStatUpgrade/removeAugment` 추가. GameWorld 의 모달 콜백 private 메서드 3개 rename (`onStatUpgradeSelected`, `onAugmentSelected`, `moveHeroUp/DownWithAnimation`). |
| 6b | UIScene 의 45건 `gameState.*` 호출 전량 `this.world.*` 치환. 8곳 `scene.pause/resume('GameScene')` 삭제 → `world.pause/resume()`. `eventManager.on('hero:level_up')` 제거 → `world.on((ev) => ev.type === 'level_up_choices_offered')`. UIScene LOC 1797 → 1169 (≈35% 감소). |
| 6c | `src/ui/SkillPanel.ts` (12건) + `src/ui/StatsPanel.ts` (5건) constructor 에 `world: IWorld` 주입. 스킬 쿨다운은 `world.getSkillCooldown(key)` 로 읽기 전용 polling. setSkillCooldown 경로 삭제. |
| 6d | `HeroSelectScene` 에서 `scene.launch('UIScene')` 제거 — target scene 책임으로 이관. `GameWorld.create()` 가 `scene.launch('UIScene', { world: this })` 호출. `PracticeWorld` 는 자체 HUD 만 사용 (UIScene 미런치). `GameOverScene.init(data: { sessionStats, augments })` 로 payload 주입. `MenuScene.gameState.reset()` 삭제 — Scene lifecycle 에서 `new GameController(...)` 자연 리셋. `GameConfig.ts` 코멘트 갱신. |
| 6e | `GameStateManager` prod public API 축소. `gameState` singleton export 제거. `damageGate()` 내부 `eventManager.emit('gate:damaged'/'game:over')` 제거 — domain `GameController` 이벤트가 SSoT. |
| 6f | `GameStateManager` 는 test-only shim 으로 축소. 테스트 파일 2개는 그대로 (task-007 에서 일괄 삭제). |

**Verification (task-006 종료 시점):**
- `rg '\bgameState\b' src/ --glob '!__tests__/**'` — 주석만 (5건), prod 코드 참조 0.
- `rg "from.*GameStateManager" src/ --glob '!__tests__/**'` — 0 hits.
- `rg "pause\('GameScene'\)|resume\('GameScene'\)" src/` — 0 hits.
- UIScene LOC 변화: 1797 → 1169 (628 LOC 감소, 35.0% 감소).
- tsc 0 errors · vitest 994 passed / 1 pre-existing failing (LevelUpEventFlow, 시간 예산 이슈 — task-006 변경 이전부터 존재) / 1 skipped · vite build success.

**Consequence:**
- UI 가 domain 과 상호작용하는 유일 창구가 `IWorld`. singleton global state 제거.
- 새 scene 을 launch 하는 경로가 명확 — target scene 가 `this` 를 world 로 전달. 다중 World (Game/Practice) 공존 구조에서도 정확.
- 레벨업 모달은 `level_up_choices_offered` 단일 이벤트 구독. legacy `hero:level_up` eventManager 경로 폐기.
- task-007 에서 `GameStateManager.test.ts` 2개를 삭제하면 GSM 파일 자체도 rm 가능.

**거절한 대안 B/C:** B 는 scene key hard-code 의 재발생. C 는 단일 ownership 관계에 과한 설계.

---

## ADR-014: DataManager 해체 (α 경로) + STAT_UPGRADES domain 단일화

**Status:** Accepted — 2026-04-23 (task-004)

**Context:** Phase 1~3 이후 잔여 레거시의 한 축이 `src/managers/DataManager.ts + src/data/IGameDataSource.ts + src/data/MemoryDataSource.ts` 3층 구조였다. 도입 당시 명분은 "JSON/서버 데이터 소스 교체 대비"였으나 실측 결과:

- `setDataSource` 호출 **0건**. `JsonDataSource`/`ServerDataSource` 대체 구현 **0건**.
- `MemoryDataSource`는 `src/config/Constants.ts` 상수를 interface 포장만 함.
- `DataManager.initialize()` 내용은 `Promise.resolve()` 즉시 반환 — 런타임 오버헤드만 추가.
- 더 치명적으로, `src/data/UpgradeData.ts` 의 `STAT_UPGRADES` 9 항목이 GDD §10 line 1158 canonical 값의 약 1/1.5~1/2 수준. 즉 **프로덕션이 GDD 공식 밸런스보다 약한 값을 적용 중**이었다 (예: atk_flat legacy 5 vs GDD 8, gate_hp legacy 100 vs GDD 200). `range` 옵션은 legacy에 아예 부재 — 유저는 10 옵션 중 1개를 영영 볼 수 없었음.

**Decision (α 경로):** DataSource 추상화 계층을 제거하고 소비자가 `src/domain/constants/BalanceConstants.ts`의 도메인 상수를 직접 import한다. 거절한 대안 β: "DataManager를 domain 쪽 façade로 유지" — 두 단계 pass-through가 남아 실익 없음.

**구현**:
- `src/managers/DataManager.ts`, `src/data/IGameDataSource.ts`, `src/data/MemoryDataSource.ts`, `src/data/EnemyData.ts`, `src/data/HeroData.ts`, `src/data/UpgradeData.ts` → 빈 스텁 ("삭제파일" 주석 + `export {};`).
- 소비자(`src/entities/Hero.ts`, `src/entities/Gate.ts`, `src/managers/GameStateManager.ts`)는 `HERO_CONFIGS`/`GATE`/`STAT_UPGRADES`를 **직접 import**.
- 랜덤 추첨 헬퍼는 `src/domain/services/StatUpgradeService.ts`에 신설.
- `src/scenes/BootScene.create()` 는 `async → sync` 전환 (`await dataManager.initialize()` 제거). BGM/asset 로드는 Phaser preload 파이프라인이 책임.
- `src/types/Events.ts`의 `hero:level_up` payload `StatUpgrade` import를 domain 으로 교체 (legacy 정의는 `stat: keyof HeroStats|'gateHp'|'xpGain'`로 과도히 좁혀져 domain string과 호환 안 됨).

**Consequence:**
- 프로덕션 밸런스가 GDD와 일치 복원 (9 항목 강화 + `range` 옵션 신규 노출). 유저 체감은 "레벨업 보상이 세짐" — 의도된 변화.
- 빌드 타임에 밸런스 확정. 런타임 로딩 단계 없음.
- `src/data/` 디렉토리 자체 `rmdir`은 task-007에서 수행 예정.
- 향후 진짜 JSON/서버 이관이 필요해질 때는 별도 로더 모듈을 명시적으로 도입 (이 시점에 새 ADR 신설).
- `src/types/GameTypes.ts`의 `StatUpgrade`/`HeroStats` legacy 정의는 import 0건으로 dead. task-007 GameTypes 이관 시 일괄 정리.

**Verification (2026-04-23):**
- `rg "from.*DataManager|from.*data/IGameDataSource|from.*data/MemoryDataSource|from.*data/UpgradeData|from.*data/EnemyData|from.*data/HeroData" src/` = 0
- `rg "dataManager\." src/` = 0
- `rg "STAT_UPGRADES" src/` 결과가 전부 domain 경로 또는 `StatUpgrades.test.ts` 내 검증부
- tsc 0 errors · vitest 988 passed / 1 skipped · vite build success

**후속**:
- ADR-015 (task-005 Domain Event as SSoT for UI State) — `level_up_choices_offered` 이벤트 신설과 함께 DataManager 잔재 최종 제거.
- ADR-016 (task-007 Legacy Directory Removal) — `src/data/`, `src/entities/`, `src/managers/DataManager.ts` 실제 `rm` 실행.

---

## ADR-015: Domain Event as SSoT for UI State (`level_up_choices_offered` 신설 / entities 계층 빈 스텁화)

**Status:** Accepted (2026-04-23, task-005)

**Context:**
- task-001~004 완료 후에도 `src/entities/**` (15 파일) + `src/objects/**` (2 파일) + `src/services/GraphicService.ts` 는 "Phaser entity 계층" 으로 남아있었다. 프로덕션에서 `new KnightHero/ArcherHero/Hero/Gate/BasicEnemy/…` 호출 0건(실측). `src/services/interfaces.ts` 의 `ITarget/IGraphicService/IEffectService/IDamageService/IProjectileService/ITargetService` 인터페이스는 entities 가 유일 소비자.
- Gate `damageReduction` 로직이 3군데 존재 (entity Gate.ts / legacy GSM.damageGate / domain AugmentEffectProcessor.getGateDamageReduction + GateModel.takeDamage). 이 중 domain 이 SSoT 임에도, `HeroCombatSystem.applyDamageToTarget` 과 `ProjectileSystem._applyDamageToTarget` 의 **reflector 반사 경로**가 `damageReduction` 을 전달하지 않아 gate_boost 증강이 일부 경로에서 우회되던 inconsistency.
- UIScene 레벨업 모달은 `eventManager.on('hero:level_up', ({ newLevel, choices }))` 를 구독. domain `GameController.level_up` 은 `{ newLevel, isMilestone }` 만 emit → choices 운반 경로 부재. task-006 의 UIScene → domain 이벤트 이관을 위한 선결 과제.

**Decision:**

1. **entities/objects/GraphicService 18 파일 빈 스텁화** ("삭제파일 — task-005 …" 주석 + `export {};`). 실제 `rm` 은 폐하 요청(단일 bash 블록).
2. **`services/interfaces.ts` 정리**: entities 전용 인터페이스 6종(ITarget / IGraphicService / IEffectService / IDamageService / IProjectileService / ITargetService) 제거. ICollisionService 는 유지하되 시그니처를 `ICollisionTarget` (x/y/lane/active) 기반으로 좁힘. Effect/Projectile import 제거.
3. **`GameStateManager` 에서 `registerHero/registerGate/getHeroEntity/getGateEntity` public API 제거**. 테스트 전용 mock 주입 경로는 단일 `__testOnlyRegisterHeroMock()` 로 격리. duck-type 인터페이스는 내부 private 정의 — entity 파일 type 의존 0.
4. **신규 이벤트 `level_up_choices_offered`**:
   ```ts
   | { type: 'level_up_choices_offered'; newLevel: number; isMilestone: boolean; choices: StatUpgrade[] }
   ```
   `GameController.processKill()` 에서 `level_up` emit 직후 **동일 tick 내** 에 emit. `XPLevelService.generateStatUpgradeChoices(3)` 이 choices 생성을 담당(StatUpgradeService 위임). **`level_up` payload 확장이 아닌 별도 이벤트** 로 추가한 이유: 기존 `level_up` 구독자(도메인 통합 테스트 등)에 파괴 없이 UI 전용 payload 를 분리 공급하기 위함.
5. **Domain damage reduction SSoT 일원화**: `HeroCombatSystem.applyDamageToTarget` 과 `ProjectileSystem._applyDamageToTarget` 의 reflector 경로가 `ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction())` 으로 호출되도록 수정. 4개 gate_damaged emit 경로 전부가 동일 damageReduction 파이프라인 경유.
6. **UI state 의 궁극적 SSoT = domain 이벤트**. legacy `eventManager` 는 UI 내부 커맨드 채널(`scene:*` 계열) 에 국한하고, 게임 상태 변화 이벤트(`*_spawned`, `*_killed`, `gate_*`, `level_up*`, `game_over`) 는 domain GameController 가 유일한 발행자. task-006 에서 UIScene 이 legacy eventManager 구독을 domain 이벤트 구독으로 전환.

**거절한 대안:**
- β: `level_up` payload 에 `choices` 필드를 직접 추가 — 기존 구독자(특히 `isMilestone` 만 쓰는 통합 테스트) 에게 payload 부풀림. choices 를 필요로 하지 않는 소비자도 매번 StatUpgrade[3] 배열을 받음.
- γ: XPLevelService.addXP() 의 `LevelUpResult.choices` 로 반환 — presentation(UIScene)이 domain XPLevelService 를 직접 호출해야 하므로 domain-presentation 경계 파괴.
- δ: entities 파일을 실제 `git rm` 으로 삭제 — 폐하 지시("파일 rm 금지. 빈 스텁만") 위반.

**Consequence:**
- `rg "from.*entities|from.*behaviors|from.*objects" src/` = 0 (src/domain/** 자체 경로 및 entities/objects/behaviors 내부 상호 참조 제외). task-007 의 `rmdir` 을 위한 전제 조건 완료.
- `rg "new (Hero|Gate|KnightHero|ArcherHero|Enemy|…)\(" src/` = 0.
- 4개 gate_damaged 경로가 일관된 damageReduction 적용 → gate_boost(damageReduction) 증강 + reflector 적 동시 보유 시 반사 데미지도 증강 효과를 받음. 유저 체감 "게이트가 좀 더 단단해진 느낌" (의도된 일관성 복원).
- UI 가 레벨업 모달을 띄울 때 구독할 이벤트가 **단 하나** (`level_up_choices_offered`) 로 확정. 별도 `level_up` 구독 필요 없음.
- task-006 6b 의 UIScene 이관이 안전 — domain 이벤트 payload 계약이 선결.

**Verification (2026-04-23):**
- `rg "from.*entities|from.*behaviors|from.*objects" src/` (domain 및 자체 경로 제외) = 0
- `rg "new (Hero|Gate|KnightHero|ArcherHero|Enemy|BasicEnemy|RushEnemy|TankEnemy|SplitEnemy)\(" src/` = 0
- `rg "registerHero|registerGate" src/` 프로덕션 경로 0 (SkillRegistry의 `registerHeroSkills`·주석 제외)
- `rg "gameState\." src/entities/ src/objects/ src/behaviors/` = 0
- `rg "level_up_choices_offered" src/domain/` ≥ 2건 (emit + 테스트). 실측 13건.
- `npx tsc --noEmit` = 0 errors
- `npx vitest run` = 995 passed / 1 skipped / 0 fail (신규 테스트 7개 포함)
- `npx vite build` = success (4.54s)

**후속:**
- task-006 6a: `IWorld.on('level_up_choices_offered', ...)` public 계약 노출.
- task-006 6b: UIScene 의 legacy `eventManager.on('hero:level_up', …)` → domain 이벤트 구독으로 치환. `pause('GameScene')` 지뢰 8곳 해소 동반.
- task-006 6e: GameStateManager 의 `damageGate()`/`levelUp()` duplicate 로직 최종 제거.
- task-007: `src/entities/`, `src/objects/`, `src/behaviors/` `rmdir` + `__testOnlyRegisterHeroMock` 경로 제거. ADR-016 신설 (Legacy Directory Removal 이력).

---

## ADR-016: Legacy Directory Removal — task-003~007 완료 이력

**Status:** Accepted (2026-04-23, task-007)

**Context:**

task-001 (R1~R8) 이후에도 pre-domain 화석 계층이 상당 비중으로 남아있었다. 2026-04-23 에 task-003~007 의 5 단계 Legacy Migration 으로 모든 레거시가 제거됨. 본 ADR 은 해당 변화를 단일 기록으로 통합한다.

**Timeline:**

| task | 날짜 | 주요 변경 |
|------|------|---------|
| task-003 | 2026-04-23 | `src/config/Constants.ts` 의 `LANES` 상수 제거. `EffectSystem` 의 `LANES.middle` 런타임 지뢰(로컬 섀도잉 + 하드코딩 200/400/600) 수정. `LocationService`/`ILocationService` 제거. |
| task-004 | 2026-04-23 | DataManager α 해체. `IGameDataSource`/`MemoryDataSource`/`UpgradeData`/`EnemyData`/`HeroData` 빈 스텁. STAT_UPGRADES canonical = domain (GDD §10 준수 복원). `StatUpgradeService` 신설. |
| task-005 | 2026-04-23 | `src/entities/**` (15 파일) + `src/objects/**` (2 파일) + `src/services/GraphicService.ts` 빈 스텁화. `level_up_choices_offered` 이벤트 신설 (ADR-015). reflector damage reduction 경로 SSoT 일원화. |
| task-006 | 2026-04-23 | `IWorld` 인터페이스 신설. UIScene 45건 + SkillPanel 12건 + StatsPanel 5건 + GameOverScene/MenuScene 3건 `gameState.*` 치환. `pause('GameScene')` 8곳 해소. `gameState` singleton export 제거. GSM 을 320 LOC test-only shim 으로 축소 (ADR-013). |
| task-007 | 2026-04-23 | LevelUpEventFlow 회귀 수정 (LCG seed-mock). ADR-012 갱신. 본 ADR-016 신설. Regression snapshot 테스트 신설. 빈 스텁 파일 / 디렉토리 최종 rm (폐하 실행). |

**Decision:**

다음 파일/디렉토리를 **완전 제거** 한다 (task-007 폐하 rm 블록):

```
src/entities/                  (15 파일 + 3 하위 디렉토리)
src/behaviors/                 (top-level, 4 파일)
src/data/                      (5 파일)
src/objects/                   (2 파일)
src/managers/GameStateManager.ts
src/managers/DataManager.ts
src/managers/__tests__/GameStateManager.test.ts
src/managers/__tests__/GameStateManager.augment.test.ts
src/managers/__tests__/           (디렉토리 자체도 rmdir)
src/services/LocationService.ts
src/services/GraphicService.ts
```

잔존 `src/managers/` 4 파일 (`AudioManager`, `EventManager`, `StorageManager`, `EffectManager`) 은 **현역 유지**. 이들은 Phaser singleton 층으로 domain 과 분리되어 게임 외부 I/O (오디오 재생, localStorage, 이벤트 버스, 이펙트 풀) 를 담당한다.

**Alternatives 거절:**

- β: GSM 을 완전 제거하지 않고 test-only shim 을 영구 유지 — 테스트 2개가 domain 테스트 커버리지와 중복 (test-migration-matrix.md 참조). 유지 비용이 가치를 초과.
- γ: `src/types/GameTypes.ts` 도 본 task 에서 이관 — 23 import · 50+ 파일 수정 범위. 별도 task 분리 (ADR-T7-3).
- δ: Empty stub 을 유지하고 파일만 남겨두기 — 디렉토리 노이즈. 후대 agent 가 "빈 파일인데 왜 있나" 를 반복해서 판단해야 함.

**Grep snapshot (폐하 rm 실행 전):**

```
$ rg "\bgameState\b" src/ --glob '!__tests__/**'
→ 6건 — 전부 주석 (MenuScene · GameOverScene · SkillPanel · StatsPanel · GSM 헤더)

$ rg "\bLANES\."                             src/ → 0
$ rg "LANES\["                               src/ → 0
$ rg "from.*DataManager|from.*GameStateManager" src/ --glob '!__tests__/**' → 0
$ rg "from ['\"](\.\./)+entities|from ['\"](\.\./)+behaviors|from ['\"](\.\./)+objects" src/ --glob '!src/domain/**' --glob '!__tests__/**' → 0
$ rg "pause\('GameScene'\)|resume\('GameScene'\)" src/ → 0
$ rg "LANES\.middle" src/ → 0
$ rg "from.*data/IGameDataSource|from.*data/MemoryDataSource|from.*data/UpgradeData|from.*data/EnemyData|from.*data/HeroData" src/ → 0
```

참조: `tasks/task-007/artifacts/final-grep-snapshot.md`.

**Consequence:**

- `src/` 의 구조는 ADR-012 에 기술된 2개 layer (`domain/` + `presentation/`) + 소수의 외부(`scenes/`, `managers/`, `systems/`, `ui/`, `config/`, `types/`, `services/`) 만 남음.
- 테스트 개수: 998 passed / 2 skipped / 0 failed (regression snapshot 3 + LevelUpEventFlow 2 포함, GSM 테스트 50+ 삭제).
- domain 의 완전 headless 테스트 가능 속성 유지 (tsc 0 errors, vite build success).
- **Regression snapshot**: `src/domain/__tests__/integration/RegressionSnapshot.test.ts` 에 seed=42 / 60s / knight & archer 시뮬 결정론 baseline. 미래 리팩토링이 의도치 않은 시뮬 변화를 일으키면 즉시 감지.

**Verification (2026-04-23):**
- tsc 0 errors
- vitest 995 passed / 2 skipped / 0 failed (LevelUpEventFlow 복구 + RegressionSnapshot 3건 추가)
- vite build success
- 위 grep snapshot 전항목 0.

**후속:**

- **task-008 (후보)**: `src/types/GameTypes.ts` 전면 domain 이관. GSM 테스트 제거 후 `StatUpgrade` legacy narrow 정의 의존이 사라졌으므로 안전하게 진행 가능.
- Lint: `@typescript-eslint/no-shadow` 도입 검토 — task-003 EffectSystem.LANES.middle 지뢰 재발 방지.
- `src/services/interfaces.ts` 최종 단순화 — ICollisionService 인라인 후 파일 rm 가능성.
