# 구조 개선 PRD (Product Requirements Document)

**작성일**: 2026-04-22
**기준**: 코드 평가 점수 8.2/10 → 목표 9.0/10
**리뷰어**: Game Dev Guru (2차 리뷰)
**원칙**: 확장성과 응집도 중심. 캐스트 제거, Open-Closed 준수.

---

## 평가 요약

| 영역 | 현재 | 목표 | 핵심 개선 |
|------|:---:|:---:|----------|
| 아키텍처 | 8.5 | 9.0 | Reflector 캡슐화, AugmentData 이동 |
| 확장성 | 8.5 | 9.5 | ActionProcessor 분리, AugmentHandler 패턴 |
| 응집도 | 8.0 | 9.0 | GameController 500줄 이하, 3중 switch 제거 |
| 타입 안전성 | 8.0 | 9.0 | as any 제거, HeroType 통합 |

---

## Task List

### Phase A: 8.5 달성 — 저노력 고효과 (즉시)

- [x] **A1. Reflector 상태 접근을 행동 인터페이스로 캡슐화**
  - 파일: `IEnemyBehavior.ts`, `ReflectorBehavior.ts`, `GameController.ts`
  - 문제: GameController에서 `(behaviorData as unknown as ReflectorBehaviorData).reflectActive` 캐스트 5곳
  - 문제: `GameController.ts:419`에서 **모든 적**에 reflector 전용 tickTime 업데이트 (불필요한 연산)
  - 수정:
    - `IEnemyBehavior`에 `isReflecting?(): boolean` optional 메서드 추가
    - `tickTime` 관리를 Behavior 내부(`onTick`)로 이동
    - `applyDamageToTarget()`에서 `entry.behavior.isReflecting?.()` 호출로 교체
    - GameController의 `ReflectorBehaviorData` import + 캐스트 5곳 제거
  - 크기: S-M

- [x] **A2. AugmentData를 domain/data/로 이동**
  - 파일: `src/data/AugmentData.ts` → `src/domain/data/AugmentData.ts`
  - 문제: 도메인이 도메인 밖 `src/data/`에 의존, `GameWorld.ts:765,774`에 `as any` 캐스트
  - 수정: G1(SkillData 이동)과 동일 패턴. 파일 이동 + 모든 import 경로 업데이트
  - 후속: `as any` 캐스트 제거 (타입 일치 보장)
  - 크기: S

- [x] **A3. HeroType 이중 선언 통합**
  - 파일: `src/domain/data/SkillData.ts:6`, `src/domain/interfaces/types.ts`
  - 문제: `HeroType`이 두 파일에서 독립 정의 → 3번째 영웅 추가 시 한 곳만 수정하면 런타임 버그
  - 수정: `SkillData.ts`에서 `HeroType` 재선언 제거, `interfaces/types.ts`에서 import
  - 크기: XS

### Phase B: 9.0 도전 — 중-고노력 고효과

- [x] **B1. IEnemyActionContext 인터페이스 주입 — EnemyAction 유니온 + switch 제거**
  - 파일: `IEnemyBehavior.ts`, `GameController.ts`, 9개 Behavior 파일
  - 신규: `domain/interfaces/IEnemyActionContext.ts`
  - 문제: Behavior가 `EnemyAction[]` 데이터를 반환 → GameController가 switch로 해석 (9종)
  - 문제: 새 action type 추가 시 EnemyAction 유니온 + GameController switch 동시 수정 → OCP 위반
  - 문제: Tell, Don't Ask 위반 — Behavior가 요청만 하고 Controller가 해석
  - 수정:
    ```
    interface IEnemyActionContext {
      shiftLane(enemyId: string, toLane: Lane): void;
      damageGate(damage: number): void;
      spawnClone(config: CloneConfig): void;
      activateBerserk(enemyId: string, speedMult: number, atkMult: number): void;
      createPortal(position: Position, lane: Lane): void;
      splitEnemy(parentId: string, children: ChildConfig[]): void;
      reflectStart(enemyId: string): void;
      reflectEnd(enemyId: string): void;
      moveEnemy(enemyId: string, dx: number): void;
    }
    ```
    - `IEnemyBehavior.onTick(state, context, actions: IEnemyActionContext)` — Behavior가 직접 실행
    - `EnemyAction` 유니온 타입 제거, processEnemies의 switch 제거
    - GameController가 `IEnemyActionContext` 구현체를 Behavior에 주입
    - 테스트: action 데이터 검증 → context mock 호출 검증으로 전환
  - 효과: GameController 500줄 이하 축소, 새 action 추가 시 context 메서드만 추가
  - 참고: Unity/Unreal 게임 엔진의 표준 패턴 (Context injection)
  - 크기: M-L (9개 Behavior + 테스트 수정 포함)

- [x] **B2. IAugmentHandler 패턴으로 3중 switch 제거**
  - 파일: `AugmentEffectProcessor.ts` (신규: `domain/augments/IAugmentHandler.ts` + 개별 handler)
  - 문제: `addAugment`(130줄) + `rebuildPassiveState`(50줄) + `getAttackModifiers`(50줄)에서 증강 타입별 switch 3중 중복
  - 문제: 새 증강 타입 추가 시 3곳 동시 수정 필요
  - 수정:
    ```
    interface IAugmentHandler {
      onAdd(augment, hero?, gate?): void;
      onRemove(augment, hero?, gate?): void;
      getPassiveState?(): Partial<PassiveState>;
      getAttackModifiers?(): Partial<AttackModifiers>;
    }
    ```
    - 각 증강 타입별 handler 구현 (15개)
    - AugmentEffectProcessor가 handler 레지스트리를 통해 위임
  - 효과: 새 증강 추가가 1파일 1핸들러로 끝남
  - 크기: L

### Phase C: 추가 개선 (선택)

- [ ] **C1. 프레젠테이션 이벤트 핸들러 테스트**
  - 파일: `BaseGameWorld.ts:543-586` (processEvents, 19개 이벤트 분기)
  - 문제: 프레젠테이션 레이어 테스트 0건
  - 수정: 이벤트-비주얼 매핑을 별도 모듈로 추출, Phaser 없이 테스트 가능하게
  - 크기: M

- [ ] **C2. Object Pooling (E3 이월)**
  - 파일: `GameController.ts`, `EnemyFactory.ts`
  - 문제: 매 스폰 new EnemyModel(), 매 사망 GC
  - 수정: Pool<EnemyModel> 구현
  - 조건: 후기 웨이브에서 프레임 드롭 관측 시 진행
  - 크기: L

---

## 우선순위 실행 순서

```
즉시 (8.5 달성):   A1 → A2 → A3
다음 (9.0 도전):   B1 → B2
선택:              C1 → C2
```

---

## 완료 기준

각 Task 완료 시:
1. 기존 545+ 테스트 전부 통과
2. 새 테스트 추가 (해당 변경에 대한)
3. TS 에러 0
4. 빌드 성공
5. `as any`, `as unknown as` 캐스트 감소 확인
