# Task-005 ADR — entities/objects/GraphicService 빈 스텁화 + `level_up_choices_offered` 신설

본 문서는 task-005 에서 확정된 결정들을 기록합니다. 프로젝트 전반 ADR은 `docs/ADR.md` (ADR-015) 참조.

---

## ADR-T5-1 — Legacy Entity/Objects/GraphicService 계층 일괄 빈 스텁화

**Status**: Accepted (2026-04-23)

**Context**: `src/entities/**`, `src/objects/**`, `src/services/GraphicService.ts` 는 이미 프로덕션에서 `new *` 호출 0건 (실측 재확인). 그러나 파일들은 여전히 존재하며 `src/services/interfaces.ts` 의 6종 인터페이스(ITarget/IGraphicService/…)를 통해 도메인적 존재감을 유지. 또한 `GameStateManager` 가 `type Hero`/`type Gate` 를 import 하고 있어 **type 의존만으로 죽은 코드가 아닌 것처럼 보이는 상황**.

**Decision**: 파일 18개를 일괄 빈 스텁화 ("삭제파일 — task-005 …" 주석 + `export {};`). 동시에 `services/interfaces.ts` 에서 entities 전용 인터페이스 6종을 삭제하고 `GameStateManager` 는 entity 파일에 대한 type 의존을 완전히 제거.

**거절한 대안**:
- β: "`src/entities/` 만 삭제, `src/objects/` 는 향후 ParticleService 등에서 재사용 대비 유지" — `src/objects/Effect.ts` 는 GraphicService 가 유일 소비자이고, 그 GraphicService 도 dead. 보존 근거 없음.
- γ: 실제 `rm` 수행 — 폐하 지시("파일 rm 금지. 빈 스텁만")에 의해 배제.

**Consequence**:
- `rg "from.*entities"` grep 0건 달성. task-007 의 `rmdir` 을 위한 전제 조건 완료.
- git log 에 삭제 이력이 파일 수정 커밋으로 남아 이후 "왜 비어있나" 추적 가능.
- CI/type 체크가 legacy 경로 재유입을 즉시 차단.

---

## ADR-T5-2 — `level_up_choices_offered` 는 `level_up` 확장이 아닌 별도 이벤트

**Status**: Accepted (2026-04-23)

**Context**: UIScene 레벨업 모달은 `{ newLevel, choices }` payload 를 요구한다. domain `level_up` 이벤트는 `{ newLevel, isMilestone }` 만 emit. 선택지 3가지:

1. **`level_up` payload 에 `choices` 추가** — 기존 `level_up` 구독자(domain 통합 테스트 `GameLifecycle.test.ts` 등)의 Extract<GameEvent, {type:'level_up'}> 추론이 확장 payload 로 재계산되며, 만약 consumer 가 구조분해를 타입 좁게 쓰면 TypeScript 경고. 또한 `isMilestone` 만 필요한 소비자가 매 레벨업마다 무시할 `choices: StatUpgrade[3]` 를 payload 로 받음 (payload 부풀림).
2. **별도 이벤트 `level_up_choices_offered` 신설** — `level_up` 은 "레벨이 올랐다" 순수 신호, `level_up_choices_offered` 는 "UI 가 모달을 띄울 후보" 라는 의도 분리. `level_up` 구독자는 영향 받지 않음.
3. **XPLevelService.addXP() 반환 `LevelUpResult.choices` 로 노출** — 이벤트 경로가 아닌 반환값 경로가 되어 UIScene(presentation)이 domain XPLevelService 를 직접 호출해야 하고, 이는 domain-presentation 경계 깨짐.

**Decision**: **선택 2 (별도 이벤트)**. `level_up` 은 순수 레벨 신호 유지, `level_up_choices_offered` 가 UI 모달 전용 payload 운반.

**Consequence**:
- UI 는 모달을 띄울 때 `level_up_choices_offered` 한 이벤트만 구독하면 됨 (상태 머신 단순화).
- `isMilestone` 을 `level_up_choices_offered` payload 에도 복제 포함 — 모달 UI 가 "25 레벨 milestone — 증강 선택으로 전환" 결정을 할 때 `level_up` 과 `level_up_choices_offered` 두 이벤트를 동시에 들을 필요 없게 함.
- `level_up` emit 직후 동일 tick 에 `level_up_choices_offered` 가 뒤따르는 **고정 순서**가 계약. 통합 테스트가 이 순서를 보장.

---

## ADR-T5-3 — Gate damage reduction 의 SSoT = domain AugmentEffectProcessor + GateModel

**Status**: Accepted (2026-04-23)

**Context**: 기존 damage reduction 계산 지점 3곳:
1. `src/entities/Gate.ts:58-70` — augments 를 `gameState.getAugments()` 로 직접 조회 후 reduction 합산 (entity 빈 스텁화로 dead).
2. `src/managers/GameStateManager.damageGate():327-360` — 동일 로직 (`_gateEntity` null 일 때만 분기 실행). entity 소멸 이후엔 항상 실행.
3. `src/domain/services/AugmentEffectProcessor.getGateDamageReduction()` + `GateModel.takeDamage(amount, damageReduction?)` — domain 쪽. 이미 `EnemyLifecycleSystem._applyGateDamage` 와 `ProjectileSystem.tickEnemy` 에서 사용 중.

단, `HeroCombatSystem.applyDamageToTarget` (reflector 반사) 와 `ProjectileSystem._applyDamageToTarget` (reflector 반사) 두 경로가 `ctx.gate.takeDamage(damage)` 만 호출하고 `damageReduction` 을 넘기지 않음 → reflect 데미지에는 gate_boost 증강 효과가 누락되는 inconsistency.

**Decision**: domain SSoT 일원화. `HeroCombatSystem` + `ProjectileSystem` 의 reflector 경로를 `ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction())` 로 통일. GameStateManager/entity 쪽 duplicate 로직은 task-006 6e 에서 제거 예정이며, 그 전까진 dead path 로 유지 (테스트 간접 의존 보호).

**거절한 대안**: `applyGateDamageReduction()` 을 AugmentEffectProcessor 또는 AugmentApplierSystem 에 별도 헬퍼로 추가 — 이미 `getGateDamageReduction() + GateModel.takeDamage(amount, reduction)` 두 primitives 가 존재하며 추가 헬퍼는 indirection 만 증가.

**Consequence**:
- 4개 gate_damaged emit 경로(EnemyLifecycle melee / ProjectileSystem enemy_to_gate / HeroCombat reflect / ProjectileSystem reflect) 가 모두 동일 damageReduction 파이프라인 경유.
- 유저 체감: reflector 증강 + gate_boost(damageReduction) 동시 보유 시 반사 데미지도 경감됨. 이전엔 gate_boost 우회되던 버그 — 수정 후 체감적으로 gate 가 "더 단단해짐" (gate_boost 증강이 모든 피격 경로에 일관 적용).
- 테스트 보호: `GateModel.test.ts` 의 `takeDamage(100, 0.3) → 70` 를 통해 계약 확립. `HeroCombatSystem.test.ts` / `ProjectileSystem.test.ts` 의 기존 케이스는 reflect 가드 자체는 통과 (reduction = 0 경로 유지).

---

## ADR-T5-4 — GameStateManager `register*` public API 제거 + 테스트 mock 경로 `__testOnly*` 격리

**Status**: Accepted (2026-04-23)

**Context**: `registerHero(hero: Hero)` / `registerGate(gate: Gate)` / `getHeroEntity()` / `getGateEntity()` 4개 public 메서드는 오직 `src/managers/__tests__/GameStateManager.test.ts:38,171` 에서만 호출됨 (프로덕션 호출 0). entity 계층이 빈 스텁화되어 `Hero`/`Gate` 타입 자체가 사라졌으므로 public API 를 그대로 유지하면:

- 타입 매개변수로 죽은 entity 파일 type 을 참조 → 유령 의존.
- 앞으로 "영웅 entity 등록을 재도입" 같은 혼선을 유발.

**Decision**: 4개 public API 전부 제거. 테스트 전용 단일 경로로 `__testOnlyRegisterHeroMock(hero: HeroEntityShape)` 를 신설하고 duck-type 인터페이스(`HeroEntityShape`/`GateEntityShape`) 는 GameStateManager 내부에 private 정의. task-007 에서 GameStateManager 테스트 파일 삭제와 함께 이 `__testOnly*` 경로도 최종 제거.

**Consequence**:
- 프로덕션 코드에서 entity 파일에 대한 type 의존 0건 달성 (`rg 'from.*entities' src/managers/` = 0).
- 테스트 호환성 유지 — 기존 mockHero shape (`getSkillCooldown/setSkillCooldown/getStats/updateStat/getLane/setLane`) 가 `HeroEntityShape` 와 그대로 일치.
- `__testOnly` prefix 가 "이 경로는 테스트만, 프로덕션 호출 금지" 라는 의도를 코드 리뷰/grep 에서 명확히 표시.

---

## ADR-T5-5 — `src/services/interfaces.ts` 는 유지하되 entities 전용 인터페이스 6종 제거 + `ICollisionTarget` 좁히기

**Status**: Accepted (2026-04-23)

**Context**: 파일 전체 삭제를 할 수 있었으나:
- `ICollisionService` 는 `src/services/CollisionService.ts` 의 public 계약. CollisionService 는 일반 generic 기반이라 interface 없이도 작동하지만, 미래 presentation 계층 추상화 훅 여지가 있음.
- Phaser 추상화 인터페이스군(ITimer/ITween/IGameObjectFactory/ISprite/…)은 presentation 계층이 잠재적으로 재사용할 수 있음.

**Decision**: 파일 유지, 섹션만 slim. 제거 대상:
- ITarget → 대체: 좁은 `ICollisionTarget` (x/y/lane/active).
- IEffectService / IDamageService / IProjectileService / ITargetService / IGraphicService → 전부 entities 전용. 제거.
- Effect / Projectile import → 파일 자체가 빈 스텁이므로 제거.

`ICollisionService` 는 시그니처만 `ICollisionTarget` 기반으로 타이트하게.

**Consequence**:
- `rg 'IEffectService\|IDamageService' src/` = 0. 고아 타입 0.
- task-007 에서 `ICollisionService` 도 실사용자 0 으로 확인되면 파일 통째로 제거 가능.

---

## ADR-T5-6 — Legacy 파일은 "빈 스텁 + 주석" 유지 (task-001 R8 / task-004 관례 재적용)

**Status**: Accepted (폐하 지시 재확인 — 2026-04-23)

**Decision**: 18 파일 모두 동일 패턴:
```ts
// 삭제파일 — task-005 Legacy Migration Phase 2 2026-04-23
// [대체 경로 설명]
export {};
```

실제 `rm` 은 폐하 요청 리스트 (단일 bash 블록) 로 전달.

**Consequence**: git log 에 삭제 의도 명확히 기록. import 0건임은 grep 보장 (§성공 기준).
