# 아키텍처 리팩토링 PRD

**작성일**: 2026-04-23
**트리거**: Phase 1~3(상태 머신 + 원거리 적 + 영웅 windup + 신부 freeze_ball) 통합 이후 GameController가 1,050 LOC/48 메서드 god object로 비대. Lane 게임 핵심 추상화가 분산.
**목표**: 다음 세션에서 바로 실행 가능한 Phase 단위 작업.

---

## 평가 요약

| 영역 | 현재 | 목표 | 핵심 개선 |
|------|:---:|:---:|----------|
| GameController 크기 | 1,050 LOC / 48 메서드 | 350 LOC / 15 메서드 | 5개 서브시스템 분리 |
| BaseGameWorld 크기 | 1,143 LOC | 500 LOC | 렌더러 4개 분리 |
| Lane 추상화 | 분산 (7곳) | 단일 LaneManager | lane 개념 집중화 |
| Projectile 중복 | 2개 Map 복붙 | 통합 ProjectileSystem | 근접/원거리 공통화 |
| 이벤트 중복 | hero_attack legacy | 단일화 | 이벤트 소비자 갱신 |
| 스프라이트 origin 규칙 | legacy(0.75) / new(1.0) 혼재 | 전체 (0.5, 1.0) + model.y=feet | 유닛 규약 통일 |

---

## 원칙

1. **각 Phase = 독립 PR**. 테스트 green 유지하면서 하나씩 들어간다.
2. **도메인 타입 안전** — `as any`, `as unknown` 금지.
3. **Lane은 1등 시민**. `LaneManager` API만 통과. 이후엔 `Map<Lane, ...>`이나 `LANE_Y[lane]` 사용 지점을 GameController 밖에서 직접 만들지 않음.
4. 각 Phase 완료 시 **빌드 성공 + 808+ 테스트 통과**.

---

## Phase R1: LaneManager 추출 (가장 시급)

**문제**
Lane 게임이면서 lane 개념이 최소 7곳에 분산:
- `LANE_Y` (domain constants)
- `LANE_SUBLANES_Y`
- `LANES` (config/Constants.ts)
- `enemiesByLane: Map<Lane, Map<string, EnemyEntry>>`
- `getEnemiesInLane(lane)` — GameController 7회 이상 호출
- `updateEnemyLane` — Shifter 전용
- 투사체 `lane` 필드 — 충돌 범위 제한용

새 기능(예: 영웅이 레인 이동 막는 특수 적, lane별 버프, 레인 공유 상태) 추가할 때마다 **7곳을 따로 생각**해야 함.

**결정**
`src/domain/services/LaneManager.ts` 신설. 아래 API로 통합:
```ts
class LaneManager {
  // 구조 조회
  getLaneOfEnemy(id): Lane | null
  getEnemiesInLane(lane): Iterable<EnemyModel>
  countInLane(lane): number

  // 이동
  moveEnemyToLane(id, lane): void   // Shifter 포함
  addEnemy(enemy): void
  removeEnemy(id): void
  clearAll(): void

  // Y 좌표
  laneY(lane): number                // 레인 중앙 (hero/분석용)
  pickSpawnY(lane): number          // 3 서브라인 round-robin 반환
  virtualSublanes(lane): readonly number[]

  // 충돌 쿼리 (projectile이 lane 내 enemy body와 충돌?)
  findBodyCollision(lane, x, y, radius): EnemyModel | null
}
```

**작업**
- [ ] R1.1 `LaneManager` 생성 + 기존 `enemiesByLane`/`LANE_Y`/`LANE_SUBLANES_Y` 접근 이동
- [ ] R1.2 `EnemyFactory.subLanePointer` → `LaneManager.pickSpawnY`로 이동
- [ ] R1.3 GameController `getEnemiesInLane` 7곳 → `laneManager.getEnemiesInLane`
- [ ] R1.4 `updateEnemyLane` → `laneManager.moveEnemyToLane`
- [ ] R1.5 `processHeroProjectiles` 충돌 검사 → `laneManager.findBodyCollision`
- [ ] R1.6 `injectEnemyForTest` 등 테스트 API도 LaneManager 통과

**크기**: M (500~700 LOC 이동/재배치, 새 테스트 10개 내외)

**성공 기준**: GameController에서 `this.enemiesByLane` / `this.enemies.get(id).model.getLane()` 같은 lane 관련 직접 접근 0회. LaneManager 단위 테스트 통과.

---

## Phase R2: GameController 서브시스템 분리

**문제**
현재 GameController가 7가지 역할 한꺼번에:
1. 메인 tick 오케스트레이션
2. 적 생명 주기 (스폰/dying/despawn)
3. 적 AI 호출 + 상태 기계 전이
4. 영웅 공격 (windup/skill)
5. 투사체 수명 (적/영웅 양쪽)
6. Augment 효과 적용
7. 이벤트 큐 관리 + 킬 처리

1,050 LOC / 48 메서드. 어디서 뭐 바꾸는지 매번 찾아야 함.

**결정**
GameController는 **얇은 오케스트레이터**로 축소. 서브시스템 클래스 분리:

```
src/domain/services/systems/
  EnemyLifecycleSystem.ts    // 스폰/dying/despawn, onDeath, 상태 기계 전이
  HeroCombatSystem.ts        // pendingHeroAttack, windup 해결, hero auto-attack
  ProjectileSystem.ts        // 적/영웅 투사체 통합 tick
  AugmentApplierSystem.ts    // augment tick + 킬에 따른 부수 효과
```

각 시스템은 `tick(ctx: SystemContext)` 하나를 노출. SystemContext는 LaneManager, Gate, Hero, EventBus, elapsedMs, deltaMs 제공.

```ts
class GameController {
  tick(deltaMs) {
    const ctx = this.buildContext(deltaMs);
    this.enemyLifecycle.tick(ctx);
    this.augmentApplier.tick(ctx);
    this.heroCombat.tick(ctx);
    this.projectiles.tick(ctx);
    return { events: ctx.events, elapsedMs: ... };
  }
}
```

**작업**
- [ ] R2.1 `SystemContext` 인터페이스 + `GameController.buildContext` 구현
- [ ] R2.2 `EnemyLifecycleSystem` 추출 — processEnemies + beginDyingFor + processSpawning
- [ ] R2.3 `HeroCombatSystem` 추출 — processHeroAttack + resolvePendingHeroAttack
- [ ] R2.4 `ProjectileSystem` 추출 — processHeroProjectiles + processEnemyProjectiles (통합)
- [ ] R2.5 `AugmentApplierSystem` 추출 — processAugmentEffects + applyAttackAugmentEffects
- [ ] R2.6 GameController 외부 API 유지, 내부만 위임

**크기**: L (기존 GameController 대부분 재배치)

**성공 기준**: GameController ≤ 350 LOC. 각 시스템 단일 책임으로 단위 테스트 작성 가능.

---

## Phase R3: Projectile 통합

**문제**
- `HeroProjectile` / `EnemyProjectile` 인터페이스 거의 동일
- `processHeroProjectiles` / `processEnemyProjectiles` 복붙 로직
- hit_gate vs hit_enemy 만 다름

**결정**
단일 `Projectile` 엔티티 + discriminator:
```ts
type ProjectileKind =
  | { kind: 'hero_to_enemy'; lane: Lane; damage; isCrit; }
  | { kind: 'enemy_to_gate'; lane: Lane; damage; }
```

`ProjectileSystem.tick`:
- 각 projectile 이동
- kind에 맞는 충돌 검사 (LaneManager 활용)
- 접촉 시 적절한 damage 경로 + 단일 `projectile_hit` 이벤트 emit

**작업**
- [ ] R3.1 `Projectile` 도메인 엔티티 정의
- [ ] R3.2 `ProjectileSystem` 통합 tick
- [ ] R3.3 이벤트 `enemy_projectile_*` / `hero_projectile_*` → `projectile_spawned` / `projectile_hit` 통합
- [ ] R3.4 presentation 측 projectile 렌더러 통합

**크기**: M

**성공 기준**: projectile 코드 중복 0. 새 projectile 타입(예: 보스의 homing) 추가 시 `ProjectileKind` union 확장 + system에 case 1개 추가로 끝.

---

## Phase R4: 이벤트 타입 정리

**문제**
- `hero_attack` (legacy, no-op) + `hero_attack_windup` 이중 존재
- `enemy_projectile_*` + `hero_projectile_*` 4개 이벤트가 R3로 2개로 줄 예정

**결정**
- R3 완료 후 `hero_attack` 삭제
- 단일 `hero_attack_started` (windupMs 포함) + `hero_attack_resolved` 쌍
- 이벤트 consumer 전부 갱신

**작업**
- [ ] R4.1 `hero_attack` legacy 이벤트 제거
- [ ] R4.2 GameController에서 중복 emit 제거
- [ ] R4.3 presentation consumer 갱신

**크기**: S

---

## Phase R5: Presentation 렌더러 분리

**문제**
BaseGameWorld 1,143 LOC. 이벤트 처리/적 스프라이트/헬스바/오라/스킬 이펙트/투사체/입력 전부.

**결정**
```
src/presentation/renderers/
  EnemyRenderer.ts       // sprite + state anim + healthbar + dying blink
  ProjectileRenderer.ts  // hero + enemy projectile 스프라이트
  HeroRenderer.ts        // hero sprite + attack anim + 스킬 이펙트 호스트
  EffectRenderer.ts      // freeze_impact, slash, showImpact 등 wrapper
```

BaseGameWorld는 **렌더러 등록 + 이벤트 분배**만. 각 렌더러는 `onSpawn / onDespawn / syncPositions(models) / handleEvent(event)` 인터페이스 구현.

**작업**
- [ ] R5.1 `EnemyRenderer` 추출 — syncEnemies + 상태 머신 anim
- [ ] R5.2 `ProjectileRenderer` 추출 — sync + spawn/hit 이벤트
- [ ] R5.3 `HeroRenderer` 추출 — playHeroAttack + heroSprite
- [ ] R5.4 `EffectRenderer` 추출 — freeze_impact, showSlash, showImpact
- [ ] R5.5 BaseGameWorld는 `this.renderers.forEach(r => r.handleEvent(ev))` 하나로 이벤트 분배

**크기**: L

**성공 기준**: BaseGameWorld ≤ 500 LOC.

---

## Phase R6: 스프라이트 Origin 통일

**문제**
- State-machine 적: origin(0.5, 1.0) → 발이 model.y
- Legacy 적 / 영웅: origin(0.5, 0.75) → 발이 model.y + display_height × 0.25 (조금 아래)

투사체가 model.y + bodyOffset(-40)에서 bbox 충돌하는데, legacy 스프라이트의 시각적 "몸통"은 model.y 기준보다 아래 있음. 불일치.

**결정**
- 모든 enemy + hero 스프라이트 origin(0.5, 1.0)로 통일
- 모든 스프라이트 assets을 "feet bottom-aligned in canvas" 규약으로 맞춤 (이미 Bandit/Bride은 그렇게 됨)
- legacy Red Pawn/Lancer 등도 점검 — 필요 시 canvas 재배치 (또는 enemy별 feetOffset 필드)

**작업**
- [ ] R6.1 BaseGameWorld의 origin 분기 제거 — 모든 유닛 origin(0.5, 1.0)
- [ ] R6.2 legacy enemy 스프라이트 (Red Units) feet-bottom-align 확인/보정
- [ ] R6.3 hero sprite도 동일 (groom/bride 이미 OK)

**크기**: S-M

---

## Phase R8: 레거시 코드 대청소

**발견된 레거시**

| 위치 | 종류 | 조치 |
|------|------|------|
| `src/scenes/GameScene.ts.backup` | 백업 파일 | 삭제 |
| `src/presentation/BaseGameWorld.ts:504 showProjectileTrail()` | 함수 정의 유지, 호출 0 | 함수 자체 삭제 |
| GameController `hero_attack` 이벤트 emit × 3 + type | 레거시 이벤트 (R4) | R4에서 처리 |
| `src/behaviors/*.ts` (HeroBehavior/KnightBehavior/ArcherBehavior) | 비-도메인 레이어. 사용처 조사 필요 | 미사용이면 삭제, 쓰면 도메인으로 통합 |
| `src/entities/` (Attack, Entity, Gate, Hero, enemies/heroes/skills) | 구 엔티티 — `managers/GameStateManager.ts`만 참조 | 사용성 재검토 후 제거/통합 |
| `src/data/` (EnemyData, HeroData, UpgradeData, IGameDataSource, MemoryDataSource) | `src/domain/data/`와 중복 소지. `DataManager` 경유 | 구버전 source 제거 또는 명확한 계약 분리 |
| BootScene: Red Units (Pawn/Archer/Lancer) 스프라이트 로딩 | state-machine 완전 도입 전까지 유지 | 모든 적이 LF2 sprite로 교체되면 삭제 |
| `EnemyRenderConfig.stateMachine?` optional 분기 | 현 state-machine 도입 과도기용 | 모든 enemy가 state-machine 쓰면 optional 제거 |
| BootScene enemy run/idle (`enemy_${type}_run` 등) anims + 프레임 카운트 하드코드 | Red Units 레거시 | Red Units 제거 시 함께 |
| `src/managers/GameStateManager.ts` | entities 참조. 실제 gameplay에 쓰이는지 확인 | 쓰이지 않으면 제거 |

**작업**
- [ ] R8.1 백업 파일 삭제 (`GameScene.ts.backup`)
- [ ] R8.2 `showProjectileTrail` 함수 제거 (dead code)
- [ ] R8.3 `src/behaviors/`, `src/entities/`, `src/data/` 사용처 전수 조사 보고서 → PRD에 첨부
- [ ] R8.4 미사용 레거시 파일 삭제 (검증 후)
- [ ] R8.5 `EnemyRenderConfig.stateMachine` optional → 모든 유닛 state-machine화 후 required로 변경
- [ ] R8.6 Red Units 의존 제거 — 모든 enemy가 LF2 스프라이트 가지면 BootScene의 Red Units 로딩 + anim 블록 삭제
- [ ] R8.7 `FIRST_HIT_MS` 같은 매직 넘버 및 주석-기반 legacy noop 코드(`// Legacy event — ...`) 전부 제거

**크기**: M (파일 조사 + 삭제 + 테스트 스캔)

**성공 기준**:
- `src/` 전체에서 "legacy" / "deprecated" / "backup" / "// removed" 같은 주석 0
- 사용되지 않는 파일/디렉터리 0
- `// TODO`, `// FIXME`, `// HACK`는 유지하되 목록화하여 PRD 부록으로 관리

---

## Phase R7: 테스트 유틸 정리

**문제**
- `FIRST_HIT_MS = 1300` 같은 매직 넘버가 특정 hero attack speed 가정
- knight attack speed 변경 시 테스트 연쇄 실패

**결정**
`tests/helpers/` 에 타이밍 숨기는 헬퍼:
```ts
triggerFirstHeroHit(gc): void      // cooldown + windup 모두 진행
spawnEnemyAt(gc, type, lane, x): EnemyModel
advanceTo(gc, elapsedMs): void
```

**작업**
- [ ] R7.1 `tests/helpers/game.ts` 헬퍼 파일
- [ ] R7.2 기존 `FIRST_HIT_MS` 사용처 4곳 교체
- [ ] R7.3 헬퍼 자체 테스트

**크기**: S

---

## 전체 순서 & 일정

R1 → R2 → R3 → R4 → R5 → R6 → R7 → R8 (레거시 정리)

**이유**:
- R1 (LaneManager) 가 모든 이후 Phase의 의존. 먼저.
- R2 (서브시스템) 가 R3/R5/R6 를 깨끗이 만듦.
- R3 (projectile 통합) 후 R4 이벤트 정리 자연스러움.
- R5/R6/R7은 독립적 — R4 이후 어느 순서로도 가능.
- R8 (레거시 정리) 은 맨 나중. 새 구조 들어간 뒤 안 쓰는 잔재만 남아있을 때 한번에.

**예상 총 크기**: 4~5 세션 분량.

---

## 완료 기준

- [ ] GameController ≤ 350 LOC
- [ ] BaseGameWorld ≤ 500 LOC
- [ ] LaneManager가 lane 접근의 단일 창구
- [ ] Projectile 시스템 통합, 중복 코드 0
- [ ] 하나의 버그 수정이 최대 2파일 편집으로 끝남
- [ ] 808+ 테스트 통과 유지 (새 테스트 추가 포함)
- [ ] TypeScript `as any` 0회 (src/ 전체)
- [ ] `src/` 에 미사용 디렉터리 / 백업 파일 / dead function 0
