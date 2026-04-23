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

**Status:** Accepted

**Context:** UI elements (buttons, touch handlers) need a stable API to control gameplay without coupling to internal services.

**Decision:**
- Worlds expose public methods: `moveHeroUp()`, `moveHeroDown()`, `tryUseSkill(key)`, pause/resume (via `isPaused` flag).
- UI binds to World methods, not `GameController` directly.
- `GameController` is accessed only within World classes (protected member).
- Worlds are independently testable: `GameController` runs headless, World methods delegate to it.

**Consequence:**
- Swappable UI: replace Phaser scenes with any renderer that calls the same World API.
- Testable: GameController unit tests cover all game logic without Phaser.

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

**Status:** Current (to be evolved by PRD_ARCHITECTURE_REFACTOR R1)

**Context:** Lane game — enemies walk in one of 3 horizontal lanes. Previous bug: domain `LANE_Y` (300/468/636) disagreed with visual `LANES.y` (286.5/427.5/568.5) due to stale comment / floor rounding.

**Decision:**
- `LANE_Y` in `domain/constants/BalanceConstants.ts` is the **single source of truth**. Integer values: `{ top: 287, mid: 428, bottom: 569 }`.
- `config/Constants.ts LANES` is overridden to match (no computed formula).
- **Virtual sub-lanes** `LANE_SUBLANES_Y`: each lane has 3 y positions (35/50/65% from lane bottom). `EnemyFactory` round-robins spawns across them so enemies don't stack visually.
- Model `y` = sprite "feet" position. State-machine sprites use origin `(0.5, 1.0)` so `sprite.y === model.y`. Legacy sprites use `(0.5, 0.75)` — to be unified by R6.

**Known debt (R1 target)**: Lane access (`getEnemiesInLane`, `enemiesByLane`, `updateEnemyLane`, `pickSpawnY`) is scattered across `GameController` and `EnemyFactory`. Will be unified by `LaneManager` per `PRD_ARCHITECTURE_REFACTOR.md`.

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
| `src/managers/` | Singletons for audio/event bus/storage/data |
| `src/config/Constants.ts` | LAYOUT + LANES (**keep in sync with domain LANE_Y**) |
| `src/data/` **[legacy — R8]** | Pre-domain data module. Still referenced by `managers/DataManager.ts`. |
| `src/entities/` **[legacy — R8]** | Pre-domain entity classes. Still referenced by `managers/GameStateManager.ts`. |
| `src/behaviors/` (top-level, NOT `domain/behaviors/`) **[legacy — R8]** | Pre-domain hero/AI placeholder. |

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
