# Planner Draft — R1~R8 실행 계획

> 기준: `docs/PRD_ARCHITECTURE_REFACTOR.md`, `docs/ADR.md`(특히 ADR-010/011/012), `CLAUDE.md` 불변식.
> 본 초안은 **grep·파일 통독으로 검증된 사실만** 사용. 추측은 "Open Question" 절로 분리.

---

## 총괄 원칙

### PR 경계
- Phase 1개 = PR 1개 = 세션 1회 분량. Phase 내부는 3~7개 원자 커밋.
- 커밋 간에도 `vitest run src/domain/__tests__/` 통과 유지. 빨간불 상태로 다음 커밋 금지.
- Phase 끝마다 `npx tsc --noEmit` + `npx vite build` + `npx vitest run src/domain/__tests__/` 3종 검증.

### 테스트 전략
- **기존 808+(현 45 테스트 파일) green 유지**가 최우선. Phase 중 빨간불이 뜨면 진도 중단.
- 도메인 신규 구조물(LaneManager, 각 System, Projectile 통합)은 **신규 단위 테스트 먼저, 통합 테스트 후**.
- 프레젠테이션 리팩토링(R5/R6)은 기존 도메인 테스트로 리그레션 1차 방어, 수동 QA(1 게임 완주 + 연습 모드 투사체·프리즈 확인)로 2차 방어.

### 롤백 방법
- Phase별 PR이므로 `git revert <PR merge>` 1회로 롤백 가능.
- 각 Phase 내부 커밋은 "추가→배선→기존 제거"의 3단. 중간 커밋까지는 기존 코드와 병존해 롤백 비용을 낮춘다.
- Dead fn/레거시 파일 삭제(R4/R8)는 해당 Phase의 **마지막 커밋**으로 분리.

### 세션 단위 쪼개기 기준 (예상 4~5 세션)
| 세션 | Phase | 근거 |
|---|---|---|
| S1 | R1 | 모든 이후 Phase 의존. 단일 API로 lane 관련 표현을 lockdown. |
| S2 | R2 | 4개 서브시스템 분리는 L. 중간 커밋 단위 테스트 필수. |
| S3 | R3 + R4 | R3가 끝나야 R4 가능. R4는 S. 연결 세션이 자연스럽다. |
| S4 | R5 + R6 (R7은 여유 있으면 포함) | 둘 다 presentation 측. 동일 mental model에서 처리. |
| S5 | R7(미완 시) + R8 | R7 헬퍼 정리 + 레거시 전수조사·삭제는 맨 마지막. |

### 불변식 보호 (CLAUDE.md 재확인)
- Kill 경로: **항상 `processKill() → beginDyingFor(id, events)`**. `removeEnemy()`는 state-machine 종료/despawn 경유만.
- Lane 쿼리: **R1 이후 `LaneManager`만** 통과. 다른 곳 직접 접근 0.
- `as any` / `as unknown` 금지 — discriminated union 확장으로 해결.
- 도메인에 Phaser import 금지(`grep -r 'phaser' src/domain/`).
- GDD 수치 변경 시 `BalanceConstants.ts` 동기화.

---

## R1: LaneManager 추출

| 항목 | 내용 |
|---|---|
| **목적** | 분산된 lane 접근(11곳)을 단일 API로 통합. 이후 Phase의 기반. |
| **사전 조건** | 없음 (가장 먼저). |
| **크기** | M (500~700 LOC 이동 + 신규 테스트 10개 내외) |
| **예상 세션** | 1 |

### 공개 API (PRD 시그니처를 실제 호출과 매핑)

```ts
// src/domain/services/LaneManager.ts
export interface EnemyEntryView { model: EnemyModel; behavior: IEnemyBehavior }

export class LaneManager {
  // 구조 조회
  getLaneOfEnemy(id: string): Lane | null;
  getEnemiesInLane(lane: Lane): ReadonlyMap<string, EnemyEntryView>;  // GameController 현 getEnemiesInLane 4호출 대체
  getAllEnemies(): ReadonlyMap<string, EnemyEntryView>;                // CombatPipeline.getAllEnemies 대체용
  countInLane(lane: Lane): number;

  // 이동
  addEnemy(id: string, entry: EnemyEntryView): void;                   // GameController.addEnemy 이주
  removeEnemy(id: string): void;                                       // despawn 시 사용 (직접 kill 금지 불변식 유지)
  moveEnemyToLane(id: string, toLane: Lane): void;                     // Shifter — 내부에서 model.setLane() 포함
  clearAll(): void;

  // Y 좌표
  laneY(lane: Lane): number;                                           // LANE_Y[lane] proxy
  pickSpawnY(lane: Lane): number;                                      // EnemyFactory.subLanePointer 이주 — round-robin
  virtualSublanes(lane: Lane): readonly [number, number, number];

  // 충돌 쿼리 (lane 내 첫 충돌 반환 — 결정 근거는 아래)
  findBodyCollision(
    lane: Lane,
    x: number, y: number,
    radius: number,
    ignoreDying?: boolean  // 기본 true (isTargetable 필터)
  ): EnemyEntryView | null;
}
```

### 파일 변경 맵
- **신설**: `src/domain/services/LaneManager.ts`, `src/domain/__tests__/services/LaneManager.test.ts`
- **수정**:
  - `src/domain/services/GameController.ts` — `enemiesByLane` 필드 제거, `this.laneManager` 위임. `addEnemy/removeEnemy/getEnemiesInLane/updateEnemyLane/clearAllEnemies` 내부 구현을 LaneManager 호출로 교체. `processHeroProjectiles` 충돌 루프 → `laneManager.findBodyCollision`.
  - `src/domain/services/EnemyFactory.ts` — `subLanePointer` 제거, 생성 시 `laneManager.pickSpawnY(lane)`만 호출하도록 생성자에서 주입. (또는 LaneManager를 factory 밖에 두고 `createEnemy(type, wave, lane, isElite, spawnY)`로 시그니처 변경 — 아래 Open Question 참조).
  - `src/domain/combat/IDamageModifier.ts` — `getEnemiesInLane` / `getAllEnemies` 시그니처 타입을 LaneManager 반환 타입과 일치시킨다. 기존 callsite(`ChainLightningModifier.ts`)는 그대로 동작.
  - `src/domain/services/GameController.createActionContext` — `shiftLane` 구현을 `laneManager.moveEnemyToLane` 한 줄로.
- **삭제**: 없음(이번 Phase에서는).

### 작업 단위 (3~5 커밋, 각 100~250 LOC)
1. `LaneManager` 스켈레톤 + 단위 테스트(add/remove/getEnemiesInLane/moveEnemyToLane/pickSpawnY/laneY).
2. `LaneManager.findBodyCollision` 추가 + 테스트 (여러 적 배치 상황, dying 무시, 빈 결과).
3. GameController에 `laneManager` 주입, 내부 lane helper들을 위임으로 교체. 기존 테스트 green 확인.
4. EnemyFactory의 `subLanePointer`를 LaneManager로 이관 (생성자 주입).
5. `processHeroProjectiles` 충돌 루프 교체 + hit 경로 회귀 테스트.

### 공개 API / 시그니처 변경
- GameController 외부 public 메서드 변경 없음(내부 캡슐화만).
- `EnemyFactory` 생성자에 `LaneManager` 주입 필요 → 호출자 `GameController.constructor` 단 1곳 수정.

### 이벤트/타입 변경
- 없음.

### 테스트 전략
- **신규**: `LaneManager.test.ts` — add/remove, shiftLane, pickSpawnY 3회 round-robin, findBodyCollision(맞음·빗나감·dying 적 무시·여러 후보 중 첫 충돌).
- **기존 green 유지**: `GameController.actionContext.test.ts`, 각 behavior 테스트, `EnemyStateMachine.test.ts`. 특히 Shifter 테스트는 updateEnemyLane 경로 — 반드시 통과 확인.

### 검증 포인트
- `grep -rn "enemiesByLane\|subLanePointer" src/domain/services/ | wc -l` = **0** (LaneManager 파일 제외) 이어야 함.
- 기존 45 테스트 파일 green.
- 빌드 + 타입체크 무경고.

### 리스크 & 완화
- **R1-R**: 충돌 쿼리 동작이 달라져 투사체 hit 타이밍이 미묘하게 변할 가능성. → 기존 `processHeroProjectiles`의 루프 순서(첫 targetable 맞춤)를 `findBodyCollision`이 **결정적으로 동일 순서**로 보장. 결정: Map 순회 순서(insertion order)를 그대로 유지하고 `break` 시점도 동일 — 즉 "첫 충돌"을 반환(최근접 아님). PRD 질문에 대한 결정.
- **R1-R2**: EnemyFactory가 lane 외부 의존(LaneManager) 갖게 되어 순환 가능. → LaneManager는 pure domain service(HeroModel 등과 동급). 순환 없음.

### 성공 기준
- GameController에서 `this.enemiesByLane` / `LANE_SUBLANES_Y` 직접 접근 **0회**.
- LaneManager 단위 테스트 **10+ 케이스 통과**.
- 기존 도메인 테스트 45 파일 green.

---

## R2: GameController 서브시스템 분리

| 항목 | 내용 |
|---|---|
| **목적** | 1,050 LOC god object를 얇은 오케스트레이터(≤350 LOC)로 축소. 4 시스템으로 책임 분리. |
| **사전 조건** | R1 완료 (LaneManager가 각 시스템에 주입된다). |
| **크기** | L (기존 GameController 대부분 재배치) |
| **예상 세션** | 1 |

### SystemContext (데이터 흐름 + 사이드 이펙트 순서)

```ts
// src/domain/services/systems/SystemContext.ts
export interface SystemContext {
  // 주입된 도메인 객체
  readonly hero: HeroModel;
  readonly gate: GateModel;
  readonly lanes: LaneManager;
  readonly clock: GameClock;
  readonly combat: CombatCalculator;
  readonly augment: AugmentService;
  readonly augmentProc: AugmentEffectProcessor;
  readonly scoreService: ScoreService;
  readonly xpService: XPLevelService;

  // 틱 파라미터
  readonly deltaMs: number;
  readonly elapsedMs: number;
  readonly practiceMode: boolean;

  // 출력 슬롯
  readonly events: GameEvent[];

  // 공유 mutator (Kill 불변식 단일 창구)
  processKill(enemy: EnemyModel): void;                 // onKill: 점수/XP/level-up 이벤트
  beginDying(enemyId: string): void;                    // always pair with processKill
  enqueueRemoval(enemyId: string): void;                // 단, removal은 EnemyLifecycleSystem만 실행
}
```

### tick 순서 보존 (현 구조 1:1 매핑)

현재:
```
processSpawning → processAugmentEffects → processEnemies → processEnemyProjectiles → processHeroProjectiles → processHeroAttack
```

R2 후:
```ts
class GameController {
  tick(deltaMs): TickResult {
    const ctx = this.buildContext(deltaMs);
    // 1. 영웅 내부 틱(쿨다운/버프)은 오케스트레이터가 유지 — state 결합도 낮음
    this.hero.tickCooldowns(deltaMs);
    this.hero.tickBuffs(deltaMs);
    // 2~6. 서브시스템은 순서 고정
    if (!this.practiceMode) this.lifecycle.tickSpawn(ctx);
    this.augmentApplier.tick(ctx);       // (snapshot은 ctx.lanes.getAllEnemies()로 생성)
    this.lifecycle.tickEnemies(ctx);     // 기존 processEnemies — AI + 상태머신 + dying
    this.projectiles.tickEnemy(ctx);     // enemy→gate
    this.projectiles.tickHero(ctx);      // hero→enemy
    this.heroCombat.tick(ctx);           // windup 해결 + 새 windup 시작
    // 7. 종료 판정 — 오케스트레이터 유지
    if (!this.practiceMode && this.gate.isDestroyed()) { ... }
    return { events: ctx.events, elapsedMs: this.elapsedMs };
  }
}
```

**주의**: 현 코드의 `enemySnapshot`은 `processAugmentEffects`가 재사용. R2에서는 `AugmentApplierSystem.tick`가 필요 시 자체적으로 `lanes.getAllEnemies()` 순회하여 생성. 스냅샷 해시/인스턴스 기반 비교 테스트는 현재 없으므로 허용.

### 파일 변경 맵
- **신설**:
  - `src/domain/services/systems/EnemyLifecycleSystem.ts` (processSpawning + processEnemies + beginDyingFor + removal 큐)
  - `src/domain/services/systems/HeroCombatSystem.ts` (processHeroAttack + resolvePendingHeroAttack + findNearestTarget + applyDamageToTarget + applyAttackAugmentEffects + processTargetReactions)
  - `src/domain/services/systems/ProjectileSystem.ts` (processEnemyProjectiles + processHeroProjectiles + spawnEnemyProjectile + applyGateDamage 공유)
  - `src/domain/services/systems/AugmentApplierSystem.ts` (processAugmentEffects)
  - `src/domain/services/systems/SystemContext.ts`
  - 각 단위 테스트 `src/domain/__tests__/systems/*.test.ts` (4파일, 시스템별 해피패스 + 경계).
- **수정**:
  - `src/domain/services/GameController.ts` — 서브시스템 4개 주입, `tick()`을 6라인 오케스트레이터로 축소. 공개 API(`getLevel/getScore/tick/addAugment/useSkill` 등) 시그니처 **불변**.
  - `src/domain/services/GameController.createActionContext` → `EnemyLifecycleSystem` 내부로 이동(behavior가 호출하므로). 단 일부 ctx 메서드(spawnClone 등)는 LifecycleSystem에서 생성.
- **삭제**: 없음(이번 Phase에서는).

### 작업 단위 (5~7 커밋)
1. `SystemContext` 인터페이스 + `GameController.buildContext` 골격.
2. `EnemyLifecycleSystem` 추출 — 단위 테스트 green.
3. `ProjectileSystem` (두 타입 병존, 통합은 R3) — 단위 테스트.
4. `HeroCombatSystem` 추출 — 단위 테스트. (hero_attack legacy emit은 이 시스템으로 이동, R4에서 제거).
5. `AugmentApplierSystem` 추출.
6. GameController `tick()` 축소 + 통합 회귀(`npx vitest run src/domain/__tests__/`).

### 공개 API / 시그니처 변경
- GameController 공개 API 시그니처 **불변**.
- 테스트 전용 API(`injectEnemyForTest`, `createActionContextForTest`)도 유지. 내부만 LaneManager/Lifecycle로 위임.

### 이벤트/타입 변경
- 없음.

### 테스트 전략
- **신규**: 각 시스템별 단위 테스트 (context fake/stub 주입, 단일 tick 검증).
- **기존**: `AugmentAndBehavior.test.ts`, `EnemyStateMachine.test.ts`, `GameController.actionContext.test.ts` 전부 green. 특히 `createActionContextForTest`는 EnemyLifecycleSystem 내부에서도 노출되도록 유지(테스트 시그니처 불변).

### 검증 포인트
- `wc -l src/domain/services/GameController.ts` **≤ 350**.
- 각 System 파일 **≤ 300 LOC** 목표.
- 45 테스트 파일 green.
- build + tsc --noEmit 무경고.

### 리스크 & 완화
- **R2-R1**: System 간 공유 상태(pendingHeroAttack, pending dying, removal queue) 경쟁. → 상태는 **시스템 내부에만** 보관. 교차 질의는 `ctx.lanes` / `ctx.hero`만. "A가 적을 kill → B가 그 적을 참조" 케이스는 `ctx.beginDying` 직후에 LaneManager에서 바로 소거하지 말고, Lifecycle tick 말미에서 despawn.
- **R2-R2**: tick 순서 변경이 augment/combat 타이밍 회귀 유발. → 시스템 tick을 **현 processXxx 호출 순서와 동일**하게 고정. 회귀 발견 즉시 수정.
- **R2-R3**: createActionContext가 여러 시스템에 얽혀 분리 난해. → Lifecycle이 소유하고, 시스템 간 공유 필요 시 `ctx.enqueueChildSpawn` 같은 **명시적 ctx 메서드 3~4개**로 노출.

### 성공 기준
- GameController ≤ 350 LOC.
- 각 시스템 단독 단위 테스트 통과 (context fake 주입).
- 기존 통합 테스트 전부 green.

---

## R3: Projectile 통합

| 항목 | 내용 |
|---|---|
| **목적** | `HeroProjectile` / `EnemyProjectile` 이중 Map·이중 tick을 단일 `Projectile` + `ProjectileSystem.tick`로 통합. |
| **사전 조건** | R1(LaneManager.findBodyCollision), R2(ProjectileSystem 골격 존재). |
| **크기** | M |
| **예상 세션** | 0.5~1 |

### Projectile discriminator 초안

```ts
// src/domain/models/Projectile.ts
export type ProjectileKind =
  | { kind: 'hero_to_enemy'; lane: Lane; damage: number; isCrit: boolean; targetId?: string }
  | { kind: 'enemy_to_gate'; lane: Lane; damage: number; fromEnemyId: string };

export interface Projectile {
  id: string;
  x: number; y: number;
  vx: number; vy: number;   // px/s
  traveledMs: number;
  kind: ProjectileKind;
}
```

**R3 스코프 **밖**** (명시 — 미래 확장 여지):
- Homing / tracking — 현재 공격은 전부 straight-line(ADR-011). 추후 필요 시 `ProjectileKind`에 `{ kind: 'hero_homing'; ... }` 추가로 대응.
- 다중 피어스 / 관통 — AugmentEffectProcessor projectile_pierce는 별도 모디파이어. projectile 자체 API에 피어스 카운트 필드를 넣는 건 다음 단계.
- Split 투사체 / 중력 / parabolic — 현재 없음. 동일 정책.

### 이벤트 통합

| 현재 | R3 후 |
|---|---|
| `enemy_projectile_spawned` / `enemy_projectile_hit_gate` / `enemy_projectile_expired` | `projectile_spawned(kind='enemy_to_gate')` / `projectile_hit_gate` / `projectile_expired` |
| `hero_projectile_spawned` / `hero_projectile_hit` | `projectile_spawned(kind='hero_to_enemy')` / `projectile_hit_enemy` |

**GameEvent union diff** (예):
```ts
// 삭제
| { type: 'enemy_projectile_spawned'; ... }
| { type: 'enemy_projectile_expired'; ... }
| { type: 'enemy_projectile_hit_gate'; ... }
| { type: 'hero_projectile_spawned'; ... }
| { type: 'hero_projectile_hit'; ... }

// 추가
| { type: 'projectile_spawned'; projectileId: string; kind: 'hero_to_enemy' | 'enemy_to_gate'; lane: Lane; x: number; y: number; damage: number; /* kind-specific fields optional */ targetId?: string; fromEnemyId?: string }
| { type: 'projectile_hit_enemy'; projectileId: string; targetId: string; x: number; y: number }
| { type: 'projectile_hit_gate'; projectileId: string; damage: number }
| { type: 'projectile_expired'; projectileId: string }
```

### 파일 변경 맵
- **신설**: `src/domain/models/Projectile.ts`, 단위 테스트.
- **수정**:
  - `src/domain/services/systems/ProjectileSystem.ts` — 단일 `Map<string, Projectile>`, `tick(ctx)` 하나. 내부 switch on `kind`.
  - `src/domain/services/GameController.ts` — `getHeroProjectiles` / `getEnemyProjectiles` public getter를 통합(`getProjectiles(kind?)`) 또는 양쪽 유지(BC 우선, 아래 결정).
  - `src/presentation/BaseGameWorld.ts` — `onEnemyProjectile*` / `onHeroProjectile*` 분기 사라지고 `onProjectileSpawned(kind)` / `onProjectileHitEnemy` / `onProjectileHitGate` / `onProjectileExpired`로 축소. `syncEnemyProjectiles` / `syncHeroProjectiles`도 `syncProjectiles` 하나로.

**BC 결정**: `getHeroProjectiles()` / `getEnemyProjectiles()` 는 **keep** (필터링하여 반환). presentation 기존 `sync*` 2분기를 그대로 쓰는 전략도 가능하지만, R5 렌더러 분리와 겹치므로 **presentation 측은 R3에서 같이 단일 `ProjectileRenderer`로**(아래 R5와 맞물림). 최종 결정: presentation은 R3에서 최소 수정(이벤트명/필드 이름만 대응), 렌더러 클래스 분리는 R5.

### 작업 단위 (4~5 커밋)
1. `Projectile` 도메인 모델 + 단위 테스트.
2. `ProjectileSystem.tick` 재작성 (두 kind 모두 처리) + 테스트.
3. GameEvent union 업데이트 + 프레젠테이션 이벤트 핸들러 리네임(직접 교체). 테스트: 프레젠테이션 쪽은 수동 QA.
4. 기존 `EnemyProjectile` / `HeroProjectile` interface 및 이중 Map 삭제.
5. 회귀 검증 + 기존 테스트 파일에서 이벤트명 사용하는 곳 grep 후 수정.

### 테스트 전략
- **신규**: `ProjectileSystem.test.ts` — 두 kind별 spawn/move/hit/expire + 같은 프레임 다중 발사.
- **기존**: `EnemyStateMachine.test.ts`는 이벤트명을 직접 검증 — 업데이트 필요. grep: `enemy_projectile_`, `hero_projectile_` 테스트 파일 내 존재 여부 확인 필수.

### 검증 포인트
- `grep -rn "enemy_projectile_\|hero_projectile_" src/domain/ src/presentation/` = **0** (모두 `projectile_*`로 치환).
- 이중 Map 제거 확인: `grep "enemyProjectiles\|heroProjectiles" src/domain/services/` = 0.

### 리스크 & 완화
- **R3-R1**: presentation이 양쪽 스프라이트 Map을 유지 — 이벤트 기반 리네임 시 누락 스프라이트 발생. → 프레젠테이션은 여전히 kind로 분기하여 2개 스프라이트 Map을 유지(R5에서 정리).
- **R3-R2**: freeze_ball / arrow_red 스프라이트 교체 로직이 kind에 따라 갈라짐 — 이벤트 페이로드에 `kind` 필드 필수.

### 성공 기준
- `src/domain/` 내 projectile 타입 **1종**(`Projectile` + `ProjectileKind` union).
- ProjectileSystem 코드 중복 0.
- 새 projectile 타입 추가 시 `ProjectileKind` union 확장 + `ProjectileSystem.tick` case 1개만 필요.

---

## R4: hero_attack Legacy 이벤트 제거

| 항목 | 내용 |
|---|---|
| **목적** | 중복 `hero_attack` 이벤트 삭제 (emit 3곳 + no-op consumer 1곳). |
| **사전 조건** | R3 완료 (단독 가능하지만, projectile 이벤트 정리와 함께 묶는 편이 자연스러움). |
| **크기** | S |
| **예상 세션** | 0.25 (R3과 동일 세션 내 처리 권장) |

### 확정 사실 (grep)
- Emit: GameController.ts 763(windup 직후), 913(reflect 경로), 926(applyDamageToTarget 직후). **총 3곳.**
- Consumer: BaseGameWorld.ts 569~572 — `hero_attack`는 이미 **no-op**(legacy 주석). `hero_attack_windup`만 실제 애니메이션 트리거.
- 테스트에서 `hero_attack` 이벤트 검증: 기본 behavior/reflector 등 일부 통합 테스트가 존재할 가능성 있으므로 R4 실행 시 `grep -rn "'hero_attack'" src/domain/__tests__/` 선행.

### 파일 변경 맵
- **수정**:
  - `src/domain/services/GameController.ts` (R2 후엔 `HeroCombatSystem.ts`): emit 3곳 전부 삭제. `GameEvent` union에서 `hero_attack` variant 삭제.
  - `src/presentation/BaseGameWorld.ts`: switch `case 'hero_attack'` 블록(569~572) 삭제.
  - 테스트: grep 결과에 따라 검증 assertion 제거.

### 작업 단위 (2~3 커밋)
1. 테스트에서 `hero_attack` 이벤트 의존 제거(필요 시).
2. GameEvent union에서 `hero_attack` 제거 + emit 3곳 삭제 + consumer no-op 삭제.
3. tsc --noEmit + vitest + build 통과 확인.

### 이벤트/타입 변경
```ts
// 삭제
| { type: 'hero_attack'; targetId: string }
```

### 테스트 전략
- grep으로 테스트 의존 제거 후 green 확인.

### 검증 포인트
- `grep -rn "hero_attack'" src/` = 테스트·소스 모두 0(설계상 `hero_attack_windup`만 남음).

### 리스크 & 완화
- **R4-R1**: reflect 경로에서 `hero_attack` 2연속 emit으로 무언가를 동기화하던 숨은 consumer. → grep 전수 후 제거. 숨은 consumer 없음을 확인(현 코드에서는 BaseGameWorld no-op만 존재).

### 성공 기준
- GameEvent union에 `hero_attack` 없음.
- `hero_attack_windup`만 애니메이션 트리거.
- 808+ 테스트 green.

---

## R5: Presentation 렌더러 분리

| 항목 | 내용 |
|---|---|
| **목적** | BaseGameWorld 1,143 LOC → 500 LOC. 렌더러 4개로 책임 분리. |
| **사전 조건** | R2(이벤트 분배 경로는 이미 정돈), R3(projectile 이벤트 단일화 권장). |
| **크기** | L |
| **예상 세션** | 1 |

### 렌더러 인터페이스 초안

```ts
// src/presentation/renderers/IRenderer.ts
export interface IRenderer {
  /** 씬 create 단계에서 호출 — 이 렌더러가 가질 Phaser 오브젝트(그래픽스 등) 생성. */
  init(scene: Phaser.Scene): void;
  /** 스프라이트 라이프사이클: 도메인이 spawn 이벤트를 emit했을 때. */
  onSpawn?(event: GameEvent): void;
  /** 스프라이트 라이프사이클: despawn / hit / expired / killed. */
  onDespawn?(event: GameEvent): void;
  /** 매 tick — 도메인 상태에서 렌더 좌표 동기화. */
  syncPositions(ctx: RenderContext): void;
  /** 단일 dispatch — switch(event.type) 가 아닌 렌더러별 handleEvent 위임. */
  handleEvent(event: GameEvent): void;
  /** 씬 shutdown. */
  destroy(): void;
}

export interface RenderContext {
  readonly gameController: GameController;
  readonly elapsedMs: number;
}
```

### 렌더러 분해

| 클래스 | 담당 | 수용 코드 |
|---|---|---|
| `EnemyRenderer` | 스프라이트 맵 + state-machine 애니 + 틴트 + health bar + dying blink | `onEnemySpawned`, `onEnemyDamaged`, `onEnemyKilled`, `syncEnemies`, `syncStateMachineAnim`, `updateEnemyHealthBar`, `restoreEnemyTint`, `onBerserk`, `onCloneSpawned`, `onReflectStart/End` |
| `ProjectileRenderer` | 적+영웅 투사체 스프라이트 (R3 kind로 분기) | `onEnemyProjectile*`, `onHeroProjectile*`, `syncEnemyProjectiles`, `syncHeroProjectiles` (R3 후엔 단일 `sync`) |
| `HeroRenderer` | hero sprite + playHeroAttack + 스킬 이펙트 호스트 + buffAura | `createHero`, `syncHero`, `playHeroAttack`, `animateHeroMove`, `showBuffAura`, `showSkillEffect`(effect wrapper) |
| `EffectRenderer` | 순수 이펙트(showSlash/showImpact/freeze_impact/portal) wrapper | `onPortalCreated`, freeze_impact 처리 |

BaseGameWorld 잔여: `create()`(배경/랜드/벽/타워/타일 + 각 렌더러 `init` 호출), `update()`(controller.tick → events → renderers.forEach(r => r.handleEvent) + renderers.forEach(syncPositions)). HUD는 추상 그대로.

### 파일 변경 맵
- **신설**: `src/presentation/renderers/IRenderer.ts`, `EnemyRenderer.ts`, `ProjectileRenderer.ts`, `HeroRenderer.ts`, `EffectRenderer.ts`.
- **수정**: `src/presentation/BaseGameWorld.ts` — 렌더러 목록 보유 + 위임.

### 작업 단위 (6~7 커밋)
1. `IRenderer` + `RenderContext`.
2. `EnemyRenderer` 추출.
3. `ProjectileRenderer` 추출.
4. `HeroRenderer` 추출.
5. `EffectRenderer` 추출.
6. BaseGameWorld 통합/축소.
7. 수동 QA: 1 게임 완주 + practice 모드에서 freeze_ball + archer 사격 + bandit kill 애니메이션 확인.

### 공개 API / 이벤트 변경
- 이벤트는 변경 없음(이미 이벤트 주도).
- BaseGameWorld protected 메서드 중 자식이 override하는 것(`onGameEvent` 등)은 유지.

### 테스트 전략
- 렌더러는 Phaser 의존 → 단위 테스트 부담 큼. 기존 도메인 테스트로 간접 검증 + **수동 QA 체크리스트**로 회귀 방어:
  - bandit (state-machine) 적 1회 wave 도달 → walk/attack/attacked/death/blink 전환.
  - 신부로 freeze_ball 1회 — 투사체 스프라이트 + freeze_impact 애니메이션.
  - knight로 기본 공격 — 공속에 맞춰 hero_attack 애니 완주.
  - skill Q/W/E/R 각 1회 — 이펙트 정상 출력.

### 검증 포인트
- `wc -l src/presentation/BaseGameWorld.ts` **≤ 500**.
- 각 렌더러 파일 **≤ 300 LOC**.
- 수동 QA 체크리스트 4항 pass.

### 리스크 & 완화
- **R5-R1**: 렌더러 간 의존(buffAura는 hero sprite 기준) — HeroRenderer가 `getHeroSprite()` 노출하여 EffectRenderer에서 참조. 또는 buffAura는 HeroRenderer 내부 유지.
- **R5-R2**: state-machine 전환 sync 로직이 EnemyRenderer에 갇혀 테스트 어려움. → 핵심 전이 로직(key 선택)은 순수 함수로 분리(`pickAnimKey(state, config.stateMachine)`) — 단위 테스트 가능.

### 성공 기준
- BaseGameWorld ≤ 500 LOC. 각 렌더러 ≤ 300 LOC.
- 수동 QA 체크리스트 pass.
- 도메인 테스트 전부 green.

---

## R6: 스프라이트 Origin 통일

| 항목 | 내용 |
|---|---|
| **목적** | State-machine 적 vs legacy 적의 origin(0.75 vs 1.0) 혼재 해소. 투사체 bbox 충돌과 시각 몸통 불일치 제거. |
| **사전 조건** | R5 권장(EnemyRenderer로 집중되면 수정 1곳). 독립 실행 가능. |
| **크기** | S-M |
| **예상 세션** | 0.5 |

### 현재 사실 (grep)
- state-machine 적은 **`basic`(bandit) 1종만** (`HeroRenderConfig.ts`).
- 나머지 10종(rush/tank/split/split_child/shifter/berserker/phantom/reflector/tunneler/archer/thrower)은 `enemy_*_run` 레거시 스프라이트 + origin(0.5, 0.75).
- hero는 origin(0.5, 0.75) — BaseGameWorld.ts:376 `this.heroSprite.setOrigin(0.5, 0.75)`.
- 결정 분기: `sprite.setOrigin(0.5, useStateMachine ? 1.0 : 0.75)` — BaseGameWorld.ts:728.

### 조사 절차
1. legacy enemy 10종 스프라이트 이미지를 실제 열어 "발"이 캔버스 하단에 닿아 있는지 시각 확인(Assets 폴더).
2. 발이 닿아 있음 → origin(0.5, 1.0)로 전환해도 위치 이동 없음.
3. 발이 캔버스 중앙/상단이면 → 유닛별 `feetOffset` 필드를 `EnemyRenderConfig`에 추가하여 fallback.

### 결정 전략
- **전면 전환(이상)**: 모든 유닛 origin(0.5, 1.0), model.y = 발 좌표. 프리젠테이션 분기 삭제.
- **feetOffset fallback(안전)**: `EnemyRenderConfig.feetOffsetPx?: number` — origin(0.5, 1.0)로 통일하되 캔버스 여백만큼 `sprite.y += feetOffset`으로 보정. 이후 에셋 교체 시점에 feetOffset을 0으로 돌려 정리.

### 파일 변경 맵
- **수정**:
  - `src/domain/constants/HeroRenderConfig.ts` — `EnemyRenderConfig.feetOffsetPx` 추가(optional).
  - `src/presentation/BaseGameWorld.ts` 또는 (R5 후) `src/presentation/renderers/EnemyRenderer.ts` — origin 분기 제거, feetOffsetPx 적용.
  - `src/presentation/BaseGameWorld.createHero` — hero origin(0.5, 1.0)로 변경(hero도 동일 규약).

### 작업 단위 (2~3 커밋)
1. legacy enemy 10종 스프라이트 조사 보고(.omc/plans/r6-sprite-audit.md) + feetOffsetPx 값 결정.
2. `EnemyRenderConfig.feetOffsetPx` 도입 + origin 분기 제거 + hero origin 전환.
3. 수동 QA: 전 enemy 1종씩 스폰 → 발이 레인 중앙 선에 닿는지 확인.

### 테스트 전략
- Phaser 렌더 영역이라 단위 테스트 어려움. 도메인 테스트는 model.y 불변식만 검증 가능.
- **수동 QA 필수**: 각 enemy 타입 스폰 후 투사체 hit(bbox y == enemyBodyOffsetY 기준) 위치가 시각 몸통 중앙과 일치하는지.

### 검증 포인트
- `grep -n "setOrigin(0.5, 0.75)" src/presentation/` = **0**.
- 모든 enemy type 수동 QA pass.

### 리스크 & 완화
- **R6-R1**: legacy 스프라이트 캔버스 레이아웃이 타입별로 달라 전면 전환 불가. → feetOffset fallback으로 커버. R8에서 LF2 자산으로 전면 교체 시 feetOffset 0으로 정리.
- **R6-R2**: hero origin 변경으로 skill 이펙트(effect.showKnightQEffect 등) 좌표가 어긋남. → hero origin 변경 커밋에서 각 skill wrapper 좌표를 기준에 맞춰 조정.

### 성공 기준
- `setOrigin(0.5, 0.75)` 리터럴 src 전체에서 0.
- 전 enemy 발이 레인 중앙 y에 정확히 위치.

---

## R7: 테스트 타이밍 헬퍼

| 항목 | 내용 |
|---|---|
| **목적** | `FIRST_HIT_MS` 같은 hidden timing 가정을 헬퍼로 숨겨 테스트-구현 결합 완화. |
| **사전 조건** | 없음. R1~R2 후에 진행하면 SystemContext에도 맞추기 쉬움. |
| **크기** | S |
| **예상 세션** | 0.25 |

### PRD 정정 (grep 결과)
- PRD는 "FIRST_HIT_MS 사용처 4곳"이라고 적었으나, 실제 grep 결과:
  - `src/domain/__tests__/integration/EnemyStateMachine.test.ts` — **1파일, 2회 참조** (정의 + 사용).
  - 다른 src/ 파일: **0**.
- 결론: 단일 파일 헬퍼 적용으로 끝난다. PRD의 "4곳"은 혼동.

### 헬퍼 API

```ts
// tests/helpers/game.ts
export function triggerFirstHeroHit(gc: GameController): void;    // cooldown + windup 모두 진행
export function spawnEnemyAt(gc: GameController, type: EnemyType, lane: Lane, x: number): EnemyModel;
export function advanceTo(gc: GameController, elapsedMs: number): void;
```

### 파일 변경 맵
- **신설**: `src/domain/__tests__/helpers/game.ts` (루트 `tests/`가 아니라 도메인 테스트와 같은 경로 추천) + `helpers/game.test.ts`.
- **수정**: `EnemyStateMachine.test.ts` — `FIRST_HIT_MS`/`tick(FIRST_HIT_MS)` 사용 지점 헬퍼로 대체.

### 작업 단위 (2 커밋)
1. 헬퍼 구현 + 자체 단위 테스트.
2. `EnemyStateMachine.test.ts` 리팩토링 + 전체 vitest 통과.

### 성공 기준
- 소스에서 `FIRST_HIT_MS` 매직 넘버 0.
- 기존 테스트 green.

---

## R8: 레거시 대청소

| 항목 | 내용 |
|---|---|
| **목적** | `src/behaviors/`, `src/entities/`, `src/data/`, `*.backup`, dead fns 정리. |
| **사전 조건** | R1~R7 완료. 새 구조 정착 후에만 진행. |
| **크기** | M (파일 조사 + 삭제 + 테스트 스캔) |
| **예상 세션** | 0.5~1 |

### 전수 조사 결과 (현 grep, R8.3 사전 조사로 채택 가능)

| 위치 | 참조자 (non-test) | 판정 |
|---|---|---|
| `src/scenes/GameScene.ts.backup` | 없음 | **즉시 삭제** |
| `src/presentation/BaseGameWorld.ts:504 showProjectileTrail` | 호출 0 | **즉시 삭제** |
| `src/behaviors/HeroBehavior.ts` / `KnightBehavior.ts` / `ArcherBehavior.ts` / `index.ts` | 참조자 검색: 비테스트 런타임 경로에서 호출 **발견 안 됨**. `createHeroBehavior` 호출자 grep = 0. | **Dead 확정 → 디렉토리 통째 삭제 가능** |
| `src/entities/Entity.ts`, `Attack.ts`, `Hero.ts`, `Gate.ts`, `enemies/`, `heroes/`, `skills/` | `src/managers/GameStateManager.ts`, `src/entities/Hero.ts`(Gate 내부), `src/entities/Gate.ts`(self) | **GameStateManager 체인 전체와 함께 검토** |
| `src/data/IGameDataSource.ts`, `MemoryDataSource.ts`, `EnemyData.ts`, `HeroData.ts`, `UpgradeData.ts` | `src/managers/DataManager.ts` | **`DataManager`가 BootScene에서 `dataManager.initialize()` 호출**(BootScene.ts:5,415). 런타임 경로에 들어있으므로 **즉시 삭제 금지**. |
| `src/managers/GameStateManager.ts` | `scenes/MenuScene.ts`, `scenes/BootScene.ts`, `scenes/GameOverScene.ts`, `scenes/UIScene.ts`, `ui/SkillPanel.ts`, `ui/StatsPanel.ts`, `entities/*` | **적극 사용 중**. 신 아키텍처(GameController)와 병존하는 구세력. 실 gameplay 경로 연결 여부는 별도 조사 필요(아래 Open Question). |
| `src/managers/DataManager.ts` | BootScene, GameStateManager, 레거시 entities | 위와 동일. 런타임 경로. |
| BootScene Red Units 로딩 (enemy_pawn/lancer 등) + anim 정의 | BaseGameWorld, ENEMY_RENDER_CONFIGS(legacy 10종) | **state-machine 전환 전까지 유지** |
| `EnemyRenderConfig.stateMachine?` optional | basic만 존재 | **전 enemy 전환 후 required** (차기 과제) |
| Legacy noop 주석/`// Legacy event` | BaseGameWorld `hero_attack` no-op — **R4에서 이미 제거** | 재확인만 |

**결정**:
- R8은 **"비교적 쉬운 dead만" 정리**: backup/showProjectileTrail/`src/behaviors/`.
- `src/entities/`, `src/data/`, `src/managers/`는 **gameplay 경로 재조사 후** Phase를 분리하여 별도 진행(R8.B 또는 R9). 섣부른 삭제는 BootScene/HeroSelect/GameOver 플로우를 파괴할 위험.

### 작업 단위 (4~5 커밋)
1. `src/scenes/GameScene.ts.backup` 삭제.
2. `BaseGameWorld.showProjectileTrail()` 메서드 + 이어지는 주석 섹션 삭제.
3. `src/behaviors/` 디렉토리 전수 grep 재확인(런타임 경로 0 확정) → 디렉토리 삭제.
4. (선택) `src/managers/` / `src/entities/` / `src/data/` 사용 경로 보고서 `.omc/plans/legacy-runtime-audit.md` 작성 — 삭제는 별 Phase.
5. `hero_attack` 주석/no-op 재grep으로 잔재 0 확인.

### 테스트 전략
- 디렉토리 삭제 후 `npx tsc --noEmit` → 실 참조자 있으면 즉시 드러남.
- `npx vite build` 성공 필수(실제 런타임 경로 검증).
- 도메인 테스트 + `src/managers/__tests__/GameStateManager.test.ts`도 green 유지.

### 검증 포인트
- `find src -name "*.backup"` = 0.
- `grep -rn "showProjectileTrail" src/` = 0.
- `ls src/behaviors/` 존재하지 않음.
- tsc + build + vitest 3종 green.

### 리스크 & 완화
- **R8-R1**: `src/behaviors/` 삭제 시 테스트/씬에서 숨은 참조. → 삭제 전 `grep -rln "from.*'../behaviors/"` 재확인.
- **R8-R2**: `src/managers/GameStateManager.ts` 삭제 유혹. → **이번 Phase에서는 건드리지 않음**. 차기 Phase에서 gameplay 경로(MenuScene/UIScene/SkillPanel 등)를 domain 기반으로 전환 후 제거.

### 성공 기준
- 백업/dead fn/legacy hero 행동 디렉토리 0.
- tsc + vite build + vitest green.
- 레거시 `src/managers/`, `src/entities/`, `src/data/` 삭제 여부는 **별 Phase로 명시적 이관**.

---

## 의존 그래프

```
R1 ──► R2 ──► R3 ──► R4
                 │
                 ├──► R5 (R2 후 진행 가능, R3 후 이벤트 정리 자연스러움)
                 └──► R6 (독립)

R7 (독립)

R8 (모든 Phase 후)
```

- 엄격 순서: R1 → R2 → R3 → R4.
- 병행 가능: R5, R6, R7 — R4 후.
- 최후: R8.

---

## 세션 단위 쪼개기 (예상 4~5 세션)

| 세션 | 커버 | 산출물 |
|---|---|---|
| **S1** | R1 | LaneManager + 단위 테스트. GameController 공개 API 불변. |
| **S2** | R2 | 4 시스템 + SystemContext. GameController ≤ 350 LOC. |
| **S3** | R3 + R4 | Projectile 통합 + GameEvent union 정리. hero_attack legacy 제거. |
| **S4** | R5 + R6 | 렌더러 4개 + origin 통일. BaseGameWorld ≤ 500 LOC. 수동 QA 체크리스트. |
| **S5** | R7 + R8 | 테스트 헬퍼 + 쉬운 dead code 청소. `src/entities/` 등은 별 Phase로 이관. |

예비 세션이 필요하면 S4를 R5(S4a)와 R6(S4b)로 쪼갠다.

---

## 완료 기준 (PRD §완료기준과 1:1 매핑)

| PRD 항목 | 측정 방법 | Phase |
|---|---|---|
| GameController ≤ 350 LOC | `wc -l src/domain/services/GameController.ts` | R2 |
| BaseGameWorld ≤ 500 LOC | `wc -l src/presentation/BaseGameWorld.ts` | R5 |
| LaneManager가 lane 접근 단일 창구 | `grep -rn "enemiesByLane\|LANE_Y\[" src/` 전수 → 소스는 LaneManager만 | R1 |
| Projectile 시스템 통합, 중복 코드 0 | `grep "enemyProjectiles\|heroProjectiles" src/domain/` = 0 | R3 |
| 하나의 버그 수정이 최대 2파일 편집으로 끝남 | 정성 기준 — R2 완료 후 버그 대응 시 확인 | R2 이후 |
| 808+ 테스트 통과 유지 | 각 Phase 종료 시 `npx vitest run src/domain/__tests__/` | 모든 Phase |
| `as any` / `as unknown` 0회 (src/) | `grep -rn "as any\|as unknown" src/` = 0 | 모든 Phase |
| `src/`에 미사용 디렉토리/백업/dead fn 0 | `find src -name "*.backup"` = 0, grep dead fn = 0 | R8 |

---

## Open Questions (반드시 해결 후 실행)

1. **R1 EnemyFactory.pickSpawnY 주입 방식**: LaneManager를 생성자 주입할지, 아니면 factory 외부에서 `pickSpawnY` 호출 후 좌표만 넘길지. 결정 기준은 factory 단위 테스트의 부담. 권장: **외부 호출**(factory를 pure하게 유지) — GameController가 `spawnY = laneManager.pickSpawnY(lane)` 계산 후 factory에 전달.
2. **R2 createActionContext 소속**: Lifecycle이 소유한다는 가정. 실제 구현 중 projectile spawn / lane shift / clone이 여러 시스템에 걸쳐 있어 공유 mutator가 필요할 수 있음 — 첫 커밋 시점에 ctx 메서드 최소 집합을 확정한다.
3. **R3 presentation BC**: projectile 이벤트 리네임을 R3에서 전면 수행할지, R5 렌더러 분리와 함께 할지. 결정: R3에서 전면 수행(이벤트 타입 통일이 도메인 계약 변경이라 presentation 여러 곳에 split 없이 한 번에 처리).
4. **R4 정확한 이벤트 소비자**: `hero_attack` 이벤트를 관찰하는 숨은 consumer가 없음을 grep으로 확증. 테스트 assertion 그대로 있으면 업데이트. 시작 전 `grep -rn "'hero_attack'\b" src/` 재실행 필수.
5. **R5 수동 QA 체크리스트**: 자동화 부재 — 체크리스트를 GitHub PR 템플릿/PR 본문에 삽입하여 리뷰어가 확인하도록 함. QA 항목 확정 필요(폐하 컨펌 요청).
6. **R6 legacy 스프라이트 조사**: feetOffsetPx 값 결정은 실제 PNG를 열어봐야 함. S4 진행 전 `.omc/plans/r6-sprite-audit.md` 선행.
7. **R8 `src/managers/` / `src/entities/` / `src/data/` 삭제 Phase**: BootScene → DataManager → MemoryDataSource → HeroData 경로가 실 런타임이므로 GameController/LaneManager 기반 부팅 경로로 치환하는 **별 Phase(R9 제안)**가 필요. 본 Phase R8에는 포함하지 않는다 — 폐하 판단 필요.
8. **R7 FIRST_HIT_MS 사용처 수정**: PRD는 4곳이라 했으나 grep으로 1파일 2회가 전부. PRD 수치 수정 제안.

---

## 변경 제안 (PRD 반영 요청)

- R7.2: "사용처 4곳 교체" → "사용처 1곳 교체".
- R8: `src/entities/` / `src/data/` / `src/managers/` 삭제는 "별 Phase R9로 이관" 명시.
- R1 API에 `ignoreDying` 플래그 추가(투사체 hit에서 필요).
- R3 이벤트 통합은 "단일 `projectile_*` 이벤트"로 명시.
