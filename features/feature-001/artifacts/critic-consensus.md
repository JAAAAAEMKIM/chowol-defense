# Critic Consensus — R1~R9 Final Plan

> 입력: `planner-draft.md`(685줄), `architect-review.md`(416줄), `PRD_ARCHITECTURE_REFACTOR.md`, `ADR.md`(특히 ADR-012), `CLAUDE.md` 불변식. 증거: grep·파일 통독 기반. 각 결정의 근거 1줄 이상.

---

## 합의 요약 (한 페이지)

R1→R2→R3→R4→R5→R6→R7→R8 순서는 유지한다. 단, **R8은 "쉬운 dead만" 축소판으로 한정**하고 `src/managers/`·`src/entities/`·`src/data/` 실제 제거는 **신설 R9**로 이관한다. Architect의 치명적 3대 지적을 전량 수용한다:

1. **tick 순서는 현재 순서 1:1 보존**. `processSpawning → processAugmentEffects → processEnemies → processEnemyProjectiles → processHeroProjectiles → processHeroAttack → game_over 검사`. 이를 지키기 위해 **EnemyLifecycleSystem을 `tickSpawn/tickAI/tickGameOver` 3단계로 분할**하는 Architect 제안을 채택한다.
2. **LaneManager는 `EnemyEntry = { id, model, behavior }`를 반환**한다. `CombatPipeline`/`ChainLightningModifier`/`ReflectorBehavior` 경로가 `behavior.isReflecting?()`를 요구하기 때문.
3. **`hero_attack` 이벤트(3곳 emit + 1곳 no-op consumer)는 삭제하되, 동명의 텍스처 키 `'hero_attack'`은 유지**한다. BootScene·KnightBehavior·HeroRenderConfig·MemoryDataSource·KnightHero가 이를 참조한다 — grep으로 확증.

이벤트 큐는 **단일 공유 큐**, R3 projectile 이벤트는 **kind-별 별도 payload**(discriminated union), R5 렌더러 분배는 **Fanout**, R6 origin 전환은 **`feetOriginY` 필드 도입**(일괄 전환 실패 시 fallback), R7 헬퍼는 **이벤트 관측 기반**으로 확정한다.

---

## Open Questions 결정표

### Architect 11개

| # | 질문 | 결정 | 근거 | 영향 Phase |
|---|------|------|------|-----------|
| 1 | `getEnemiesInLane` 반환 타입 | **`Iterable<EnemyEntry>`** (`{id, model, behavior}`) | `ChainLightningModifier.ts:15` `[eid, entry]` + `GameController.ts:908` `entry.behavior.isReflecting?.()` 경로 보존 필요 | R1 |
| 2 | `findBodyCollision` 시맨틱 | **첫 히트** (최근접 아님). `ignoreDying?: boolean = true`(=`isTargetable` 필터) | `GameController.ts:846-857` 현 `break` 시점 보존. 탄도 변경 시 회귀 테스트로 증명 불가한 미묘 버그 방지 | R1 |
| 3 | tick 순서 | **현 순서 1:1 보존**. `EnemyLifecycleSystem`은 `tickSpawn/tickAI/tickGameOver` 3분할 | augment→enemy 순서에 freeze 즉시성 계약; enemyProj→heroProj→heroAttack 순서에 동일-tick 이중 타깃팅 방지 계약. 둘 다 은닉된 정합성 계약 | R2 |
| 4 | 이벤트 큐 소유 | **공유 단일 큐** | `splitEnemy`가 `beginDyingFor` 내부에서 `enemy_split` 재귀 push. 순서 민감(spawn→damage→kill). system-local 병합은 순서 보장 불가 | R2 |
| 5 | projectile_hit payload | **kind-별 별도 payload** (`projectile_hit_enemy`/`projectile_hit_gate` 분리) | CLAUDE.md: `as any`/`as unknown` 금지. optional `targetId?`는 사용처에서 캐스트/non-null 가드 유발 | R3 |
| 6 | `hero_attack_resolved` 도입 | **도입하지 않음** | 근접은 `enemy_damaged`로 충분, 원거리는 `projectile_spawned`/`projectile_hit_enemy`로 충분. YAGNI | R4 |
| 7 | 렌더러 이벤트 분배 | **Fanout** (`renderers.forEach(r => r.handleEvent(ev))`) | tick당 이벤트 수×렌더러 4 = 최대 200회/tick. 병목 없음. 새 이벤트 시 switch 추가가 직관적 | R5 |
| 8 | Origin 통일 범위 | **`feetOriginY: number` 필드**를 `HeroRenderConfig`/`EnemyRenderConfig`에 추가(default 1.0). state-machine=1.0, legacy=0.75 | Red Units 레거시 캔버스 여백이 유닛마다 다름. 일괄 전환은 R9(자산 교체) 이후에나 가능. `HeroRenderer.showSlash`는 origin 변경 시 `-enemyBodyOffsetY` 보정 필수 | R6 |
| 9 | 테스트 헬퍼 설계 | **이벤트 관측 기반** | Knight 1250+437≈1687ms, Archer 1125ms, Augment atkSpeed로 가변. 시간값 하드코딩은 스펙 변경에 취약. "최초 `enemy_damaged` 이벤트가 나올 때까지 tick" 방식으로 5000ms 상한 | R7 |
| 10 | R8 GameStateManager/DataManager 제거 | **R8에 포함하지 않음. 별 Phase R9로 분리** | `GameStateManager`에 UI/Scene 5개 활성 참조(MenuScene/GameOverScene/UIScene/StatsPanel/SkillPanel). BootScene→DataManager→MemoryDataSource는 런타임 경로. 제거는 UI 마이그레이션이 선행되어야 함 | R8/R9 |
| 11 | `LANES` 상수 제거 | **R1에서는 제거 금지. presentation은 16곳 사용 중**. R9에서 `laneY()`로 단일화 | `BaseGameWorld.ts` + `PracticeWorld.ts`에서 장식물 배치·히어로 이동·버튼 배치에 사용. 도메인(R1)은 `LaneManager.laneY()`만 쓰지만, presentation은 별 Phase에서 정리 | R1/R9 |

### Planner 추가 α

| # | 질문 | 결정 | 근거 |
|---|------|------|------|
| α1 | `EnemyFactory.pickSpawnY` 주입 | **외부 호출**: GameController/LifecycleSystem이 `spawnY = laneManager.pickSpawnY(lane)` 계산 후 factory에 전달. factory는 pure 유지 | `EnemyFactory.test.ts:52-62`가 `LANE_SUBLANES_Y` 직접 import. factory에 LaneManager 주입 시 테스트 mock 부담 |
| α2 | R3 presentation BC | **R3에서 이벤트명·payload 전면 교체**. kind별 sprite map 분리는 R5에서 `ProjectileRenderer` 내부화 | 이벤트 통일은 도메인 계약 변경이므로 split 없이 한 번에 |
| α3 | R4 숨은 consumer 전수 grep | **R4 착수 전 `grep -rn "'hero_attack'\b" src/` 재실행 의무화**. 현재 확인 결과 emit 3곳(GameController 763/913/926) + no-op consumer 1곳(BaseGameWorld 569-572)만 존재 | 실행 직전 재검증으로 회귀 위험 최소화 |
| α4 | R5 수동 QA 체크리스트 | **PR 본문에 필수 4항**: (1) bandit wave 완주(walk/attack/attacked/death/blink) (2) 신부 freeze_ball 1회 (3) 신랑 기본 공격 공속 연동 (4) 스킬 Q/W/E/R 각 1회 이펙트 | 렌더러는 Phaser 의존으로 단위 테스트 난망. 수동 QA가 회귀 방어의 2차 라인 |
| α5 | R6 스프라이트 조사 | **R6 착수 전 `.omc/plans/r6-sprite-audit.md` 선행 의무화**. legacy 10종 PNG의 발 위치 기록 + `feetOriginY` 값 결정 | 자산 불일치 시 모든 유닛이 바닥에서 떠버림 |
| α6 | R7 PRD 정정 | **PRD R7.2 "4곳 교체" → "1곳 교체"로 수정**. grep 확증 | `EnemyStateMachine.test.ts`만 2회 참조 |
| α7 | `AugmentAndBehavior.test.ts`의 자체 LANE_Y(300/468/636) vs 실제(287/428/569) 불일치 | **R1 안에서 수정**. LaneManager 도입 후 `laneY()` 조회와 불일치 드러남. `injectEnemyForTest` 경로는 값 무관하지만 `findBodyCollision` 경로는 민감 | 테스트 회귀 사전 차단 |

---

## 모순 해소 (Planner vs Architect)

| 항목 | Planner 입장 | Architect 입장 | 최종 합의 |
|------|-------------|---------------|----------|
| tick 분할 | `lifecycle.tickSpawn` + `lifecycle.tickEnemies` 2단 제안 (+ gameover는 오케스트레이터 유지) | `tickSpawn/tickAI/tickGameOver` 3분할 제안 | **3분할 채택**. gameover도 lifecycle 소유 — `ctx.gate.isDestroyed()` 판정은 적 목록 상태와 강결합 |
| LaneManager 반환 | `EnemyEntryView { model, behavior }` 명시 | `EnemyEntry { id, model, behavior }` 명시 | **`EnemyEntry { id, model, behavior }` 채택**. `id` 필드 포함이 `[eid, entry]` 튜플 패턴과 호환 |
| `findBodyCollision` `ignoreDying` | 플래그 추가 제안 | 언급 없음 | **플래그 추가**. default `true` (=`isTargetable` 필터). 기존 투사체 경로 보존 |
| `spawnDummy`/`clone`/`split` 경로 | R1 범위 밖 | `laneManager.addEnemy`로 통일 제안 (성공기준 "0회 직접 접근" 충족용) | **통일 채택**. PRD 성공기준을 문자 그대로 만족시키려면 필수 |
| EnemyFactory LaneManager 주입 | 외부 호출 권장 (테스트 부담) | 별도 언급 없음 | **외부 호출**. α1 결정과 동일 |
| hero sprite origin | 0.75→1.0 일괄 전환 제안 | hero 자체도 `feetOriginY` 필드 필요 (슬래시 이펙트 위치 보정 수반) | **필드 도입 + hero는 `feetOriginY: 0.75` 유지 or 전환 시 `showSlash` 보정 동반**. R6 세션 내 결정 |
| R3 presentation 이벤트 | 이벤트명은 R3에서 전면 교체, sprite map은 유지(R5에서 분리) | R5와 맞물림 지적 | **R3: 이벤트/페이로드 교체. R5: `ProjectileRenderer`에서 kind 분기 캡슐화** |
| R8 범위 | `src/behaviors/` 즉시 삭제 가능 판단 | `src/behaviors/`도 조사 선행 권고 | **조사 선행 채택**. grep으로 런타임 경로 0 확증 커밋 1건을 R8 첫 커밋으로 |

---

## Phase별 최종 합의안

### R1 LaneManager (M)

**확정 API**
```ts
export interface EnemyEntry { readonly id: string; readonly model: EnemyModel; readonly behavior: IEnemyBehavior; }

export class LaneManager {
  // 구조 조회
  getLaneOfEnemy(id: string): Lane | null;
  getEnemiesInLane(lane: Lane): ReadonlyMap<string, EnemyEntry>;
  getAllEnemies(): ReadonlyMap<string, EnemyEntry>;
  countInLane(lane: Lane): number;

  // 이동
  addEnemy(entry: EnemyEntry): void;
  removeEnemy(id: string): void;
  moveEnemyToLane(id: string, toLane: Lane): void;  // 내부에서 model.setLane + 인덱스 갱신 원자화
  clearAll(): void;

  // Y 좌표
  laneY(lane: Lane): number;
  pickSpawnY(lane: Lane): number;              // side effect: round-robin 포인터 전진
  virtualSublanes(lane: Lane): readonly [number, number, number];  // pure 조회

  // 충돌 (lane 내 첫 히트, 기본 dying 제외)
  findBodyCollision(lane: Lane, x: number, y: number, radius: number, ignoreDying?: boolean): EnemyEntry | null;
}
```

**작업 순서 (5 커밋)**
1. `LaneManager` + 단위 테스트(add/remove/get/move/pickSpawn round-robin 3회/laneY/virtualSublanes).
2. `findBodyCollision` + 테스트 (히트·미스·dying 제외·다중 후보 첫 히트 순서·ignoreDying=false 경로).
3. GameController 내부 위임: `enemiesByLane`/`LANE_Y[lane]` 직접 접근 제거. `spawnDummy`/`clone`/`split` 포함 전 경로 `laneManager.addEnemy` 경유.
4. `EnemyFactory.subLanePointer` 제거 + `createEnemy(..., spawnY)` 시그니처 추가(외부 호출 방식).
5. `processHeroProjectiles` 충돌 루프 → `laneManager.findBodyCollision` 교체. `AugmentAndBehavior.test.ts` 불일치 LANE_Y 좌표 수정.

**검증 포인트**
- `grep -rn "enemiesByLane\|subLanePointer" src/domain/services/` = 0 (LaneManager 파일 제외).
- `grep -rn "LANE_Y\[" src/domain/` = 0 (LaneManager 내부만).
- 단, `grep -rn "LANES\[" src/presentation/` = 16건은 **R9로 이관**(R1 범위 밖).
- 45 테스트 파일 green + tsc --noEmit + vite build.

**추가 권고**
- `injectEnemyForTest`/`createActionContextForTest` 공개 시그니처 불변(17+ 테스트 의존).

---

### R2 Subsystem Split (L)

**SystemContext (확정)**
```ts
interface SystemContext {
  readonly hero: HeroModel;
  readonly gate: GateModel;
  readonly laneManager: LaneManager;
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly events: GameEvent[];              // 공유 단일 큐
  readonly augment: AugmentEffectProcessor;
  readonly combat: CombatCalculator;
  readonly factory: EnemyFactory;
  readonly spawner: SpawnScheduler;
  readonly clock: GameClock;
  readonly score: ScoreService;
  readonly xp: XPLevelService;
  readonly practiceMode: boolean;
  readonly killEnemy: (id: string) => void;   // processKill + beginDyingFor 원자화
}
```

**tick 순서 (현재 1:1 보존)**
```ts
tick(deltaMs) {
  const ctx = this.buildContext(deltaMs);
  this.hero.tickCooldowns(deltaMs);
  this.hero.tickBuffs(deltaMs);
  if (!ctx.practiceMode) this.lifecycle.tickSpawn(ctx);       // processSpawning
  this.augmentApplier.tick(ctx);                              // processAugmentEffects
  this.lifecycle.tickAI(ctx);                                 // processEnemies
  this.projectiles.tickEnemy(ctx);                            // processEnemyProjectiles
  this.projectiles.tickHero(ctx);                             // processHeroProjectiles
  this.heroCombat.tick(ctx);                                  // processHeroAttack
  this.lifecycle.tickGameOver(ctx);                           // game_over 검사
  return { events: ctx.events, elapsedMs: ctx.elapsedMs };
}
```

**작업 순서 (6 커밋)**
1. `SystemContext` + `GameController.buildContext` 골격.
2. `EnemyLifecycleSystem`(tickSpawn/tickAI/tickGameOver 3분할) 추출. `createActionContext`는 Lifecycle이 소유. 단위 테스트.
3. `ProjectileSystem`(tickEnemy/tickHero 2분할, 통합은 R3).
4. `HeroCombatSystem` 추출. `hero_attack` legacy emit은 이 시스템으로 이동(R4 제거 준비).
5. `AugmentApplierSystem` 추출. `addAugment`는 GameController 유지(HeroModel/GateModel 생성자 주입 파라미터).
6. GameController `tick()` ≤ 8라인 오케스트레이터로 축소 + 통합 회귀.

**검증 포인트**
- `wc -l src/domain/services/GameController.ts` ≤ 350.
- 각 시스템 파일 ≤ 300 LOC 목표.
- `TickResult`·`useSkill`·`spawnDummy`·`injectEnemyForTest`·`createActionContextForTest`·`addAugment`·`removeAugment`·`moveHeroUp/Down` 공개 시그니처 전부 보존.
- 45 테스트 green.

**추가 권고**
- `enemySnapshotForAugment`는 `tickSpawn` 직후·`tickAI` 직전 스냅샷을 `ctx`에 저장하여 augment가 "AI 직전 상태"를 본다는 계약 유지.

---

### R3 Projectile (M)

**확정 타입**
```ts
interface ProjectileBase {
  readonly id: string;
  x: number; y: number;
  vx: number; vy: number;     // 양쪽 모두 vx 정규화 (enemy도 vx = -speed)
  readonly lane: Lane;
  readonly damage: number;
  bornAtMs: number;
}
type Projectile =
  | (ProjectileBase & { readonly kind: 'hero_to_enemy'; readonly targetId: string; readonly isCrit: boolean })
  | (ProjectileBase & { readonly kind: 'enemy_to_gate'; readonly fromEnemyId: string });
```

**이벤트 union (kind-별 별도 payload)**
```ts
| { type: 'projectile_spawned'; projectileId: string; kind: 'hero_to_enemy' | 'enemy_to_gate'; x; y; vx; vy; lane; damage; targetId?; fromEnemyId? }
| { type: 'projectile_hit_enemy'; projectileId: string; targetId: string; x; y; damage }
| { type: 'projectile_hit_gate'; projectileId: string; damage }
| { type: 'projectile_expired'; projectileId: string }
```
- 기존 5종(`enemy_projectile_spawned`/`enemy_projectile_hit_gate`/`enemy_projectile_expired`/`hero_projectile_spawned`/`hero_projectile_hit`) 모두 삭제.

**작업 순서 (5 커밋)**
1. `Projectile` 도메인 모델 + 단위 테스트.
2. `ProjectileSystem.tick(ctx)` 통합 (kind switch).
3. GameEvent union 업데이트 + `EnemyStateMachine.test.ts` 이벤트명 사용처 grep·갱신.
4. `BaseGameWorld` 이벤트 핸들러 리네임(최소 수정 — 스프라이트 맵 분리는 R5).
5. 이중 `HeroProjectile`/`EnemyProjectile` 인터페이스 및 이중 Map 삭제. `getHeroProjectiles`/`getEnemyProjectiles` public getter는 **BC 유지**(내부 필터).

**검증 포인트**
- `grep -rn "enemy_projectile_\|hero_projectile_" src/` = 0.
- `as any`/`as unknown` 신규 0건.

**R3 스코프 밖** (명시): homing/관통/split-projectile/parabolic. 장차 `ProjectileKind` union 확장으로 대응.

---

### R4 Events (S)

**작업**
1. `grep -rn "'hero_attack'\b" src/` 재실행(α3) → 숨은 consumer 0 확증.
2. `GameEvent` union에서 `hero_attack` variant 삭제.
3. `HeroCombatSystem`의 emit 3곳(763/913/926) 삭제.
4. `BaseGameWorld.ts:569-572` no-op case 삭제.
5. 테스트 assertion 갱신(있다면).

**불변 (네임스페이스 분리)**
- 텍스처 키 `'hero_attack'`은 **유지**. 참조처: `BootScene.ts:78/430-433`, `HeroRenderConfig.ts:16`, `KnightHero.ts:11`, `KnightBehavior.ts:9`, `MemoryDataSource.ts:63`. 이벤트 제거 ≠ 텍스처 키 제거.
- `hero_attack_windup`은 유지(실제 애니메이션 트리거). **`hero_attack_resolved` 도입하지 않음.**

**검증 포인트**
- `grep -rn "'hero_attack'" src/domain/ src/presentation/` = 0 (이벤트).
- 텍스처 키 5곳 유지 확인.

---

### R5 Renderers (L)

**인터페이스**
```ts
interface IRenderer {
  init(scene: Phaser.Scene, gc: GameController): void;
  handleEvent(event: GameEvent): void;       // Fanout
  syncPerTick(gc: GameController, elapsedMs: number): void;
  destroy(): void;
}
```

**렌더러 4개 경계**
| 렌더러 | 담당 이벤트 | sync |
|--------|-----------|------|
| EnemyRenderer | enemy_spawned/damaged/killed, berserk, clone_spawned, reflect_start/end, lane_shift, portal_created, enemy_split | sprite + healthbar + state-machine anim + dying blink. `pickAnimKey(state, config)`는 순수 함수 분리(단위 테스트) |
| ProjectileRenderer | projectile_spawned/hit_enemy/hit_gate/expired | kind별 텍스처·애니 분기 내부화. `freeze_impact`는 `effectRenderer.showFreezeImpact(x,y)` 호출 |
| HeroRenderer | hero_attack_windup, (gate_damaged 필요 시) | hero sprite + buffAura + 스킬 이펙트 effectMap + `playHeroAttack`(내부에서 `effectRenderer.showSlash` 호출) |
| EffectRenderer | — (순수 wrapper) | showSlash/showImpact/showFreezeImpact/portal. 싱글톤. |

**의존 그래프**: `HeroRenderer → EffectRenderer ← ProjectileRenderer` (단방향).

**작업 순서 (7 커밋)**
1. `IRenderer` + `RenderContext`.
2. `EffectRenderer` 먼저(의존되는 leaf).
3. `EnemyRenderer` 추출.
4. `ProjectileRenderer` 추출.
5. `HeroRenderer` 추출.
6. BaseGameWorld 통합/축소 (≤ 500 LOC).
7. **수동 QA 체크리스트 4항**(α4): PR 본문 필수.

**검증 포인트**
- `wc -l src/presentation/BaseGameWorld.ts` ≤ 500.
- 각 렌더러 ≤ 300 LOC.
- 수동 QA 4항 pass.

---

### R6 Origin (S-M)

**전제 (사전 조사 의무)**
- `.omc/plans/r6-sprite-audit.md` 작성(α5): legacy 10종 + hero 2종 PNG 발 위치 기록.

**결정**
```ts
// HeroRenderConfig / EnemyRenderConfig
feetOriginY?: number;  // default 1.0
```
- state-machine (bandit): `feetOriginY: 1.0`.
- legacy (rush/tank/split/split_child/shifter/berserker/phantom/reflector/tunneler/archer/thrower): 감사 결과에 따라 `0.75` 또는 `1.0`.
- hero (groom/bride): 감사 결과에 따라 결정. 전환 시 `HeroRenderer.playHeroAttack`의 `showSlash` 타겟 y에 `-HERO_ATTACK.enemyBodyOffsetY` 보정 동반.

**작업 순서 (3 커밋)**
1. r6-sprite-audit.md 작성 + `feetOriginY` 필드 추가.
2. `EnemyRenderer`/`HeroRenderer`에 origin 분기 제거 — config 필드만 사용.
3. 수동 QA: 전 enemy 1종씩 스폰, 발이 레인 중앙 y에 정확히 위치.

**검증 포인트**
- `grep -n "setOrigin(0.5, 0.75)" src/presentation/` = 0 (리터럴 제거).
- 수동 QA pass.

---

### R7 Helpers (S)

**헬퍼 API**
```ts
// src/domain/__tests__/helpers/game.ts
export function triggerFirstHeroHit(gc: GameController): void;  // 이벤트 관측: enemy_damaged 나올 때까지 tick, 5000ms 상한
export function spawnEnemyAt(gc: GameController, type: EnemyType, lane: Lane, x: number, opts?: { hp?: number }): EnemyModel;
export function advanceTo(gc: GameController, elapsedMs: number): void;  // 16ms 간격 반복 tick
```

**작업 순서 (2 커밋)**
1. 헬퍼 구현 + `helpers/game.test.ts` 자체 테스트.
2. `EnemyStateMachine.test.ts`의 `FIRST_HIT_MS` 2회 참조 헬퍼로 대체.

**검증 포인트**
- `grep -rn "FIRST_HIT_MS" src/` = 0.

---

### R8 Legacy Cleanup — 축소판 (S)

**스코프 (포함)**
- `src/scenes/GameScene.ts.backup` 삭제.
- `BaseGameWorld.showProjectileTrail()` 삭제(호출 0).
- `src/behaviors/HeroBehavior.ts`/`KnightBehavior.ts`/`ArcherBehavior.ts`/`index.ts` 삭제 — **단, 삭제 전 `grep -rln "from.*'\\.\\./behaviors/'" src/` 재확인 커밋 1건을 첫 번째로**.
- legacy `// Legacy event` 주석 잔재 정리.

**스코프 (제외 — R9로 이관)**
- `src/entities/`, `src/data/`, `src/managers/` 삭제 금지.
- BootScene Red Units 로딩 블록 삭제 금지.
- `EnemyRenderConfig.stateMachine?` required화 금지.

**산출물 (필수)**
- `.omc/plans/legacy-runtime-audit.md`: `src/managers/GameStateManager.ts` 실제 참조 5건(MenuScene/GameOverScene/UIScene/StatsPanel/SkillPanel), DataManager→MemoryDataSource 런타임 경로 기록. R9 PRD의 입력.

**작업 순서 (4 커밋)**
1. `src/behaviors/` grep 재확인 보고 + 삭제 준비 커밋.
2. GameScene.ts.backup + showProjectileTrail 삭제.
3. `src/behaviors/` 디렉토리 삭제.
4. legacy-runtime-audit.md 작성.

**검증 포인트**
- `find src -name "*.backup"` = 0.
- `grep -rn "showProjectileTrail" src/` = 0.
- `ls src/behaviors/` 실패.
- tsc + vite build + vitest green.

---

### R9 (신설) Entity/Data/Manager 삭제 (L, 별 PRD 권고)

**사전 조건**
- R8 완료 + `legacy-runtime-audit.md` 완성.
- 별도 PRD(`PRD_LEGACY_MIGRATION.md` 신규) 작성 후 진행.

**범위 (개요만)**
- UI/Scene 5개(MenuScene/GameOverScene/UIScene/StatsPanel/SkillPanel)를 `GameController` 기반으로 마이그레이션.
- BootScene의 `DataManager.initialize()` 호출을 `BalanceConstants` 직접 참조로 치환.
- `src/entities/`·`src/data/`·`src/managers/` 디렉토리 삭제.
- BootScene Red Units 로딩 제거 (R6 선행, 모든 enemy가 state-machine 전환된 경우에만).
- `EnemyRenderConfig.stateMachine` required화.
- presentation의 `LANES[lane].y` 16건 → `laneManager.laneY(lane)` 전량 치환.
- `src/config/Constants.ts`의 `LANES` 상수 완전 제거.

**크기**: L. **별도 세션 2~3회 예상.**

---

## PRD 수정 제안

원 PRD(`docs/PRD_ARCHITECTURE_REFACTOR.md`)에 아래 정정을 반영할 것:

1. **§R1 API**: `getEnemiesInLane` 반환 타입을 `Iterable<EnemyModel>` → `Iterable<EnemyEntry>`로 정정. `EnemyEntry` 타입 정의 추가.
2. **§R1 API**: `findBodyCollision`에 "lane 내 targetable 적 중 원점(x,y)과 거리 ≤ radius인 **첫 번째**" 주석 명시. `ignoreDying?: boolean = true` 파라미터 추가.
3. **§R2 tick 스니펫**: 현 4줄 스니펫을 9줄로 교체(위 §R2 tick 순서 참조). `EnemyLifecycleSystem`의 `tickSpawn/tickAI/tickGameOver` 3분할 명시.
4. **§R4**: `hero_attack_resolved` 도입 언급 삭제. "**텍스처 키 `'hero_attack'`은 유지** — 이벤트와 네임스페이스 분리" 명시.
5. **§R6**: `feetOriginY` 필드 도입 명시. 일괄 전환 대신 per-unit 설정.
6. **§R7.2**: "`FIRST_HIT_MS` 사용처 4곳" → "**1곳 2회 참조**".
7. **§R8**: `src/entities/`·`src/data/`·`src/managers/` 삭제를 **R9(신규 Phase)로 이관** 명시. R8은 backup/dead-fn/`src/behaviors/`까지만.
8. **신규 §R9**: Entity/Data/Manager 삭제 Phase 추가. 별 PRD(`PRD_LEGACY_MIGRATION.md`) 작성 요망.
9. **전체 순서 §**: `R1 → R2 → R3 → R4 → R5 → R6 → R7 → R8 → (별 PRD) R9`.

---

## 세션 단위 실행 순서 (5~6 세션 + R9 분리)

| 세션 | 커버 | 산출물 | 비고 |
|------|------|--------|------|
| S1 | R1 | LaneManager + 단위 테스트. GameController 공개 API 불변. | 가장 시급 |
| S2 | R2 | 4 시스템 + SystemContext. GameController ≤ 350 LOC. tick 순서 보존. | |
| S3 | R3 + R4 | Projectile 통합 + GameEvent union 정리. hero_attack 이벤트 제거. | R3 후 R4 자연스러움 |
| S4 | R5 | 렌더러 4개. BaseGameWorld ≤ 500 LOC. 수동 QA 체크리스트 통과. | 단독 세션(L 크기) |
| S5 | R6 + R7 | origin 통일 + 테스트 헬퍼. | r6-sprite-audit 선행 |
| S6 | R8 | 쉬운 dead만 정리 + legacy-runtime-audit.md. | |
| **별 PRD** | R9 | UI/Scene 마이그레이션 + Entity/Data/Manager 삭제. | 별도 계획 필요 |

예비 버퍼: S4가 길어지면 S4를 S4a(R5 절반)/S4b(R5 나머지)로 쪼갠다.

---

## 완료 기준 최종본

| 항목 | 측정 | Phase |
|------|------|-------|
| GameController ≤ 350 LOC | `wc -l` | R2 |
| BaseGameWorld ≤ 500 LOC | `wc -l` | R5 |
| 각 System ≤ 300 LOC | `wc -l` | R2 |
| 각 Renderer ≤ 300 LOC | `wc -l` | R5 |
| `enemiesByLane\|subLanePointer` in src/domain/services/ = 0 | grep | R1 |
| `enemy_projectile_\|hero_projectile_` in src/ = 0 | grep | R3 |
| `'hero_attack'` event in src/domain/, src/presentation/ = 0 (텍스처 키 제외) | grep | R4 |
| `setOrigin(0.5, 0.75)` 리터럴 in src/presentation/ = 0 | grep | R6 |
| `FIRST_HIT_MS` in src/ = 0 | grep | R7 |
| `*.backup` = 0, `showProjectileTrail` = 0, `src/behaviors/` 없음 | find/grep/ls | R8 |
| `as any`/`as unknown` 프로덕션 코드 0 (test mocking 제외) | grep | 전 Phase |
| 도메인 800+ 테스트 green | vitest | 전 Phase |
| tsc --noEmit 무경고 | tsc | 전 Phase |
| vite build 성공 | build | 전 Phase |
| 수동 QA 4항 pass | 리뷰어 | R5 |
| **R9 범위 (별 PRD)**: `LANES\[` in src/presentation/ = 0, `src/entities\|data\|managers/` 없음 | grep | R9 |

---

## 리스크 상위 3개 + 완화

| # | 리스크 | 발현 조건 | 완화 |
|---|--------|----------|------|
| 1 | **tick 순서 회귀** | R2에서 PRD 원안 순서(enemyLifecycle→augment→heroCombat→projectiles) 그대로 구현 | `tickSpawn/tickAI/tickGameOver` 3분할 의무화. 각 System tick 전후에 `beforeEach` 통합 테스트로 순서 계약 고정. Freeze 즉시성(augment→AI)과 동일-tick 이중 타깃팅(enemyProj→heroProj→heroAttack) 회귀 테스트 신설 |
| 2 | **`hero_attack` 텍스처 키 오삭제로 hero sprite 깨짐** | R4에서 "이벤트 consumer 갱신"을 "`hero_attack` 전수 치환"으로 오해 | R4 착수 전 `grep -rn "'hero_attack'" src/` 재실행 의무(α3). 이벤트(삭제) vs 텍스처 키(유지) 네임스페이스 분리를 PR 본문 명시. 5개 텍스처 참조처(BootScene/KnightBehavior/HeroRenderConfig/KnightHero/MemoryDataSource) 보존 테스트 1건 신설 |
| 3 | **R6 일괄 origin 전환으로 hero/legacy 스프라이트 위치 어긋남** | `.omc/plans/r6-sprite-audit.md` 선행 없이 `setOrigin(0.5, 1.0)` 일괄 치환 | r6-sprite-audit.md 선행 의무화(α5). `feetOriginY` 필드 fallback 경로 확보. `HeroRenderer.showSlash` 좌표 보정 동반. 전 enemy 타입 1종씩 수동 QA 후 PR 머지 |

