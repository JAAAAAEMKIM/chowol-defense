# Architect Review — R1~R8

본 리뷰는 `docs/PRD_ARCHITECTURE_REFACTOR.md`, `docs/ADR.md`(특히 ADR-008~012), `src/domain/services/GameController.ts`, `src/domain/services/EnemyFactory.ts`, `src/presentation/BaseGameWorld.ts`, `src/domain/interfaces/IEnemyActionContext.ts`, `src/domain/interfaces/IEnemyBehavior.ts`, `src/domain/interfaces/types.ts`, `src/domain/models/EnemyModel.ts`, `src/domain/constants/BalanceConstants.ts`, `src/domain/combat/IDamageModifier.ts`, `src/domain/combat/CombatPipeline.ts` 전수 독해 결과다. 확인된 파일 지점은 라인 단위로 명기했다.

## Executive Summary

R1→R2→R3→R4→R5→R6→R7→R8 순서는 **의존 방향상 타당**하나, 현재 PRD는 다음 3가지 계약을 명시하지 않아 실행 중 드러나는 리스크가 크다. 실행 가능성은 있으나, 본 리뷰에서 지적한 **Open Questions를 Critic이 닫아준 뒤 Planner가 수용**해야 한다.

- **실행 가능성**: GREEN — 각 Phase는 독립 PR로 나눌 수 있고, 현재 테스트(808+) 스크린이 변경 표면을 지킨다.
- **톱3 리스크**
  1. **tick 순서 은연계약 붕괴**: 현재 순서는 `processSpawning → processAugmentEffects → processEnemies → processEnemyProjectiles → processHeroProjectiles → processHeroAttack`. PRD R2 스니펫(`GameController.tick`)은 enemyLifecycle → augment → heroCombat → projectiles로 **순서가 다르다**(GameController.ts:311-359). 기존 순서(augment→enemy→projectiles→heroAttack)는 Burn 사망 → 피격 enemy_damaged 시퀀스, `pendingAttack` 해소, 동일 tick 내 ranged 충돌 검사에 영향을 준다. R2 스니펫을 그대로 구현하면 회귀가 확정적으로 발생한다.
  2. **findBodyCollision 의미 불일치**: PRD R1 API는 "충돌"이라 쓰여 있지만, 현재 `processHeroProjectiles`(GameController.ts:846-857)는 `isTargetable` 필터 + lane 내 **첫 히트**(early `break`)를 취한다. "최근접"이 아니다. 또한 bodyY 계산은 `pos.y + HERO_ATTACK.enemyBodyOffsetY`에 의존하여 `LaneManager`로 옮기면 상수 재노출/상수 주입이 필요하다.
  3. **이벤트 단일화 리스크(R3/R4 동시)**: `hero_attack`는 `processHeroAttack` + `applyDamageToTarget` + `resolveReflect` **3지점에서 각각 emit**되며(GameController.ts:763, 913, 926), presentation은 이미 **no-op 처리**(BaseGameWorld.ts:569-572). 하지만 `src/entities/heroes/KnightHero.ts:11`과 `src/data/MemoryDataSource.ts:63`, `src/behaviors/KnightBehavior.ts:9`, `src/scenes/BootScene.ts:78,430-433` 가 동일한 `'hero_attack'` **텍스처 키**를 쓴다. 이벤트와 텍스처 키 네임스페이스가 혼동되기 쉬워 PRD R4에서 "이벤트 consumer 갱신"이라고 뭉뚱그리면 "텍스처 키까지 지웠다가 hero sprite 깨짐" 같은 사고가 난다.

---

## R1 LaneManager

### API 검증

PRD §R1에 정의된 API는 다음과 같다(발췌):
```ts
class LaneManager {
  getLaneOfEnemy(id): Lane | null
  getEnemiesInLane(lane): Iterable<EnemyModel>
  countInLane(lane): number
  moveEnemyToLane(id, lane): void
  addEnemy(enemy): void
  removeEnemy(id): void
  clearAll(): void
  laneY(lane): number
  pickSpawnY(lane): number
  virtualSublanes(lane): readonly number[]
  findBodyCollision(lane, x, y, radius): EnemyModel | null
}
```

현 코드 기준 실 호출 지점을 전수 확인:

| 현재 호출 | 위치 | LaneManager 매핑 |
|---|---|---|
| `this.enemies.set/get/delete` + `this.enemiesByLane...set/delete` | GameController.ts:178-208 | `addEnemy` / `removeEnemy` / `clearAll` |
| `getEnemiesInLane(lane)` 내부 7회 | GameController.ts:193-195, 814, 847, 887, 942 | `getEnemiesInLane(lane)` |
| `updateEnemyLane(id, old, new)` (Shifter) | GameController.ts:197-203, 661 | `moveEnemyToLane(id, lane)` — 현재는 `setLane(toLane)`과 인덱스 갱신을 별도 호출 |
| `LANE_Y[lane]` 직접 참조 | GameController.ts:240(dummy spawn), 780(ranged spawnY); BaseGameWorld.ts:228-229 등 `LANES[lane].y` (config) | `laneY(lane)` |
| `LANE_SUBLANES_Y[lane][idx]` + `subLanePointer` | EnemyFactory.ts:16, 38-40, 56 | `pickSpawnY(lane)` + `virtualSublanes(lane)` |
| hero projectile body 충돌(`isTargetable`, bbox) | GameController.ts:846-857 | `findBodyCollision(lane, x, y, radius)` |

### 발견된 누락

1. **`CombatPipeline`의 의존**(IDamageModifier.ts:9, CombatPipeline 호출 GameController.ts:942): `DamageContext.getEnemiesInLane: (lane) => Iterable<[string, { model }]>` — `EnemyModel`만 반환하는 PRD 안으로는 ChainLightningModifier.ts:15의 `for (const [eid, entry] of context.getEnemiesInLane(context.heroLane))`가 깨진다. 반환 타입 결정 필수. **권장**: `Iterable<EnemyEntry>` 를 반환하고 `EnemyEntry = { id: string; model: EnemyModel; behavior: IEnemyBehavior }` 를 LaneManager가 공개한다(behavior는 `isReflecting?()` 훅 때문에 최소한 reflect 경로에서 필요 — GameController.ts:907-915, 908 `entry.behavior.isReflecting?.()`).
2. **`getAllEnemies`**: `CombatPipeline`/ExplosiveModifier에서 전체 레인 순회가 필요(IDamageModifier.ts:10). LaneManager는 `getAllEnemies(): Iterable<EnemyEntry>` 도 제공해야 한다.
3. **`spawnDummy` 경로**(GameController.ts:232-247) — 현재 수동으로 `LANE_Y[lane]` 을 참조하고 `addEnemy` 호출. LaneManager 도입 후에도 dummy/테스트 경로는 `laneManager.addEnemy(model, behavior)` 로 통일해야 한다. "lane 관련 직접 접근 0회" 성공 기준을 만족하려면 spawnDummy도 `pickSpawnY` 사용 권장(현재 `x: 200, y: LANE_Y[lane]` 고정이라 sub-lane을 의도적으로 무시하는 중).
4. **`injectEnemyForTest`**(GameController.ts:267-269) — test-only 경로. LaneManager를 내부에 두게 되면 `GameController.injectEnemyForTest` 는 그대로 유지하되 내부 구현이 `laneManager.addEnemy(model, behavior)` 로 바뀌어야 한다. 계약은 불변. (테스트 17건 이상이 의존 — `src/domain/__tests__/integration/EnemyStateMachine.test.ts:26,91,183,193`, `AugmentAndBehavior.test.ts:60,295`, `services/GameController.actionContext.test.ts:28,157` 등).
5. **`createActionContextForTest` 유지**(GameController.ts:275-277). 마찬가지로 LaneManager를 주입받아 동작만 재구현.

### 제안 변경

**PRD 본문에 아래 6건을 명시할 것:**

- (A) `EnemyEntry = { id: string; model: EnemyModel; behavior: IEnemyBehavior }` 를 LaneManager가 export. `getEnemiesInLane` 과 `findBodyCollision` 반환은 **Entry 기반**. 호출부가 `behavior.isReflecting?()` 을 계속 사용할 수 있어야 한다.
- (B) `pickSpawnY(lane)` 은 **부작용 포함**(round-robin 포인터 전진). `virtualSublanes(lane)` 는 **순수 조회**. 두 API는 의미가 다르므로 **둘 다 필요**(factory는 pickSpawn 사용, tests는 virtualSublanes 사용 — EnemyFactory.test.ts:52,57,62).
- (C) `findBodyCollision(lane, x, y, radius)` 의 **의미론 확정**: "lane 내 targetable 적 중 원점(x,y)과 거리 ≤ radius 인 **첫 번째**"(GameController.ts:847-857의 `break` 의미 보존). "최근접" 아님. PRD에 주석 한 줄로 명시.
- (D) `moveEnemyToLane(id, lane)` 는 **인덱스 갱신 + `model.setLane(lane)` 두 개를 원자적으로**. 현재 GameController.ts:659-664는 인덱스 갱신 후 `setLane`을 별도 호출 — LaneManager 도입 시 두 단계를 묶어 경합 여지를 원천 제거.
- (E) 테스트용 `injectEnemy(entry)` 를 LaneManager에 노출. GameController 는 단순 위임.
- (F) dummy/clone/split 엔티티(GameController.ts:232,686,704)도 전부 `laneManager.addEnemy` 경유 — 성공 기준 "lane 직접 접근 0회" 충족.

---

## R2 Subsystem Split

### SystemContext 최소 인터페이스

현재 각 process* 메서드가 실제로 사용하는 상태를 전수 조사했다(Read 결과 기반):

| 사용 대상 | 소비자 |
|---|---|
| `hero` (HeroModel) | processHeroAttack(720, 725, 734, 744), processAugmentEffects(367) |
| `gate` (GateModel) | applyGateDamage(592-605), processEnemyProjectiles(571-575), game_over 검사(349-357) |
| `laneManager` (R1 이후) | getEnemiesInLane 모든 호출자 |
| `events: GameEvent[]` | **전체** |
| `elapsedMs` | processEnemies(473, 501), processHeroAttack(714, 721, 757), resolvePendingHeroAttack(전역), beginDyingFor(635) |
| `deltaMs` | processEnemies(487-498), processAugmentEffects(364), processEnemyProjectiles(570), processHeroProjectiles(841-843) |
| `augmentProcessor` | processAugmentEffects, applyGateDamage(reflect), processKill(onKill), processHeroAttack(momentum) |
| `combat` (CombatCalculator) | processHeroAttack(736) |
| `factory` | processSpawning(439), splitEnemy(703) |
| `spawner` | processSpawning(434-435) |
| `clock` | processSpawning(436), splitEnemy(702) |
| `scoreService`, `xpService` | processKill(1021-1048), game_over(351) |
| `onKill(model, events)` 콜백 | CombatPipeline(944-947), useSkill(1011-1014) |

**권장 SystemContext**:
```ts
interface SystemContext {
  readonly hero: HeroModel;
  readonly gate: GateModel;
  readonly laneManager: LaneManager;
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly events: GameEvent[];               // 공유 큐
  readonly augment: AugmentEffectProcessor;
  readonly combat: CombatCalculator;
  readonly factory: EnemyFactory;
  readonly spawner: SpawnScheduler;
  readonly clock: GameClock;
  readonly score: ScoreService;
  readonly xp: XPLevelService;
  readonly practiceMode: boolean;
  // 킬 경로 단일화 — beginDyingFor 를 외부에 노출하지 않기 위해 콜백으로 제공
  readonly killEnemy: (id: string) => void;   // = processKill + beginDyingFor
}
```

**공유 vs system-local**: `events`는 **공유 단일 큐**가 옳다. 이유:
- 현재 컨트롤러가 events 하나를 재귀적으로 넘긴다(processAugmentEffects → processKill → beginDyingFor → onDeath → splitEnemy가 **새 enemy_split 이벤트를 push**). system-local 큐로 만들면 `splitEnemy`가 일으킨 enemy_split이 "AugmentApplier 큐 vs EnemyLifecycle 큐" 어디에 들어가야 하는지 모호해진다.
- 각 system.tick 종료 시 큐 병합은 순서 보장이 어렵다. presentation은 순서에 민감(특히 spawn→damage→kill 순서로 sprite를 생성해야 함, BaseGameWorld.ts:717-753 + 759-805).

### 실행 순서 보존 전략

**PRD R2 스니펫은 현재와 순서가 다르다.** 이를 수정해야 한다.

현재 실제 순서(GameController.ts:311-346):
1. `hero.tickCooldowns(deltaMs)` / `hero.tickBuffs(deltaMs)` (317-319)
2. `processSpawning(events)` (321-324)
3. `enemySnapshot` 구축(327-331) — augment tick에 필요
4. `processAugmentEffects(deltaMs, events, enemySnapshot)` (334)
5. `processEnemies(deltaMs, events)` (337)
6. `processEnemyProjectiles(deltaMs, events)` (340)
7. `processHeroProjectiles(deltaMs, events)` (343)
8. `processHeroAttack(events)` (346)
9. game_over 검사(349-357)

이 순서에 **숨은 계약 2건**이 있다:
- **A**: augment → enemy 순서. Augment의 turret/ground/aura 효과가 **같은 tick 내 enemy AI 전에** 적용되므로, freeze/slow 가 그 tick의 `move()` 에 즉시 반영된다(EnemyModel.ts:120-125가 `isFrozen()` 확인). 순서를 뒤집으면 freeze가 1 tick 지연된다.
- **B**: enemyProjectiles → heroProjectiles → heroAttack 순서. heroAttack의 `findNearestTarget`(GameController.ts:883-899) 이 **같은 tick 내 enemy projectile 이 gate 를 때린 후**가 아니라 **heroProjectile 충돌(및 kill/beginDying)이 해소된 후** 를 본다. 적 사망 판정이 먼저 끝나야 hero가 동일 tick에 새 타깃을 잡을 수 있다. 반대로 heroAttack 을 먼저 두면 freeze_ball 이 같은 틱에 죽인 적이 `findNearestTarget` 에 남아있어 이중 타깃팅 위험.

**결론**: PRD §R2 에 제시된 `enemyLifecycle → augment → heroCombat → projectiles` 순서 스니펫을 **다음과 같이 교체**할 것.
```ts
tick(deltaMs) {
  const ctx = this.buildContext(deltaMs);
  this.enemyLifecycle.tickSpawn(ctx);     // processSpawning
  this.augmentApplier.tick(ctx);          // processAugmentEffects
  this.enemyLifecycle.tickAI(ctx);        // processEnemies (AI + 상태 전이)
  this.projectiles.tickEnemy(ctx);        // processEnemyProjectiles
  this.projectiles.tickHero(ctx);         // processHeroProjectiles
  this.heroCombat.tick(ctx);              // processHeroAttack
  this.enemyLifecycle.tickGameOver(ctx);  // game_over 검사
  return { events: ctx.events, elapsedMs: ctx.elapsedMs };
}
```
"서브시스템 하나가 `tick` 하나만 노출"이라는 이상은 양보하고, **EnemyLifecycle은 `tickSpawn/tickAI/tickGameOver` 3단계로 분할**한다. 이것이 현재 순서 계약을 깨지 않고 PRD §성공기준(GameController ≤ 350 LOC)을 충족시키는 유일한 길이다.

### 리스크

- **enemySnapshot 공유**(GameController.ts:327-331). 현재는 tick 초반에 한 번만 만들고 augment에 전달. 서브시스템 분리 후에도 **augment 가 보는 enemy 집합은 "AI 가 돌기 전 상태"** 여야 한다(augment turret이 그 tick에 이미 죽은 enemy 를 타격하지 않도록). `SystemContext.enemySnapshotForAugment` 로 명시적 제공 권장.
- **Augment processor 와 gate 의 양방향 의존**: `addAugment`(GameController.ts:283-297)가 `processor.addAugment(augment, heroPos, gatePos, atk, hero, gate)` 로 **HeroModel/GateModel 참조를 주입**. 서브시스템 분리 시 Augment 생성(add)은 여전히 GameController가 소유해야 한다 — `AugmentApplierSystem` 은 tick 만 담당.
- **processKill → beginDyingFor 의 강결합**(GameController.ts:1021-1049 + 612-636). 모든 kill 경로가 `processKill(model, events); beginDyingFor(id, events);` 쌍을 호출한다. `SystemContext.killEnemy(id)` 단일 헬퍼로 묶어야 실수가 없다(CLAUDE.md 불변식: "직접 `removeEnemy()` 금지, 항상 `processKill → beginDyingFor`").
- **GameController.tick 외부 계약 불변성**: `TickResult { events, elapsedMs }` 타입(GameController.ts:99-102) 은 그대로. `useSkill` / `spawnDummy` / `clearEnemies` / `getEnemies` / `injectEnemyForTest` / `createActionContextForTest` / `addAugment` / `removeAugment` / `getAugmentService` / `moveHeroUp/Down` 전체가 BaseGameWorld.ts:65,771 + UI/테스트에서 사용되므로 **public 시그니처 전부 보존**해야 한다.

---

## R3 Projectile

### Kind union 확정안

PRD 원안은 타입만 있고 공통 필드가 모호하다. 실 코드(GameController.ts:61-83) 기반으로 확정:

```ts
type Projectile =
  | HeroProjectile
  | EnemyProjectile;

interface ProjectileBase {
  readonly id: string;
  x: number;
  y: number;
  vx: number;            // px/s — 둘 다 straight-line (enemy 는 vy=0, vx=-speed)
  vy: number;
  readonly lane: Lane;
  readonly damage: number;
  bornAtMs: number;      // lifetime / timeout 검사
}

interface HeroProjectile extends ProjectileBase {
  readonly kind: 'hero_to_enemy';
  readonly targetId: string;
  readonly isCrit: boolean;
}

interface EnemyProjectile extends ProjectileBase {
  readonly kind: 'enemy_to_gate';
  readonly fromEnemyId: string;
  // speed 양의 값; vx = -speed 로 정규화해서 저장 권장 (분기 제거)
}
```

**권장**: enemy projectile 도 `vx/vy` 로 정규화하여 tick 로직을 단일화(`p.x += p.vx * dt/1000`). 현재는 enemy 가 `p.x -= speed * dt/1000`(GameController.ts:570) 로 반대 부호를 쓴다.

### 이벤트 스키마

**통합안(R3)**:
```ts
| { type: 'projectile_spawned'; projectileId: string; kind: 'hero_to_enemy' | 'enemy_to_gate';
    x: number; y: number; vx: number; vy: number; lane: Lane;
    // kind-specific 은 optional 이 아니라 discriminator 로 분리 하는 게 낫다:
  }
| { type: 'projectile_hit'; projectileId: string; kind: 'hero_to_enemy' | 'enemy_to_gate';
    x: number; y: number; targetId?: string /* hero→enemy */; damage: number }
| { type: 'projectile_expired'; projectileId: string };
```

**Presentation 분기 영향**(BaseGameWorld.ts:595-607):
- 현재 hero/enemy 스프라이트를 **다른 Map**에 보관(`heroProjectileSprites` vs `enemyProjectileSprites`).
- 통합 이벤트로 바꾸면 **kind 별로 스프라이트 맵을 분리**하거나(R3), **단일 맵 + kind 저장**으로 가야 한다. R5(ProjectileRenderer) 와 자연스럽게 맞물리므로 **R3+R5 조합**에서 kind 별 분기를 ProjectileRenderer 내부로 캡슐화한다.
- `onHeroProjectileHit`(BaseGameWorld.ts:652-669) 는 `freeze_impact` 재생. `onEnemyProjectileEnded`(629-635) 는 `showImpact`. 즉 **hit 렌더러가 kind 별로 달라야** 한다. ProjectileRenderer 가 내부 switch.

**리스크**: `hero_projectile_hit` 에 `targetId` 가 있고 `enemy_projectile_hit_gate` 는 targetId 가 없다. 통합 시 `targetId?: string` optional 이 되는데, TypeScript discriminated union 이라면 **각 kind 별로 별도 payload** 를 유지하는 게 더 안전(`as` 캐스트 금지 불변식 준수).

---

## R4 Events

### hero_attack 제거 영향

`hero_attack` 이벤트는 **GameController.ts:763, 913, 926** 세 곳에서 emit.
- 763: windup 시작(resolvePending 직전 legacy 안내용)
- 913: reflect 경로(공격이 반사될 때)
- 926: `applyDamageToTarget` 마지막(근접/원거리 피해 적용 완료 후 현재는 별 의미 없음)

consumer는 BaseGameWorld.ts:569-572 단 하나이며 **이미 no-op**(주석: "Legacy event — animation is now triggered by hero_attack_windup"). 즉 **이미 dead event**.

**단, 텍스처 키 `'hero_attack'` 는 남겨야 한다**(BootScene.ts:78,430-433; HeroRenderConfig.ts:16; KnightHero.ts:11; KnightBehavior.ts:9; MemoryDataSource.ts:63). 이벤트 제거 ≠ 텍스처 키 제거. R4 작업 목록에 **"텍스처 키 네임스페이스 분리" 명시 필요**.

### ranged windup 해결 시

Ranged 공격(신부 freeze_ball)은:
1. `processHeroAttack` — windup 시작, `hero_attack_windup` emit(763)
2. `resolvePendingHeroAttack` — windup 종료, **projectile spawn**, `hero_projectile_spawned` emit(793-797)
3. `processHeroProjectiles` — 실제 충돌, `hero_projectile_hit` emit(870)

**R4 권장**: `hero_attack_started`(= 현재 `hero_attack_windup`, 이름만 개명 고려) 하나만 남기고, `hero_attack_resolved` **추가 여부는 선택**. presentation 이 현재 resolved 이벤트를 필요로 하지 않는다(근접: enemy_damaged 로 충분, 원거리: projectile_spawned 로 전환). **`hero_attack_resolved` 는 도입하지 말 것**(yagni).

**작업 순서 권장**: R3 를 먼저 마무리(projectile 통합) → R4에서 legacy `hero_attack` 이벤트 + windup 이름 정리. PRD 가 정한 순서 그대로.

---

## R5 Renderers

### IRenderer 계약

```ts
interface IRenderer {
  init?(scene: Phaser.Scene, gc: GameController): void;
  onSpawn?(event: GameEvent): void;       // 이벤트 중 spawn 계열
  onDespawn?(id: string): void;           // sprite 수명 종료
  handleEvent(event: GameEvent): void;    // 기타 이벤트 분배
  syncPerTick(gc: GameController): void;  // 매 tick 위치/애니 동기화
  destroy(): void;
}
```

### 모든 이벤트 fanout vs 타입 구독 등록

- **Fanout(단순)**: BaseGameWorld.ts:553-613 처럼 `renderers.forEach(r => r.handleEvent(event))`. 각 렌더러가 내부에서 switch. 단순하지만 각 이벤트가 전체 렌더러를 거친다(N×M).
- **구독(효율)**: 렌더러가 `interestedTypes` 을 선언. BaseGameWorld 가 `Map<type, Renderer[]>` 로 O(1) 디스패치.

**권장**: **Fanout**. 이유:
- 이벤트 수가 tick 당 수십 개 수준, 렌더러 4개 → 200회 미만. 병목 없음.
- 유지보수성: 새 이벤트 추가 시 선언 대신 switch 추가가 더 직관적.

### 렌더러 4개 경계(정확히)

| 렌더러 | 담당 이벤트 | sync 대상 | 중복 주의 |
|---|---|---|---|
| `EnemyRenderer` | enemy_spawned, enemy_damaged, enemy_killed, berserk, clone_spawned, reflect_start/end, lane_shift, portal_created, enemy_split | enemy sprite + healthbar + state machine anim + dying blink(BaseGameWorld.ts:962-1063, 1065-1087) | tint 우선순위(frozen > slow > burn > elite > normal, 817-829) 를 공유 헬퍼로 |
| `ProjectileRenderer` | (R3 후) projectile_spawned, projectile_hit, projectile_expired | enemy/hero projectile sprite 위치(`syncEnemyProjectiles`, `syncHeroProjectiles`, BaseGameWorld.ts:671-706) | kind 별 스프라이트 텍스처/애니 분기 내부화 |
| `HeroRenderer` | hero_attack_windup, gate_damaged(?) | hero sprite 위치(`syncHero`, BaseGameWorld.ts:383-390), buff aura(432-465), 스킬 이펙트 effectMap(414-430) | `showBuffAura`, `showSkillEffect`, `playHeroAttack` 모두 포함 |
| `EffectRenderer` | (deprecated) legacy `hero_attack` case + 기타 시각적 wrapper(freeze_impact, slash, showImpact) | 없음(순수 이벤트-기반) | `EffectSystem` 은 이미 `src/systems/EffectSystem.ts` — 단순 thin wrapper 로 구성 |

### HeroRenderer vs EffectRenderer 경계

- `showBuffAura`(BaseGameWorld.ts:432-465) — hero 의 sprite 위치를 따라가므로 `HeroRenderer`.
- `freeze_impact` burst(BaseGameWorld.ts:660-666) — projectile hit 의 부산물. **`ProjectileRenderer`** 가 소유하거나, `EffectRenderer.showFreezeImpact(x,y)` 를 호출. **후자 권장** — effect 는 재사용성이 높고 projectile 외에도 스킬에서 쓸 수 있다.
- `showSlash` 근접 타격(BaseGameWorld.ts:487-497) — `HeroRenderer.playHeroAttack` 내부에서 직접 `effectRenderer.showSlash` 호출. 즉 HeroRenderer 가 EffectRenderer 에 의존(단방향).

**결정**: 의존 그래프는 `HeroRenderer → EffectRenderer ← ProjectileRenderer`. EffectRenderer 는 **리소스가 아니라 순수 함수 모음**(시각 wrapper) 이므로 singleton 취급 가능.

---

## R6 Origin

### 사전 확인 절차

1. `src/scenes/BootScene.ts` 의 모든 `this.load.spritesheet/image` 호출 조사. 각 에셋의 실제 canvas 내 스프라이트 배치(위/아래 여백)를 에셋 카탈로그(`docs/ASSET_CATALOG.md`) 에 문서화.
2. 현재 origin 분기는 **BaseGameWorld.ts:728** 단 한 곳: `sprite.setOrigin(0.5, useStateMachine ? 1.0 : 0.75);`. stateMachine 이 아닌 에셋(Red Units 등) 은 **canvas 하단에 발이 닿지 않는** 구버전 시트를 씀. R8 에서 Red Units 자체를 없애는 전략과 충돌.
3. hero sprite 는 BaseGameWorld.ts:376 `setOrigin(0.5, 0.75)` — **신랑/신부는 이미 feet-bottom-aligned** 이므로 0.75 를 1.0 으로 바꾸면 **hero 가 레인 중앙보다 41px 위로 뜬다(display_height × 0.25)**. 즉 현재 hero 는 시각적 보정을 origin 으로 하고 있다.

### 일괄 전환 실패 시

**권장**: `HeroRenderConfig` / `EnemyRenderConfig` 에 `feetOriginY: number` 필드 추가(default 1.0). 다음 케이스를 수용:
- state-machine: `feetOriginY: 1.0`
- legacy(canvas 하단에 발이 아님): `feetOriginY: 0.75` (= 현재 동작)
- hero: 에셋이 bottom-aligned 이면 1.0, 아니면 0.75

"모든 유닛 origin(0.5, 1.0)" 을 성공 기준으로 두되, **fallback 경로**를 `feetOriginY` 로 열어두면 Red Units 제거(R8.6) 전에도 R6 를 통과시킬 수 있다. PRD §R6 목차에 이 옵션 명시 필요.

### Legacy bbox 계산이 origin 에 의존?

- `updateEnemyHealthBar`(BaseGameWorld.ts:1065-1087) 는 이미 **`sprite.displayHeight * sprite.originY`** 로 origin-aware. **OK**.
- Hero projectile 충돌(`pos.y + HERO_ATTACK.enemyBodyOffsetY`, GameController.ts:850) 은 **model.y 기반** 이므로 origin 무관. **OK**.
- `showSlash`(487-497) 는 `sprite.x, sprite.y` 사용. origin 1.0 으로 바꾸면 `sprite.y === model.y === feet` 이라 slash 위치가 **발** 에 찍힌다(현재는 sprite 가 약간 위에 있어 몸통에 찍힘). **주의**: origin 통일 후 `showSlash` 타겟 y 에 `-HERO_ATTACK.enemyBodyOffsetY` 보정이 필요.

---

## R7 Helpers

### triggerFirstHeroHit(gc) 의 변형 케이스

`FIRST_HIT_MS = 1300` 은 **Knight** 기본값 기준(`atkSpeed: 0.8` → `attackInterval = 1000/0.8 = 1250ms`; windup 400ms 안쪽이므로 1300ms 에 **cooldown + windup 모두 해소**).

변형 케이스 열거:
1. **Knight 기본**: atkSpeed 0.8, interval 1250, windup ≈ min(500, 437) = 437. `1250 + 437 ≈ 1687ms` 가 이론상 "첫 히트" 가 적용되는 시각. 현재 1300 은 **windup 완료 전**일 수 있다 — 테스트가 **tick(1300) 한 번** 으로는 kill 이 안 될 수 있으며 **tick(1687)** 이 정확. 현재 테스트가 통과 중인 것은 burn/chain 같은 부수 효과 덕.
2. **Archer 기본**: atkSpeed 1.2, interval ≈ 833, windup ≈ min(500, 292) = 292. "첫 히트" 시각 ≈ 1125ms.
3. **Augment 으로 atkSpeed 증가**: interval 이 짧아져 FIRST_HIT_MS 도 줄어든다.
4. **Critical**: damage 만 증가, 타이밍 불변.
5. **근거리(melee) vs 원거리(ranged)**: ranged 는 projectile 이 날아가는 시간 추가(GameController.ts:775-798; HERO_ATTACK.rangedProjectileSpeed=700, 거리에 따라 100~500ms 추가). 즉 **ranged 의 첫 히트** 는 `cooldown + windup + projectileFlightTime`.

**권장 helper 설계**:
```ts
function triggerFirstHeroHit(gc: GameController): void {
  // cooldown + windup + (ranged 인 경우 사격 후 충돌) 전부 진행.
  // 내부에서 hero 타입을 조회, 작은 delta 로 반복 tick 하여
  // 최초 enemy_damaged 이벤트가 나올 때까지 진행. 상한 5000ms.
}
```
"시간값" 을 숨기고 **이벤트 관측 기반** 헬퍼로. 이러면 스펙 변경에 강건.

`spawnEnemyAt(gc, type, lane, x)` — `injectEnemyForTest` 위에 얹은 얇은 wrapper. stats 는 `ENEMY_BASE_STATS` 에서 가져오되 `hp: 99999` 로 override(더미 용). 또는 일반 스펙 통과형 둘 다 제공.

`advanceTo(gc, elapsedMs)` — 현재 elapsedMs 와의 차이를 16ms 간격으로 나눠 tick. 이미 많은 테스트가 직접 `controller.tick(delta)` 를 반복하므로 helper 화만 하면 됨.

---

## R8 Legacy

### 삭제 금지 파일 사전 식별 절차

현 상태 사실 확인:

| 파일/디렉터리 | 실제 참조 | 결론 |
|---|---|---|
| `src/scenes/GameScene.ts.backup` | grep 참조 0 (.backup 자체만) | **삭제 안전** |
| `BaseGameWorld.ts:504 showProjectileTrail` | 호출 0 (본인 정의만) | **삭제 안전** |
| `src/managers/GameStateManager.ts` | `ui/StatsPanel.ts:4`, `ui/SkillPanel.ts:4`, `scenes/MenuScene.ts:6`, `scenes/GameOverScene.ts:5`, `scenes/UIScene.ts:7` **활성 참조 5건** | **유지 필수** — 실제 UI 가 의존. R8 에서 "미사용이면 제거"는 거짓 전제. |
| `src/managers/DataManager.ts` | `scenes/BootScene.ts:5`, `GameStateManager.ts:8` | **유지 필수** |
| `src/data/*` (EnemyData, HeroData, UpgradeData, IGameDataSource, MemoryDataSource) | `DataManager` 경유로 로딩됨 | **유지(재검토 필요)** — 단, `MemoryDataSource.ts:63` 에 하드코딩된 `'hero_attack'` 텍스처 키 는 R4/R6 변경과 충돌 가능 |
| `src/entities/heroes/KnightHero.ts:11`, `src/entities/...` | `GameStateManager` 가 참조? — 추가 조사 필요 | **조사 먼저** |
| `src/behaviors/KnightBehavior.ts`, `ArcherBehavior.ts`, `HeroBehavior.ts` | 엔트리 포인트 조사 필요 | **조사 먼저** |
| Red Units (BootScene enemy_${type}_run 등) | state-machine 도입 후 잔재 | 모든 enemy 가 state-machine 전환되었는지 확인 후 |

**PRD §R8 작업 순서 수정 권고**:
1. **먼저 조사 보고서 작성**(§R8.3 을 §R8.1 로 승격). `src/behaviors/`, `src/entities/`, `src/data/` 의 실제 참조 그래프를 완결.
2. 보고서 기반으로 "삭제 가능" 목록을 PRD 본문에 박아넣기.
3. 그 후 삭제 PR.
4. "GameStateManager 가 쓰이지 않으면 제거" 는 **조건을 뒤집어야 한다** — 실제로 5개 UI/Scene 이 의존. "제거" 가 목표라면 **UI/Scene 을 GameController 기반으로 먼저 마이그레이션** 해야 한다. 이건 PRD 에 명시된 R1~R8 범위를 벗어나는 대공사(별도 Phase).

---

## Cross-cutting Concerns

### 타입 안정성

- `as any` / `as unknown` 현재 0 건(확인: `grep -rn "as any\|as unknown" src/domain/`). R1~R8 리팩토링 중 **discriminated union 유지 불변식**이 깨질 가능성이 있는 지점:
  - R3 Projectile 통합 시 payload 분기. 반드시 discriminator 로.
  - R2 SystemContext 의 `events` 가 `GameEvent[]` 인데 CombatPipeline 은 현재 `events: DamageContext['events']` 로 **좁은 서브타입**(IDamageModifier.ts:14) 을 쓴다. 서브시스템 간 주고받는 events 가 GameEvent[]로 수렴 vs 특정 서브셋을 엄격히 제한할지 선택 필요.

### 성능

- 현 tick 에서 `Array.from(this.enemies.values()).map(...)` 이 반복(322, 326-331, 1015). LaneManager 도입 시 `getEnemies()` 반환을 **캐시**하거나 per-tick snapshot 을 `SystemContext` 에 포함하여 중복 제거.
- Fanout 이벤트 분배(R5) — 평균 tick 당 이벤트 수 측정(임의 추정 10~50) × 렌더러 4개 = 40~200 call. 벤치 무시 가능.

### 테스트 커버리지 영향

- `EnemyFactory.test.ts:52,57,62` 가 `LANE_SUBLANES_Y` 직접 import. LaneManager 도입 시 **테스트 유지**를 위해 `LaneManager.virtualSublanes(lane)` 를 public API 로(`readonly`).
- `GameController.actionContext.test.ts` — `createActionContextForTest` 유지 필수(17곳 간접 의존).
- `AugmentAndBehavior.test.ts:41, 284` 가 **자체 LANE_Y 상수**(300/468/636) 를 정의하는데 **실제 BalanceConstants.LANE_Y**(287/428/569) 와 불일치. R1 이전에 이 테스트를 고칠 것인가 R1 안에서 고칠 것인가 결정 필요. 현재는 `injectEnemyForTest` 로 값이 무관하게 동작하지만, LaneManager 도입 후 `laneY` 조회와 불일치가 드러날 수 있다.

---

## Open Questions

Critic 이 결론 내려야 할 포인트:

1. **[R1 API] `getEnemiesInLane` 반환 타입**을 `Iterable<EnemyModel>` 로 할지 `Iterable<EnemyEntry>` 로 할지. CombatPipeline.ts / ChainLightningModifier.ts 의 `[eid, entry]` 튜플 사용을 유지하려면 Entry 반환 필요. PRD 의 원문(`Iterable<EnemyModel>`) 은 부족.
2. **[R1 API] `findBodyCollision` 시맨틱**: 첫 히트 vs 최근접. 현재 코드는 첫 히트(`break`). PRD 에 한 줄 명시 필요.
3. **[R2 tick 순서]** PRD 의 스니펫(`enemyLifecycle → augment → heroCombat → projectiles`) 과 현재 실 순서(`spawn → augment → enemy AI → enemyProj → heroProj → heroAttack`) 중 어느 쪽을 성공 기준으로 할지. **본 리뷰는 현재 순서 보존 권고**.
4. **[R2 이벤트 큐]** system-local 큐 vs 공유 큐. **본 리뷰는 공유 큐 권고**(splitEnemy 같은 재귀 이벤트 때문).
5. **[R3 이벤트 payload]** 단일 `projectile_hit` 에 `targetId?: string` optional 로 갈지, kind-별 별도 payload 로 갈지. **본 리뷰는 별도 payload 권고**(`as` 캐스트 금지).
6. **[R4] hero_attack_resolved 도입 여부**. **본 리뷰는 불필요 권고**.
7. **[R5 분배]** Fanout vs 구독. **본 리뷰는 Fanout 권고**.
8. **[R6 전환 범위]** 모든 sprite 를 일괄 origin(0.5, 1.0) 으로 할지, `feetOriginY` 필드로 per-unit 결정할지. **본 리뷰는 필드 도입 권고** — R8 전에 R6 를 통과시키려면 필요.
9. **[R7 헬퍼]** 시간값 기반 vs 이벤트 관측 기반. **본 리뷰는 이벤트 관측 기반 권고**.
10. **[R8 범위]** GameStateManager/DataManager 제거는 현 PRD 범위 안으로 가능한가. **본 리뷰는 별도 Phase 로 분리 권고**. R8 은 backup/dead-fn/Red Units 수준까지만.
11. **[R1/R8] `LANES` vs `LANE_Y` 이중화**. `src/config/Constants.ts:162` 에 이미 "`LANES.y` 값은 `LANE_Y` 와 맞춰져 있다" 주석이 있지만, presentation 은 여전히 `LANES[lane].y` 를 쓴다(BaseGameWorld.ts:234,295,385,1115). R1 에서 `LANES` 상수를 **완전히 제거**하고 `laneManager.laneY(lane)` 으로 단일화할지 결정 필요.

---

## 결론

PRD R1~R8 는 방향이 옳고 의존 순서도 타당하다. 다만 현재 서술이 **계약 수준의 정밀도**에서 부족하여 실행 시 회귀 위험이 크다. Critic 이 Open Questions 11개를 닫고 Planner 가 이를 PRD 본문에 반영하면, R1 부터 순차 실행이 가능하다.

가장 치명적인 세 가지는 다시 강조한다:
1. **tick 순서는 현재 순서를 보존**해야 한다(§R2).
2. **`EnemyEntry` 단위의 조회가 필요**하므로 `LaneManager.getEnemiesInLane` 반환 타입을 바꿔야 한다(§R1).
3. **`hero_attack` 이벤트와 `hero_attack` 텍스처 키는 별개 네임스페이스**로 취급하여, 이벤트만 제거하고 텍스처 키는 유지해야 한다(§R4).
