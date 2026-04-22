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
