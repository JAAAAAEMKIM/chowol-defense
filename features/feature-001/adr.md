# Feature-001 ADR — 아키텍처 리팩토링 R1~R8

본 문서는 feature-001에서 확정된 결정들을 기록합니다. 프로젝트 전반의 ADR은 `docs/ADR.md` 참조.

---

## ADR-F1-1 — LaneManager가 `EnemyEntry` 반환

**Status**: Accepted (2026-04-23)

**Context**: PRD 원안은 `getEnemiesInLane(lane): Iterable<EnemyModel>`. 그러나 `CombatPipeline`/`ChainLightningModifier`는 `for (const [eid, entry] of context.getEnemiesInLane(...))` 튜플 패턴을 쓰고, reflect 경로는 `entry.behavior.isReflecting?.()`를 호출한다. `EnemyModel`만 반환하면 두 경로가 깨진다.

**Decision**: `LaneManager`는 `EnemyEntry { id, model, behavior }`를 반환한다. `getEnemiesInLane(lane): ReadonlyMap<string, EnemyEntry>`.

**Consequence**: 기존 호출부가 수정 최소로 적응. reflect/chain-lightning 회귀 방지.

---

## ADR-F1-2 — `findBodyCollision`은 "첫 히트"

**Status**: Accepted

**Context**: PRD는 "충돌"이라고만 명시. 현 `processHeroProjectiles`는 lane 내 적을 insertion order로 순회하다 첫 히트에서 `break`. "최근접"이 아니다.

**Decision**: `findBodyCollision(lane, x, y, radius, ignoreDying=true): EnemyEntry | null`은 **첫 번째** 히트 반환. `ignoreDying=true`일 때 `model.isTargetable()` 필터, `false`일 때 `model.isAlive()` 필터.

**Consequence**: 투사체 타겟팅 동작이 리팩토링 전후 비트-정확 보존. 회귀 테스트 작성 가능.

---

## ADR-F1-3 — tick 순서 1:1 보존 + EnemyLifecycle 3분할

**Status**: Accepted

**Context**: PRD §R2 원안은 `enemyLifecycle → augment → heroCombat → projectiles` 순. 그러나 현재 코드는 `spawn → augment → enemyAI → enemyProj → heroProj → heroAttack`. 이 순서에는 두 가지 **은닉된 계약**이 있다.
- **A**: augment → enemyAI → freeze 즉시성(동일 tick 반영)
- **B**: enemyProj → heroProj → heroAttack → 동일 tick 이중 타깃팅 방지

**Decision**: tick 순서를 1:1 보존한다. 그러기 위해 `EnemyLifecycleSystem`을 `tickSpawn` / `tickAI` / `tickGameOver` **3분할**한다. 회귀 테스트 `TickOrder.test.ts`로 계약 고정.

**Consequence**: "서브시스템 하나가 tick 하나"라는 이상은 양보하되, 게임 동작 계약은 완전 보존.

---

## ADR-F1-4 — 이벤트 큐는 공유 단일 큐

**Status**: Accepted

**Context**: `splitEnemy`가 `beginDyingFor` 내부에서 `enemy_split`를 재귀 push한다. 시스템별 로컬 큐로 쪼개면 spawn→damage→kill 순서 보장이 깨진다. Presentation은 이 순서에 민감(BaseGameWorld의 이벤트 분배).

**Decision**: `SystemContext.events: GameEvent[]`는 모든 서브시스템이 공유하는 단일 큐. Tick 내 emit 순서가 보존된다.

**Consequence**: system-local 큐 병합 로직 제거. 이벤트 순서 불변식 단순화.

---

## ADR-F1-5 — Projectile 이벤트는 kind-별 별도 payload

**Status**: Accepted

**Context**: 통합 후보안 중 하나는 `projectile_hit`에 `targetId?: string` optional. 그러나 이는 소비자에서 non-null 가드/`as` 캐스트 유발 → CLAUDE.md 불변식("`as any` 금지") 위반.

**Decision**: 이벤트 4종 분리:
- `projectile_spawned` (공통, kind 필드 discriminator)
- `projectile_hit_enemy` (hero→enemy 전용, targetId 필수)
- `projectile_hit_gate` (enemy→gate 전용)
- `projectile_expired`

**Consequence**: Discriminated union으로 타입 안전성 확보. 새 kind 추가 시 이벤트 추가 또는 기존 payload 확장 선택 가능.

---

## ADR-F1-6 — `hero_attack` 이벤트 제거 / 동명 텍스처 키 유지

**Status**: Accepted

**Context**: `hero_attack` 이벤트는 GameController emit 3곳 + Presentation no-op consumer 1곳으로 이미 dead. 하지만 동명 **텍스처 키 `'hero_attack'`** 은 BootScene·KnightBehavior·HeroRenderConfig·KnightHero·MemoryDataSource 5곳에서 **활성 사용**. 일괄 치환 시 hero sprite 깨짐.

**Decision**: 이벤트(삭제) ≠ 텍스처 키(유지). R4에서 `GameEvent` union·emit·consumer만 제거. 텍스처 키는 그대로.

**Consequence**: Hero sprite 로딩 경로 무영향. 이벤트 네임스페이스와 에셋 네임스페이스를 분리한다는 원칙 확립.

---

## ADR-F1-7 — Renderer는 Fanout 분배

**Status**: Accepted

**Context**: 이벤트 분배 후보는 (a) `renderers.forEach(r => r.handleEvent(ev))` Fanout, (b) `Map<type, Renderer[]>` 구독 등록. Tick당 이벤트 최대 수십 × 렌더러 4 ≈ 200회로 병목 없음.

**Decision**: Fanout. 각 렌더러 내부에서 `switch(event.type)` 필터.

**Consequence**: 새 이벤트 추가 시 switch 한 줄만 추가. 렌더러 등록 로직 단순.

---

## ADR-F1-8 — Origin은 `feetOriginY` config 필드

**Status**: Accepted

**Context**: state-machine 적(bandit)은 origin(0.5, 1.0), legacy 적·hero는 (0.5, 0.75). 일괄 (0.5, 1.0) 전환 시 legacy 스프라이트 캔버스 여백 차이로 발이 레인 밖으로 뜸. Hero는 `showSlash` 보정 필요.

**Decision**: `HeroRenderConfig`/`EnemyRenderConfig`에 `feetOriginY?: number` (default 1.0) 필드. state-machine 유닛만 1.0, 나머지 legacy·hero는 0.75.

**Consequence**: 유닛별 per-asset 튜닝 가능. 에셋 교체 시 필드 값만 조정하면 되어 미래 확장 용이.

---

## ADR-F1-9 — 테스트 타이밍 헬퍼는 이벤트 관측 기반

**Status**: Accepted

**Context**: `FIRST_HIT_MS = 1300`은 Knight atkSpeed 0.8(interval 1250ms) 가정. Archer는 1125ms, augment로 공속 변하면 깨짐. 시간값 하드코딩은 스펙 변경에 취약.

**Decision**: `triggerFirstHeroHit(gc, capMs=5000)`는 첫 `enemy_damaged` 이벤트가 나올 때까지 16ms 간격 tick. 상한 초과 시 throw.

**Consequence**: 공속 변경·영웅 변경·투사체 flight-time 변경에 모두 강건. 테스트-구현 결합 완화.

---

## ADR-F1-10 — Legacy는 "빈 스텁 + 주석"으로 표시

**Status**: Accepted (폐하 지시)

**Context**: `rm`으로 파일을 삭제하지 않고 내용만 비워 "삭제파일" 주석 한 줄만 남긴다.

**Decision**: 대상 파일을 `// 삭제파일 (R8 Legacy 정리 2026-04-23)` + `export {};` 로 덮어쓴다. 디렉토리·파일 자체는 보존.

**Consequence**: git history에 삭제 경로가 명확히 남고, 재생이 필요하면 해당 파일에 그대로 코드를 되돌릴 수 있다. 단, import하는 코드가 없음은 grep으로 보장해야 한다.
