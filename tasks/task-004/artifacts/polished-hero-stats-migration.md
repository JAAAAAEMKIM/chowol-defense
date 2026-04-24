# HeroStats / StatUpgrade 타입 이중화 조치 기록 (task-004)

task-004 Plan v2 §2.3 이 예고한 "숨은 이중화" 실측 결과 및 최소침습 조치.

## 1. HeroStats 이중화 (해소)

세 곳 정의 존재:

| 위치 | 필드 | 비고 |
|------|------|------|
| `src/types/GameTypes.ts:19` | hp, maxHp, atk, atkSpeed, critChance, critDamage, def, range | **maxHp 포함** |
| `src/data/IGameDataSource.ts:6` | hp, atk, atkSpeed, critChance, critDamage, def, range | **maxHp 없음** |
| `src/domain/interfaces/types.ts:30` (as `HeroBaseStats`) | hp, atk, atkSpeed, critChance, critDamage, def, range | **maxHp 없음** — base stats라는 의미상 maxHp 제외 의도 |

**조치**: `src/data/IGameDataSource.ts` 빈 스텁화로 자동 소멸. domain `HeroBaseStats`와 legacy `src/types/GameTypes.ts`의 `HeroStats`는 이름·maxHp 필드 차이가 있으나 **Hero.ts에서 domain `HeroBaseStats`를 받아 `HeroStats` 형태(maxHp 포함)로 저장**하는 패턴으로 호환성 유지. Hero.ts 생성자:

```ts
const heroStats = HERO_CONFIGS[config.heroType].baseStats;  // HeroBaseStats (no maxHp)
super({
  ...config,
  hp: heroStats.hp,
  maxHp: heroStats.hp,  // maxHp ← hp 복제
});
```

**task-007 계획**: `src/types/GameTypes.ts`의 `HeroStats`를 domain 으로 흡수 (base는 `HeroBaseStats`, 런타임 상태는 `HeroStats = HeroBaseStats + { maxHp, hp }` 파생).

## 2. StatUpgrade 이중화 (긴급 해소 — 이번 task에서 치명적으로 드러남)

두 곳 정의 존재:

| 위치 | `stat` 타입 |
|------|------------|
| `src/types/GameTypes.ts:153` | `keyof HeroStats \| 'gateHp' \| 'xpGain'` — 10 항목의 유니온 |
| `src/domain/interfaces/types.ts:69` | `string` — 유연한 string |

### 발견 경위

`GameStateManager.levelUp()` 이 `domain` `getRandomStatUpgrades()` 를 호출하는 순간 tsc 에서 다음 에러:

```
error TS2322: Type 'import("domain/.../types").StatUpgrade[]' is not assignable to
              type 'import("types/GameTypes").StatUpgrade[]'.
  Types of property 'stat' are incompatible.
    Type 'string' is not assignable to type 'keyof HeroStats | "gateHp" | "xpGain"'.
```

원인: `eventManager.emit('hero:level_up', { ..., choices })` 에서 choices 타입이 `src/types/Events.ts` 의 payload 정의를 통과해야 하는데 그 정의가 legacy StatUpgrade 참조.

### 조치 (최소침습)

`src/types/Events.ts` 한 줄만 변경:

**Before**:
```ts
import type { Augment, EnemyType, StatUpgrade } from './GameTypes';
```

**After**:
```ts
import type { Augment, EnemyType } from './GameTypes';
// StatUpgrade는 domain(GDD SSoT)이 canonical.
// task-007에서 GameTypes 전체를 domain으로 이관 예정.
import type { StatUpgrade } from '../domain/interfaces/types';
```

### 소비자 영향 검증

`hero:level_up` 이벤트 소비자:
- `src/scenes/UIScene.ts:652` — `({ newLevel, choices }) => { ... }` 구조분해만 사용. `choices[i].stat` 를 분기 키로 쓰지 않고 `choices[i].name`, `choices[i].description`, `choices[i].value` 등 디스플레이 필드만 참조. **무영향**.
- `src/domain/__tests__/integration/StatUpgrades.test.ts` — 이미 domain StatUpgrade 기준으로 작성 (원래부터 domain canonical). **무영향**.

### `as any`/`as unknown` 사용 여부

**없음**. 불변식("`as any`/`as unknown` 금지") 준수. tsc 에러를 캐스트로 숨기지 않고 import 경로 교체로 해결.

## 3. legacy `src/types/GameTypes.ts`의 `StatUpgrade` 정의

본 task에서는 남김. 이유:
- 이 정의를 import하는 코드가 `src/types/Events.ts` 외에 없는지 사전 확인했으나, `src/types/GameTypes.ts` 자체를 삭제하면 23+ consumer 영향 (task-007 범위).
- legacy 정의는 과도하게 좁은(narrow) stat 타입을 강제하는 불완전 정의 → task-007에서 domain `StatUpgrade` 로 흡수하며 제거 예정.

**후속 작업 플래그**: `src/types/GameTypes.ts:153-160`의 `StatUpgrade` 인터페이스는 **현재 import 0건**. task-007에서 삭제 가능.

## 4. HeroStats keyof 사용처 영향

`GameStateManager.ts`의 다음 라인들:

```ts
updateHeroStat<K extends keyof HeroStats>(stat: K, value: HeroStats[K]): void { ... }
const stat = effect.stat as keyof HeroStats;  // line 506
this.updateHeroStat(stat, newValue as HeroStats[typeof stat]);  // line 519
```

은 legacy `HeroStats` (maxHp 포함)를 그대로 사용하며, StatUpgrade의 stat 타입이 domain string으로 넓어진 것과 무관. `applyStatBoost`은 `effect.stat` (AugmentEffect 내부 string)을 받으며 augment 쪽 타입은 이미 string. tsc 통과.

## 5. 결론

HeroStats 이중화는 `IGameDataSource.ts` 빈 스텁으로 자동 해소. StatUpgrade 이중화는 Events.ts 한 줄로 해소. 남은 legacy `src/types/GameTypes.ts` 의 `StatUpgrade` · `HeroStats` 정의는 task-007의 GameTypes 흡수 작업에서 일괄 정리 예정.
