# 코드 개선 PRD (Product Requirements Document)

**작성일**: 2026-04-22
**기준**: 코드 평가 점수 7.1/10 → 목표 8.5+/10
**원칙**: 작은 단위로 쪼개서 하나씩. 각 작업은 독립적으로 커밋 가능.

---

## 평가 요약

| 영역 | 현재 | 목표 | 핵심 개선 |
|------|:---:|:---:|----------|
| 아키텍처 | 8 | 9 | 도메인 경계 정리 |
| 확장성 | 8 | 9 | AoE 하드코딩 제거 |
| 코드 품질 | 7 | 8.5 | god method 분해 |
| 테스트 | 9 | 9.5 | RNG 주입, 프레젠테이션 테스트 |
| 상태 관리 | 7 | 8.5 | 버그 수정 + 직렬화 |
| 성능 | 6 | 8 | 레인 파티셔닝 + 캐싱 |
| 에러 처리 | 5 | 7.5 | 검증 + 방어 코딩 |
| 게임 패턴 | 7 | 8.5 | 데미지 파이프라인 |

---

## Task List

### Phase A: 버그 수정 (즉시)

- [x] **A1. removeAugment 패시브 효과 미복원 버그**
  - 파일: `AugmentEffectProcessor.ts:179-183`
  - 문제: 증강 제거 시 xpMultiplier, cooldownMultiplier, gateRegen, statBoost 등이 영구 잔류
  - 수정: 제거 시 전체 증강 상태를 처음부터 재계산 (rebuild from scratch)
  - 크기: S

- [x] **A2. momentum 이중 추적**
  - 파일: `GameController.ts:741` + `AugmentEffectProcessor.ts:319-323`
  - 문제: 두 곳에서 momentum 스택 관리 → 드리프트 위험
  - 수정: AugmentEffectProcessor에만 통합
  - 크기: S

### Phase B: 안전성 (작은 단위)

- [x] **B1. HeroModel.applyStat 검증 추가**
  - 파일: `HeroModel.ts:72-82`
  - 문제: unsafe cast, 잘못된 stat명 무시, 음수 atkSpeed → NaN
  - 수정: stat명 검증 + 범위 clamp (atkSpeed > 0.1 등)
  - 크기: S

- [x] **B2. BEHAVIORS 맵 unknown type 경고**
  - 파일: `GameController.ts:318`
  - 문제: 알 수 없는 적 타입이 무경고로 BasicBehavior 사용
  - 수정: `console.warn` 추가
  - 크기: XS

- [x] **B3. behaviorData 타입 안전성**
  - 파일: `IEnemyBehavior.ts:39`, 각 Behavior 파일
  - 문제: `Record<string, unknown>` → 캐스트 필요
  - 수정: 각 Behavior에 typed state interface 정의
  - 크기: M (9개 Behavior 파일)

### Phase C: 코드 품질 — processHeroAttack 분해

- [x] **C1. findTarget() 추출**
  - 파일: `GameController.ts:460-490`
  - 추출: 타겟 탐색 로직 → `private findNearestTarget(): EnemyEntry | null`
  - 크기: S

- [x] **C2. applyDamageToTarget() 추출**
  - 파일: `GameController.ts:490-530`
  - 추출: 기본 데미지 적용 + 리플렉터 체크
  - 크기: S

- [x] **C3. applyAttackAugmentEffects() 추출**
  - 파일: `GameController.ts:530-580`
  - 추출: 번, 체인 라이트닝, 폭발 AoE
  - 크기: S

- [x] **C4. processTargetReactions() 추출**
  - 파일: `GameController.ts:580-650`
  - 추출: onDamaged 행동 반응 (분신, 버서크, 레인 전환)
  - 크기: S

- [x] **C5. 기사 AoE를 hero config/strategy로 이동**
  - 파일: `GameController.ts:623-646`
  - 문제: `if (heroType === 'knight')` 하드코딩
  - 수정: `HeroConfig.attackPattern: 'single' | 'aoe'` 추가, strategy에서 처리
  - 크기: M

### Phase D: 데미지 파이프라인

- [x] **D1. IDamageModifier 인터페이스 정의**
  - 새 파일: `domain/combat/IDamageModifier.ts`
  - 인터페이스: `modify(context: DamageContext): DamageContext`
  - 크기: S

- [x] **D2. 개별 modifier 구현**
  - 새 파일들: `BurnModifier.ts`, `ChainLightningModifier.ts`, `ExplosiveModifier.ts`, `PierceModifier.ts`, `AoEModifier.ts`
  - 기존 processHeroAttack의 인라인 로직을 각 modifier로 추출
  - 크기: M

- [x] **D3. CombatPipeline 조합**
  - 새 파일: `domain/combat/CombatPipeline.ts`
  - 증강에 따라 modifier 체인 동적 구성
  - 크기: M

### Phase E: 성능 최적화

- [x] **E1. 레인별 적 파티셔닝**
  - 파일: `GameController.ts`
  - 변경: `enemies: Map<string, EnemyEntry>` → `enemiesByLane: Map<Lane, Map<string, EnemyEntry>>`
  - 효과: 타겟 탐색 O(n) → O(n/3), 스킬 레인 필터 즉시
  - 크기: M

- [x] **E2. tick 내 배열 캐싱**
  - 파일: `GameController.ts:126,236`
  - 문제: getEnemies(), processAugmentEffects에서 매 프레임 Array.from()
  - 수정: tick() 시작 시 1회 빌드, 공유
  - 크기: S

- [ ] **E3. EnemyModel 오브젝트 풀링 (선택)**
  - 문제: 매 스폰 new EnemyModel(), 매 사망 GC
  - 수정: Pool<EnemyModel> 구현
  - 크기: L (선택적)

### Phase F: 테스트 강화

- [x] **F1. GameController에 RNG 주입** (CombatCalculator, ChainLightningModifier 이미 rng 주입 완료)
  - 파일: `GameController.ts`
  - 변경: 생성자에 `rng: () => number` 추가, 모든 Math.random() 대체
  - 크기: M

- [x] **F2. AugmentEffectProcessor에 RNG 주입**
  - 파일: `AugmentEffectProcessor.ts:310,376`
  - 크기: S

- [x] **F3. 통합 테스트 55종 작성** (70개 통합 테스트, 7개 카테고리)
  - 참조: `docs/TODO_INTEGRATION_TESTS.md`
  - 크기: L (단계적 진행)

### Phase G: 아키텍처 정리

- [x] **G1. SkillData/AugmentData를 domain/data/로 이동** (SkillData 완료, AugmentData는 별도)
  - 문제: 도메인이 도메인 밖 `src/data/`에 의존
  - 수정: `src/data/SkillData.ts` → `src/domain/data/SkillData.ts`
  - 크기: S

- [x] **G2. 프레젠테이션에서 SkillRegistry import 제거**
  - 파일: `BaseGameWorld.ts:10`
  - 문제: 프레젠테이션이 스킬 전략 객체를 직접 참조
  - 수정: GameEvent에 effectKey 포함 → 프레젠테이션은 이벤트에서 읽음
  - 크기: M

- [x] **G3. 모달 UI 패턴 추출**
  - 파일: `GameWorld.ts:672-981`
  - 문제: showLevelUpModal (130줄) + showAugmentModal (142줄) 구조 중복
  - 수정: `createCardModal()` 공통 헬퍼 추출
  - 크기: M

### Phase H: 스킬 unlock 데이터 드리븐

- [x] **H1. SkillConfig에 unlockLevel 추가**
  - 파일: `types.ts`, `SkillData.ts`
  - 문제: R 스킬 레벨 6 잠금이 `GameWorld.ts:139`에 하드코딩
  - 수정: `unlockLevel: number` 필드 추가, tryUseSkill에서 데이터 참조
  - 크기: S

---

## 우선순위 실행 순서

```
즉시:     A1 → A2 → B1 → B2          (버그 + 안전성, 각 S 크기)
다음:     C1 → C2 → C3 → C4 → C5    (god method 분해, 각 S-M)
그 다음:  E1 → E2                     (성능, M+S)
장기:     D1 → D2 → D3               (데미지 파이프라인, M)
기반:     F1 → F2 → G1 → G2 → H1    (테스트/아키텍처, 각 S-M)
선택:     E3 → F3 → G3 → B3          (대형 작업)
```

---

## 완료 기준

각 Task 완료 시:
1. 기존 457 테스트 전부 통과
2. 새 테스트 추가 (해당 변경에 대한)
3. TS 에러 0
4. 빌드 성공
5. 필요 시 GDD/ADR 동기화
