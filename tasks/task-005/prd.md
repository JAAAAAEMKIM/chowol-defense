# Task-005 — src/entities/ + src/behaviors/ + src/objects/ 빈 스텁화 + 역참조 이벤트 재배선 + `level_up_choices_offered` 이벤트 신설

- **상태**: ✅ 완료 (2026-04-23)
- **실행**: 2026-04-23 단일 세션 (task-003 / task-004 완료 직후)
- **상위 계획**: `.omc/plans/task-003-plan-v2.md` §task-005
- **선행 task**: task-003 (LANES 전수 제거) · task-004 (DataManager α + STAT_UPGRADES domain)

---

## 1. 배경

task-001(R1~R8) + task-002(Phase 1) + task-003 + task-004 까지의 리팩토링으로 `src/domain/**` 은 완전한 게임 시뮬레이션 계층(800+ 테스트 보호), `src/presentation/**` 은 Phaser 렌더링 전담 계층이 되었다. 그러나 **Phaser 엔티티 계층 (`src/entities/`, `src/behaviors/`, `src/objects/`)** 은 과거 아키텍처의 화석으로 남아있다:

### 실측 사실

- `new KnightHero / new ArcherHero / new Hero / new Gate / new BasicEnemy / new RushEnemy / new TankEnemy / new SplitEnemy / new Enemy` 프로덕션 참조 **0건** (scenes 빈 스텁화로 dead path 확정).
- `src/services/interfaces.ts` 의 `ITarget / IGraphicService / IEffectService / IDamageService / IProjectileService / ITargetService` 는 오직 `src/entities/**` 에서만 사용 → entities 삭제 시 전부 고아.
- `new GraphicService` 프로덕션 참조 **0건**.
- `src/entities/Gate.ts:58-70` 의 damage reduction 로직이 `src/managers/GameStateManager.damageGate():327-360` 과 중복된 상태 (둘 다 dead 경로지만 테스트가 간접 의존).
- `src/entities/enemies/Enemy.ts:112-114` 의 `gameState.addXP/addScore/recordKill` 은 `GameController.processKill()` 이 이미 `enemy_killed` 이벤트 payload 로 `{ xp, score }` 를 emit 중이라 중복.

### UI 레벨업 payload 불일치

UIScene.ts 의 레벨업 모달은 legacy `eventManager.on('hero:level_up', ({ newLevel, choices }))` 를 구독한다. 그러나 domain `GameController` 의 `level_up` 이벤트는 `{ newLevel, isMilestone }` 만 emit 하고 `choices` 는 없다. task-006 이 UIScene 을 domain 이벤트로 완전 이관하려면 domain 쪽에 **choices payload 를 제공하는 이벤트가 먼저 필요**하다.

## 2. 선결 확정

- **파일 rm 금지** (폐하 지시 재확인). 빈 스텁만, 실제 `rm` 은 폐하 요청 리스트로 단일 bash 블록 전달.
- **damage reduction SSoT = domain**. GateModel.takeDamage(amount, damageReduction?) + AugmentEffectProcessor.getGateDamageReduction() + GateBoostHandler.getPassiveStateDelta 의 3중 구조가 이미 존재. task-005 는 이 파이프라인이 **모든 gate_damaged 경로에서 일관적으로 동작**함을 보장한다.
- **ADR-015 신설**: Domain Event as SSoT for UI State. `level_up_choices_offered` 이벤트 근거 및 eventManager scope 지침 확정.

## 3. 스코프

### A. 역참조 이벤트 재배선 (파일 빈 스텁화 이전)

1. **Enemy/Gate → gameState 역참조 경로는 entity 파일 자체 빈 스텁화로 소멸** — XP/score/kill count 는 `GameController.processKill()` → `enemy_killed` payload(xp, score) 로 이관 완료. Gate 파괴는 `game_over` 이벤트로 이관 완료.

2. **Gate damage reduction domain 이관 정규화** — domain 측 `GateModel.takeDamage(amount, damageReduction?)` 가 이미 존재하나, `HeroCombatSystem.applyDamageToTarget` 과 `ProjectileSystem._applyDamageToTarget` 의 **reflector 반사 경로**가 `ctx.gate.takeDamage(damage)` 만 호출하여 damage reduction 미적용. task-005 에서 양쪽 경로 모두 `ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction())` 로 통일.
   - 이로써 4개 gate_damaged 경로(EnemyLifecycleSystem `_applyGateDamage` / ProjectileSystem `tickEnemy` / HeroCombatSystem reflect / ProjectileSystem reflect) 가 전부 동일 damageReduction SSoT 를 경유.
   - 자세한 전/후 로직 비교: `artifacts/damage-reduction-migration.md`.

### B. `level_up_choices_offered` 이벤트 신설 (ADR-015 핵심)

1. **`XPLevelService.generateStatUpgradeChoices(count=3)` 추가** — `getRandomStatUpgrades(count)` 파사드. StatUpgradeService 가 이미 task-004 에서 domain 으로 이관됨.
2. **`GameEvent` discriminated union 확장** — 신규 variant:
   ```ts
   | { type: 'level_up_choices_offered'; newLevel: number; isMilestone: boolean; choices: StatUpgrade[] }
   ```
3. **`GameController.processKill()` 내부에서 `level_up` emit 직후 동일 tick 에 `level_up_choices_offered` emit**. 기존 `level_up` 이벤트의 payload 를 확장하지 않고 **별도 이벤트로 신설**한 이유: UIScene 이 아직 domain `level_up` 을 구독하지 않으므로 기존 소비자에게 깨뜨릴 변화 없이 새 이벤트만 추가 가능 (덜 파괴적).

### C. 파일 빈 스텁화

다음 18 파일을 "삭제파일 — task-005 …" 주석 + `export {};` 로 비움:

- `src/entities/Entity.ts` / `Attack.ts` / `Hero.ts` / `Gate.ts`
- `src/entities/enemies/Enemy.ts` / `BasicEnemy.ts` / `RushEnemy.ts` / `TankEnemy.ts` / `SplitEnemy.ts`
- `src/entities/heroes/KnightHero.ts` / `ArcherHero.ts` / `index.ts`
- `src/entities/skills/Skill.ts` / `KnightSkills.ts` / `ArcherSkills.ts`
- `src/objects/Effect.ts` / `Projectile.ts`
- `src/services/GraphicService.ts`

(`src/behaviors/` 의 4 파일은 task-003 시점에 이미 빈 스텁 + rmdir 완료 상태. 실측 재확인됨.)

### D. services/interfaces.ts 정리

- entities 가 유일한 소비자였던 **ITarget / IGraphicService / IEffectService / IDamageService / IProjectileService / ITargetService** 인터페이스 6종 제거.
- `ICollisionService` 는 `src/services/CollisionService.ts` 의 public 계약이므로 유지. 단 과거 `ITarget` 을 파라미터로 쓰던 시그니처를 좁힌 `ICollisionTarget` (x/y/lane/active) 으로 교체.
- `ILocationService` 는 task-003 에서 이미 제거됨.
- `Effect` / `Projectile` import (objects 계층) 는 제거.

### E. GameStateManager 의 `register*` public API 제거

- `registerHero(hero: Hero)` / `registerGate(gate: Gate)` / `getHeroEntity()` / `getGateEntity()` 4개 public 메서드 제거.
- 테스트 전용 mock 주입 경로는 `__testOnlyRegisterHeroMock()` 으로 rename + internal 표시. task-007 에서 GameStateManager 테스트와 함께 최종 제거.
- 타입 import 도 `Hero`/`Gate` → 내부 duck-type `HeroEntityShape`/`GateEntityShape` 로 전환 (entity 파일에 대한 type 의존 0).

### 의도적 제외

- `src/types/GameTypes.ts` 이관은 task-007.
- GameStateManager 의 나머지 public API(`damageGate`/`addXP`/`addScore` 등) 해체는 task-006 6e.
- UIScene 의 `pause('GameScene')` 지뢰 8곳 수정은 task-006 6b.
- GameStateManager/DataManager 실제 `rm` 은 폐하 요청.

## 4. 성공 기준 결과

| 기준 | 측정 | 결과 |
|------|------|:----:|
| `rg "from.*entities\|from.*behaviors\|from.*objects" src/` (단, src/domain/** + src/entities/** + src/behaviors/** + src/objects/** 자체 경로 제외) | grep | **0** ✅ |
| `rg 'new (Hero\|Gate\|KnightHero\|ArcherHero\|Enemy\|BasicEnemy\|RushEnemy\|TankEnemy\|SplitEnemy)\(' src/` | grep | **0** ✅ |
| `rg 'registerHero\|registerGate' src/` (주석·SkillRegistry 제외) | grep | **0 production** ✅ |
| `rg 'gameState\.' src/entities/ src/objects/ src/behaviors/` | grep | **0** ✅ |
| `rg 'level_up_choices_offered' src/domain/` | grep | **13건** (선언 + emit + 테스트) ✅ |
| 전체 테스트 | `npx vitest run` | **995 pass / 1 skipped / 0 fail** ✅ |
| 신규 테스트 (XPLevelService.choices 5 + LevelUpEventFlow 2) | `npx vitest run <paths>` | **7/7 pass** ✅ |
| `npx tsc --noEmit` | tsc | **0 errors** ✅ |
| `npx vite build` | build | **success (4.54s)** ✅ |

## 5. 산출 파일

### 신설
- `src/domain/__tests__/services/XPLevelService.choices.test.ts` — 5 tests
- `src/domain/__tests__/integration/LevelUpEventFlow.test.ts` — 2 tests
- `tasks/task-005/prd.md`
- `tasks/task-005/adr.md`
- `tasks/task-005/artifacts/damage-reduction-migration.md`
- `tasks/task-005/artifacts/commit-draft.md`

### 수정
- `src/domain/services/XPLevelService.ts` — `generateStatUpgradeChoices()` 추가 + StatUpgrade 타입 import
- `src/domain/services/GameController.ts` — GameEvent union 에 `level_up_choices_offered` 추가 + processKill emit 배선 + StatUpgrade import
- `src/domain/services/systems/HeroCombatSystem.ts:205` — reflect 경로에 `ctx.augment.getGateDamageReduction()` 전달
- `src/domain/services/systems/ProjectileSystem.ts:255` — reflect 경로에 `ctx.augment.getGateDamageReduction()` 전달
- `src/services/interfaces.ts` — ITarget/IGraphicService/IEffectService/IDamageService/IProjectileService/ITargetService 제거 + Effect/Projectile import 제거 + ICollisionService 시그니처를 ICollisionTarget 기준으로 변경
- `src/managers/GameStateManager.ts` — Hero/Gate type import 제거 + `registerHero/registerGate/getHeroEntity/getGateEntity` public API 제거 + `__testOnlyRegisterHeroMock` 단일 test-only 경로로 축소 + 내부 duck-type 정의
- `src/managers/__tests__/GameStateManager.test.ts` — `registerHero` 호출 2곳 → `__testOnlyRegisterHeroMock` 치환
- `tasks/README.md` — task-005 행 추가
- `docs/ADR.md` — ADR-015 신설

### 빈 스텁 (task-001 R8 관례: "삭제파일" 주석 + `export {};`)
- `src/entities/Entity.ts`
- `src/entities/Attack.ts`
- `src/entities/Hero.ts`
- `src/entities/Gate.ts`
- `src/entities/enemies/Enemy.ts`
- `src/entities/enemies/BasicEnemy.ts`
- `src/entities/enemies/RushEnemy.ts`
- `src/entities/enemies/TankEnemy.ts`
- `src/entities/enemies/SplitEnemy.ts`
- `src/entities/heroes/KnightHero.ts`
- `src/entities/heroes/ArcherHero.ts`
- `src/entities/heroes/index.ts`
- `src/entities/skills/Skill.ts`
- `src/entities/skills/KnightSkills.ts`
- `src/entities/skills/ArcherSkills.ts`
- `src/objects/Effect.ts`
- `src/objects/Projectile.ts`
- `src/services/GraphicService.ts`

## 6. 신규 이벤트 카탈로그

### `level_up_choices_offered` (ADR-015)

```ts
| { type: 'level_up_choices_offered'; newLevel: number; isMilestone: boolean; choices: StatUpgrade[] }
```

- **Emit 위치**: `src/domain/services/GameController.ts:processKill()` — `level_up` emit 직후 동일 tick 내.
- **Emit 조건**: `XPLevelService.addXP()` 의 `levelsGained > 0` 일 때.
- **Payload**:
  - `newLevel`: 레벨업 이후 level.
  - `isMilestone`: `MILESTONE_LEVELS` (5/10/15/20/25) 에 포함되면 true.
  - `choices`: `StatUpgrade[3]` — `XPLevelService.generateStatUpgradeChoices(3)` 결과. 중복 id 없음. canonical = `domain/constants/BalanceConstants.STAT_UPGRADES`.
- **구독 예정**: UIScene (task-006 6b 에서 `eventManager.on('hero:level_up', ...)` → `world.on('level_up_choices_offered', ...)` 치환).
- **테스트**: `src/domain/__tests__/integration/LevelUpEventFlow.test.ts` (2) + `src/domain/__tests__/services/XPLevelService.choices.test.ts` (5).

## 7. 후속 task 영향

- **task-006 6a** (World API) — `IWorld.on('level_up_choices_offered', ...)` 를 퍼블릭 구독 경로로 노출. ADR-013 과 동반.
- **task-006 6b** (UIScene gameState → world) — `eventManager.on('hero:level_up', ...)` 구독부를 domain 이벤트 구독으로 치환. legacy eventManager 에서 `hero:level_up` 제거는 6e 에서.
- **task-006 6e** (GSM API 축소) — `damageGate()` 의 damage reduction 로직 삭제 (domain 에 이미 이관 완료). GameStateManager.levelUp() 의 `eventManager.emit('hero:level_up', ...)` 도 동반 제거 (domain 이 같은 역할을 이미 수행).
- **task-007** — `src/entities/`, `src/objects/`, `src/behaviors/` (후자는 이미 비어 있음) 디렉토리 최종 rmdir. `src/services/interfaces.ts` 재검토 (ICollisionService 만 남아있으면 `CollisionService.ts` 에 직접 인라인 후 파일 삭제 가능).

## 8. 리스크 / 위험

- **damage reduction 경로 체감 변화**: 이전에는 reflector 반사 경로(HeroCombat 및 Projectile)에서 gate_boost damage reduction 이 **미적용**되어 있었다(버그). 수정 후 reflector 반사 데미지가 줄어듦 → "게이트가 좀 더 단단해진 느낌". 의도된 변화 (SSoT 일관화).
- **GameStateManager.damageGate()/levelUp() 의 duplicate 로직**: 본 task 는 제거하지 않고 그대로 둠 (task-006 6e 에서 일괄 정리). 현재는 dead path 에 가깝지만 일부 테스트(`GameStateManager.test.ts`)가 여전히 간접 의존.
- **__testOnlyRegisterHeroMock**: 임시 뒷문. task-007 에서 GameStateManager 테스트 파일 삭제와 함께 반드시 제거.
