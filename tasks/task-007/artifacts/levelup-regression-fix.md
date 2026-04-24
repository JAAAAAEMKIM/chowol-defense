# LevelUpEventFlow.test.ts 회귀 — 원인 분석 + 수정 이력

- **Date**: 2026-04-23 (task-007)
- **File**: `src/domain/__tests__/integration/LevelUpEventFlow.test.ts`
- **관련 ADR**: ADR-015 (level_up_choices_offered 이벤트 신설)
- **Status**: ✅ 수정 완료

---

## 1. 증상

task-005 종료 시점에는 vitest **995 pass / 0 fail** 이었으나, task-006 종료 시점에 **994 pass / 1 fail** 로 전환:

```
FAIL src/domain/__tests__/integration/LevelUpEventFlow.test.ts
   > 1) level_up 발생 직후 동일 tick 에서 level_up_choices_offered 가 뒤이어 emit 된다
   AssertionError: expected -1 to be greater than or equal to 0
```

단독 실행 시 pass (`npx vitest run LevelUpEventFlow.test.ts` → 2/2), 전체 suite 실행 시 fail.

## 2. 원인 분석

### 2.1 재현 범위

다른 integration 테스트와 짝지어 실행한 결과:
- LevelUpEventFlow + GameLifecycle → **fail** (Math.random 소비 후)
- LevelUpEventFlow + AugmentAndBehavior → **fail**
- LevelUpEventFlow + EnemyStateMachine → **fail**
- LevelUpEventFlow + BalanceAndEdgeCases → **pass** (uses vi.useFakeTimers 등 Math.random 영향 적음)

### 2.2 근본 원인

기존 테스트는 raw `Math.random` 기반:

```ts
function tickUntilLevelUp(gc: GameController, maxMs: number = 120000, stepMs: number = 100): GameEvent[] {
  // gc.tick() 내부에서 Math.random 으로 적 스폰 / 드랍 / dodge 결정
}
```

다른 integration 테스트가 먼저 실행되면 `Math.random` 의 호출 횟수에 따라 내부 v8 상태가 달라져, **LevelUpEventFlow 실행 시 스폰 패턴이 변화** → 특정 시드 조합에서 hero 가 적을 빨리 처치하지 못해 `gate_destroyed` 이벤트가 **`level_up` 보다 먼저 도달** → `if (gc.isGameOver()) break` 로 조기 종료 → `level_up` 이벤트를 못 잡고 `findIndex(...level_up) === -1` → fail.

task-006 자체가 깨뜨린 것은 아니며, **task-005 도입 시점부터 존재하던 test isolation flakiness** 가 integration 테스트 수 증가로 인해 실행 순서 조합이 바뀌면서 표면화된 것.

### 2.3 진단 실측 (seed=42 LCG mock 적용)

```
EV SUMMARY {"enemy_spawned":19, "gate_damaged":119, "hero_attack_windup":8,
            "enemy_damaged":9, "enemy_killed":6, "level_up":1, "level_up_choices_offered":1}
gameOver=false, level=2, gateHp=1060, break@30600ms
```

즉 LCG deterministic seed 에서는 30.6s 지점에 `level_up` + `level_up_choices_offered` 가 정상 발생. gate HP 는 절반 이상 잔존.

## 3. 수정

GameLifecycle 1.5 테스트와 동일한 `Math.random` LCG mock 패턴을 적용:

```ts
function installDeterministicRandom(): () => void {
  let state = 42;
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  });
  return () => spy.mockRestore();
}
```

각 `it(...)` 시작 시 `installDeterministicRandom()` 호출 + `afterEach(() => vi.restoreAllMocks())` 로 테스트 격리 보장. `tickUntilLevelUp` 의 `maxMs` 는 `5 * 60 * 1000` 으로 확장 (seed=42 기준 30s 내 도달이지만 여유).

### 3.1 practiceMode 시도 (기각)

중간 단계로 `practiceMode: true` 를 시도했으나 `EnemyLifecycleSystem.tickSpawn` 이 `ctx.practiceMode` 에서 early-return 해 **적이 아예 스폰되지 않음** → level_up 불가 확인. 본래 경로 유지.

## 4. 검증

- 단독 실행: `npx vitest run src/domain/__tests__/integration/LevelUpEventFlow.test.ts` → **2 pass / 0 fail**
- 전체 vitest: `npx vitest run` → **995 pass / 2 skipped / 0 fail**
- tsc: **0 errors**

## 5. 재발 방지

- Math.random 에 의존하는 integration 테스트는 **반드시 LCG seed mock 적용** — GameLifecycle 1.5 를 canonical 패턴으로.
- 앞으로 추가하는 스폰/드랍/크리티컬 테스트는 동일 헬퍼를 공용 util 로 빼서 재사용 권장 (task-007 범위 외).
