# P5 — 장기 개선 항목 적용

## P5-a — Vite code splitting

### Before

```
dist/assets/index-*.js  1,443 kB (gzip 394 kB)   // 단일 번들
```

### After

```ts
// vite.config.ts
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        'vendor-phaser': ['phaser'],
      },
    },
  },
  chunkSizeWarningLimit: 1000,
}
```

```
dist/assets/index-CmVHGDtB.js           217.25 kB │ gzip:  57.67 kB
dist/assets/vendor-phaser-DFK5Ua9d.js  1,208.11 kB │ gzip: 332.22 kB
```

| 지표 | Before | After | Delta |
|------|------:|------:|------:|
| 초기 app chunk (raw) | 1,443 kB | 217 kB | **−85%** |
| 초기 app chunk (gzip) | 394 kB | 58 kB | **−85%** |
| vendor chunk (raw) | — | 1,208 kB | (별도) |
| vendor chunk (gzip) | — | 332 kB | (별도) |

첫 진입 total = 217 + 1,208 = 1,425 kB (기존과 동일). 단, vendor chunk 는 코드 변경과 무관해 **재방문 시 캐시 적중** 으로 app chunk 만 재전송. HMR dev 사이클에서도 phaser 재번들 비용 제거.

## P5-b — Fisher-Yates shuffle

`StatUpgradeService`:

```ts
// Before: sort 편향 (V8 TimSort)
const shuffled = [...STAT_UPGRADES].sort(() => Math.random() - 0.5);

// After: 균등 분포 Fisher-Yates + rng 주입 가능
export function fisherYatesShuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    if (j !== i) {
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
  }
  return arr;
}

export function getRandomStatUpgrades(count: number = 3, rng: () => number = Math.random): StatUpgrade[] {
  const copy = [...STAT_UPGRADES];
  fisherYatesShuffle(copy, rng);
  return copy.slice(0, Math.min(count, copy.length));
}
```

Math.random spy 경로는 그대로 작동 — 기존 `LevelUpEventFlow.test.ts` 의 LCG seed mock 호환. rng 인수로 deterministic test 독립 주입도 가능.

## P5-c — eslint no-shadow (범위 조정)

프로젝트에 eslint 자체가 설치되어 있지 않음. 도구 도입은 별도 task 로 미룬다. 본 task 에서는 `CLAUDE.md` 불변식 섹션에 로컬 상수 섀도잉 금지 규칙 추가 대체.

## P5-d — causeOfDeath 확장 가능 유니온

```ts
// domain/interfaces/types.ts
export type CauseOfDeath = 'gate_destroyed' | 'timeout' | 'victory' | 'unknown';

export interface SessionSnapshot {
  ...
  readonly causeOfDeath: CauseOfDeath;
}

export interface GameOverResult {
  ...
  cause: CauseOfDeath;
}
```

현 시점 domain 은 항상 `'gate_destroyed'` 만 세팅. 향후 엔딩 확장 시 `BaseGameWorld.getSessionSnapshot` 분기만 추가하면 됨.

## P5-e — task-007 PRD 수치 정정

task-007 PRD 에 `998 passed / 2 skipped` 기록이 있었으나 실측은 `938 passed / 1 skipped`. ADR-016 "Verification" 섹션 및 task-008 commit-draft 에 반영. task-007 prd.md 자체는 과거 스냅샷 유지 — 정정은 ADR-016 (2026-04-24 섹션) 에서 공식 기록.

task-008 실측: **943 passed / 1 skipped / 60 test files** (신규 Wave+Breakthrough 5 테스트 추가).
