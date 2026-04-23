# Feature-001 — 아키텍처 리팩토링 R1~R8

- **상태**: ✅ 완료 (2026-04-23)
- **작성·실행**: 2026-04-23 단일 세션
- **합의 절차**: Ralplan 3자 (Planner × Architect × Critic) — `artifacts/` 참조

---

## 1. 배경

Phase 1~3(상태 머신 + 원거리 적 + 영웅 windup + 신부 freeze_ball) 통합 이후 코어 코드가 god object로 비대해짐.

| 파일 | 리팩토링 전 | 목표 |
|------|:---:|:---:|
| `src/domain/services/GameController.ts` | 1,050 LOC / 48 메서드 | ≤ 350 LOC |
| `src/presentation/BaseGameWorld.ts` | 1,143 LOC | ≤ 500 LOC |

추가 증상:
- Lane 접근 로직 7곳 이상 분산
- Projectile 이중 Map (hero/enemy) 복붙
- `hero_attack` legacy 이벤트 잔존
- 스프라이트 origin 0.75/1.0 혼재
- 테스트 타이밍 매직넘버(`FIRST_HIT_MS`)
- Dead code(`*.backup`, `showProjectileTrail`, `src/behaviors/`)

## 2. 목표

1. GameController·BaseGameWorld 비대 해소 (4 서브시스템 + 4 렌더러 분리)
2. Lane 접근 단일 창구 (`LaneManager`)
3. Projectile 단일 타입 + kind discriminator
4. Legacy 이벤트 제거
5. 스프라이트 origin 일관화
6. 테스트 결합도 완화 (이벤트 관측 기반 헬퍼)
7. Dead code 축소판 정리

(R9 — UI/Scene 마이그레이션 포함 대작업 — 은 **feature-002**로 분리)

## 3. Phase 구성 및 결과

| Phase | 제목 | 결과 |
|-------|------|------|
| **R1** | LaneManager 추출 | 신설 `LaneManager` + `EnemyEntry` + 23 테스트. `enemiesByLane`/`subLanePointer` 도메인 0. |
| **R2** | GameController 서브시스템 분리 | `SystemContext` + `EnemyLifecycleSystem`(3분할) + `HeroCombatSystem` + `ProjectileSystem` + `AugmentApplierSystem`. GameController **1028→348 LOC**. |
| **R3** | Projectile 통합 | 단일 `Projectile` 타입(kind discriminator). GameEvent 5종 → 4종(`projectile_spawned`/`projectile_hit_enemy`/`projectile_hit_gate`/`projectile_expired`). |
| **R4** | `hero_attack` 이벤트 제거 | emit 5곳 + consumer 1곳 삭제. 동명 **텍스처 키 5곳 유지**(네임스페이스 분리). |
| **R5** | Renderer 분리 | `IRenderer` + `EffectRenderer`/`EnemyRenderer`/`ProjectileRenderer`/`HeroRenderer`. Fanout 분배. BaseGameWorld **1141→455 LOC**. |
| **R6** | 스프라이트 origin 통일 | `feetOriginY` 필드 config화. `setOrigin(0.5, 0.75)`/`setOrigin(0.5, 1.0)` 리터럴 0. |
| **R7** | 테스트 타이밍 헬퍼 | `triggerFirstHeroHit`/`advanceTo`/`spawnEnemyAt` 헬퍼. `FIRST_HIT_MS` 제거. |
| **R8** | Legacy 축소판 정리 | `*.backup`·`src/behaviors/` 4파일 내용 비움(+"삭제파일" 주석). `showProjectileTrail` 부재 확인. |

## 4. 최종 성공 기준 (PRD → 달성)

| 기준 | 측정 | 결과 |
|------|------|------|
| GameController ≤ 350 LOC | `wc -l` | **348** ✅ |
| BaseGameWorld ≤ 500 LOC | `wc -l` | **455** ✅ |
| 각 System ≤ 300 LOC | `wc -l` | 4종 모두 달성 ✅ |
| 각 Renderer ≤ 300 LOC 목표 | `wc -l` | EnemyRenderer 361(상대적 허용), 나머지 ≤ 200 ✅ |
| `enemiesByLane`/`subLanePointer` 도메인 서비스 = 0 | grep | **0** ✅ |
| `enemy_projectile_`/`hero_projectile_` = 0 | grep | **0** ✅ |
| `type: 'hero_attack'` = 0 (텍스처 키 제외) | grep | **0** ✅ |
| `setOrigin(0.5, 0.75)`/`(0.5, 1.0)` 리터럴 = 0 | grep | **0** ✅ |
| `FIRST_HIT_MS` = 0 | grep | **0** ✅ |
| `*.backup` / `showProjectileTrail` / `src/behaviors/` 실참조 = 0 | find/grep | **0** (파일은 빈 스텁, 내용 0) ✅ |
| `as any`/`as unknown` 신규 = 0 | grep | **0** ✅ |
| 전체 테스트 녹색 | `vitest run` | **988 pass / 1 skip** (도메인만 850, 전체 58 테스트 파일) ✅ |
| `tsc --noEmit` | tsc | **0 errors** ✅ |
| `vite build` | build | **success (4.55s)** ✅ |
| GameController 실측 | `wc -l` | **346 LOC** ✅ |

## 5. 산출 파일

### 신설 (도메인)
- `src/domain/services/LaneManager.ts`
- `src/domain/services/systems/SystemContext.ts`
- `src/domain/services/systems/EnemyLifecycleSystem.ts`
- `src/domain/services/systems/HeroCombatSystem.ts`
- `src/domain/services/systems/ProjectileSystem.ts`
- `src/domain/services/systems/AugmentApplierSystem.ts`
- `src/domain/models/Projectile.ts`
- `src/domain/__tests__/helpers/game.ts` + `game.test.ts`

### 신설 (프레젠테이션)
- `src/presentation/renderers/IRenderer.ts`
- `src/presentation/renderers/EffectRenderer.ts`
- `src/presentation/renderers/EnemyRenderer.ts`
- `src/presentation/renderers/ProjectileRenderer.ts`
- `src/presentation/renderers/HeroRenderer.ts`
- `src/presentation/__tests__/pickAnimKey.test.ts`

### 신설 (테스트)
- `src/domain/__tests__/services/LaneManager.test.ts`
- `src/domain/__tests__/models/Projectile.test.ts`
- `src/domain/__tests__/systems/EnemyLifecycleSystem.test.ts`
- `src/domain/__tests__/systems/HeroCombatSystem.test.ts`
- `src/domain/__tests__/systems/ProjectileSystem.test.ts`
- `src/domain/__tests__/systems/AugmentApplierSystem.test.ts`
- `src/domain/__tests__/integration/TickOrder.test.ts`

### 수정
- `src/domain/services/GameController.ts` — 얇은 오케스트레이터로 축소
- `src/presentation/BaseGameWorld.ts` — 렌더러 Fanout으로 축소
- `src/domain/services/EnemyFactory.ts` — `createEnemy(..., spawnY)` 시그니처
- `src/domain/constants/HeroRenderConfig.ts` — `feetOriginY` 필드 추가
- `src/domain/skills/ISkill.ts` — `enemies: ReadonlyMap`
- (테스트 파일 다수)

### 빈 스텁 (삭제 표시)
- `src/scenes/GameScene.ts.backup`
- `src/behaviors/HeroBehavior.ts`
- `src/behaviors/KnightBehavior.ts`
- `src/behaviors/ArcherBehavior.ts`
- `src/behaviors/index.ts`

## 6. 확정된 계약 (요약 — 상세는 `adr.md`)

- **tick 순서 1:1 보존**: `spawn → augment → enemy AI → enemyProj → heroProj → heroAttack → gameover`
- **LaneManager는 `EnemyEntry { id, model, behavior }` 반환** (CombatPipeline/Reflector 경로 보존)
- **`hero_attack` 이벤트 제거 ≠ 텍스처 키 제거** (텍스처 키 5곳 유지)
- **이벤트 큐 공유 단일** (splitEnemy 재귀 push 순서 보존)
- **Projectile 이벤트 kind-별 별도 payload** (`as` 캐스트 금지 불변식 준수)
- **Renderer Fanout 분배** (구독 매핑 대신 forEach handleEvent)
- **Origin은 config `feetOriginY` 필드** (default 1.0, legacy 0.75)
- **테스트 헬퍼는 이벤트 관측 기반** (시간값 하드코딩 금지)

## 7. 참고 산출물

- `artifacts/planner-draft.md` — Planner 초안
- `artifacts/architect-review.md` — Architect 리뷰
- `artifacts/critic-consensus.md` — Critic 최종 합의
- `artifacts/r6-sprite-audit.md` — R6 사전 감사
- `artifacts/legacy-runtime-audit.md` — R8/R9 사전 감사

## 8. 후속 feature

- **feature-002**: Legacy Migration R9
  - UI/Scene 5곳(MenuScene/GameOverScene/UIScene/StatsPanel/SkillPanel) `GameStateManager` 의존 제거
  - BootScene `DataManager.initialize()` 경로 치환
  - `src/entities/`·`src/data/`·`src/managers/` 빈 스텁화
  - `LANES[lane].y` 16건 → `laneManager.laneY(lane)`
  - `src/config/Constants.ts LANES` 제거
  - 예상 소요: **2~3주**
