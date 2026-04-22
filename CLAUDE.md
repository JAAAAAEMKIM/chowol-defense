# 지켜라! 초월 (Defend the Transcendence)

## 필수 참조 문서

작업 전 반드시 읽을 것:
- **[GDD](docs/GDD.md)** — 밸런스 수치의 Single Source of Truth. 코드 변경 시 GDD 동기화 필수.
- **[ADR](docs/ADR.md)** — 아키텍처 결정 기록. 확장성/응집도 원칙 준수 필수.

## 아키텍처 요약

```
src/domain/          ← 순수 TypeScript, Phaser 없음, 457 테스트
  constants/          BalanceConstants (GDD), HeroRenderConfig
  models/             Hero, Enemy, Gate, Projectile, Turret, Aura, GroundEffect
  behaviors/          9종 적 행동 (IEnemyBehavior Strategy)
  skills/             8종 스킬 (ISkill Strategy) + SkillRegistry
  services/           GameController, SpawnScheduler, CombatCalculator, ...
  interfaces/         types, IEnemyBehavior

src/presentation/    ← Phaser 렌더링 (도메인에 의존)
  BaseGameWorld.ts    공통 렌더링 (protected)
  GameWorld.ts        게임 모드 Shell
  PracticeWorld.ts    연습 모드 Shell
```

## 확장 가이드

| 추가 항목 | 필요한 작업 |
|----------|-----------|
| 새 스킬 | `domain/skills/NewSkill.ts` 생성 + SkillRegistry 등록 |
| 새 영웅 | BalanceConstants + HeroRenderConfig + 스킬 파일들 + SkillRegistry |
| 새 적 | `domain/behaviors/NewBehavior.ts` + BalanceConstants + BEHAVIORS 등록 |
| 새 증강 (기존 타입) | AugmentData.ts에 항목 추가만 |
| 새 증강 (새 타입) | AugmentEffect 유니온 + AugmentEffectProcessor 케이스 추가 |

## 규칙

- 도메인 코드에 Phaser import 금지
- 프레젠테이션에 게임 로직 금지 (도메인 호출만)
- 영웅/적 렌더링은 HeroRenderConfig/EnemyRenderConfig 사용 (ternary 금지)
- GDD 수치 변경 시 BalanceConstants.ts 동기화
- 테스트: `npx vitest run src/domain/__tests__/`
- 빌드: `npx vite build`
