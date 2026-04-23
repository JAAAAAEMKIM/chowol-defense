# 지켜라! 초월 (Defend the Transcendence)

## 필수 참조 문서

작업 전 반드시 읽을 것:
- **[GDD](docs/GDD.md)** — 밸런스 수치의 Single Source of Truth. 코드 변경 시 GDD 동기화 필수.
- **[ADR](docs/ADR.md)** — 아키텍처 결정 기록 + **현재 구조 지도(ADR-012)**. 편집 전 반드시 통독.
- **[PRD_ARCHITECTURE_REFACTOR](docs/PRD_ARCHITECTURE_REFACTOR.md)** — 진행 중인 구조 리팩토링 계획 (R1~R8). 새 기능 추가는 가능한 이 흐름과 충돌 없이.

## 아키텍처 요약 (상세는 ADR-012)

```
src/domain/          ← 순수 TypeScript, Phaser 없음, 800+ 테스트
  constants/          BalanceConstants (GDD SSoT, LANE_Y, LANE_SUBLANES_Y, HERO_ATTACK, ENEMY_STATE), HeroRenderConfig
  models/             EnemyModel(상태머신), Hero, Gate, Projectile, Turret, Aura, GroundEffect
  behaviors/          10종 적 행동 (IEnemyBehavior Strategy — basic/rush/tank/split/shifter/berserker/phantom/reflector/tunneler/archer/thrower)
  skills/             8종 스킬 (ISkill Strategy) + SkillRegistry
  combat/             CombatPipeline + Chain/Explosive/Burn modifiers
  services/           GameController(비대 — R2 분리 대상), EnemyFactory, SpawnScheduler, AugmentService, ...
  interfaces/         types (Lane/EnemyType/EnemyAnimState), IEnemyBehavior, IEnemyActionContext

src/presentation/    ← Phaser 렌더링 (도메인에 의존)
  BaseGameWorld.ts    공통 렌더링 (비대 — R5 분리 대상): 이벤트 분배, 스프라이트 동기화, 투사체/이펙트
  GameWorld.ts        게임 모드 Shell
  PracticeWorld.ts    연습 모드 Shell

src/behaviors/, src/entities/, src/data/  ← 레거시 (R8에서 정리 예정)
```

## 확장 가이드

| 추가 항목 | 필요한 작업 |
|----------|-----------|
| 새 스킬 | `domain/skills/NewSkill.ts` 생성 + SkillRegistry 등록 |
| 새 영웅 | BalanceConstants + HeroRenderConfig + 스킬 파일들 + SkillRegistry |
| 새 적 (근접/원거리 공통) | `domain/behaviors/NewBehavior.ts` + BalanceConstants (ENEMY_BASE_STATS / SPECIAL_ENEMY_BASE_STATS / RANGED_ENEMY_BASE_STATS) + BEHAVIORS 맵 + ENEMY_RENDER_CONFIGS |
| 새 원거리 적 | BasicBehavior 상속 + `performAttack`에서 `actions.beginRangedAttack(...)` + `getRecoveryMs` 오버라이드 |
| 새 증강 (기존 타입) | AugmentData.ts에 항목 추가만 |
| 새 증강 (새 타입) | AugmentEffect 유니온 + AugmentEffectProcessor 케이스 추가 |

## 핵심 불변식 (NEVER break)

- 도메인 코드에 Phaser import 금지. (`grep -r 'phaser' src/domain/` = 0)
- 프레젠테이션에 게임 로직 금지 (도메인 호출만).
- 적 Kill 경로는 **항상 `processKill()` → `beginDyingFor(id, events)`**. 직접 `removeEnemy()` 금지.
- `isAlive()`(hp>0)와 `isTargetable()`(살아있고 dying 아님) 구분해서 사용.
- Lane 쿼리는 `getEnemiesInLane(lane)` 경유 (R1 후엔 `LaneManager`).
- `as any` / `as unknown` 캐스트 금지 — discriminated union 사용.
- GDD 수치 변경 시 BalanceConstants.ts 동기화 필수.
- Model y === sprite.y (state-machine 적). Legacy 적은 origin(0.5, 0.75) 유지 (R6까지).
- 영웅/적 렌더링은 HeroRenderConfig/EnemyRenderConfig 사용 (ternary 금지).

## 명령어

- 테스트: `npx vitest run src/domain/__tests__/`
- 타입 체크: `npx tsc --noEmit`
- 빌드: `npx vite build`
