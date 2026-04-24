# Visual/Runtime Regression Points (task-004)

Playwright 자동 회귀는 폐하가 직접 수행. 본 문서는 **수동 체크 지점 체크리스트**를 제공한다.

## 1. BootScene → MenuScene 전환

- **변화**: `BootScene.create()`가 `async` → sync로 전환 (`await dataManager.initialize()` 제거).
- **체크 포인트**:
  - [ ] BootScene 로딩바 100% 후 MenuScene이 **즉시** 전환. 빈 프레임 없음.
  - [ ] Phaser console 에러/경고 0건 (`Scene is already running`, `Asset not found` 등).
  - [ ] MenuScene에서 BGM이 정상 재생 (BGM 로드 race 없음 — Phaser preload 파이프라인이 보장).

## 2. audioManager.init 순서

- **변화**: 없음. init() 호출 순서는 `createAnimations()` 이후 그대로.
- **체크 포인트**:
  - [ ] MenuScene 첫 진입 시 `level_up`·`bgm` 등 오디오 키가 `audioManager` 내부 맵에 정상 로드.

## 3. Hero/Gate 초기화 스탯

- **변화**: `Hero`/`Gate` 엔티티가 `dataManager.getHeroStats/getGateStats` 대신 domain `HERO_CONFIGS`·`GATE`를 직접 참조. **값은 이전과 동일** (domain BalanceConstants는 MemoryDataSource의 원천이었음).
- **체크 포인트**:
  - [ ] knight 선택 시 HP 600, ATK 35(→ domain), AtkSpeed 0.8, CritChance 0.10, CritDamage 1.5, DEF 8, Range 180.
  - [ ] archer 선택 시 HP 350, ATK 28, AtkSpeed 1.2, CritChance 0.15, CritDamage 2.0, DEF 0, Range 550.
  - [ ] Gate HP 2000.
- **경고**: Legacy `src/config/Constants.ts`의 `KNIGHT_STATS`/`ARCHER_STATS`는 값이 domain과 약간 다름(KNIGHT ATK 40 vs domain 35, RANGE 200 vs 180 등). Hero/Gate 엔티티가 실제 프로덕션에서 `new`로 인스턴스화되는지는 task-005 착수 전 한 번 더 확인 필요 (`new KnightHero`/`new Hero`/`new Gate` 호출처 0건인지). 확인 결과: **프로덕션 new 0건** — 엔티티 자체가 dead code. 스탯 차이는 런타임 체감 무영향. 하지만 엔티티 constructor 타입체크 보장을 위해 치환은 필요.

## 4. 레벨업 보상 체감 (GDD 복원)

- **변화**: STAT_UPGRADES legacy(약한 값) → domain(GDD 원본, 9/9 강화 + 1 추가 = `range`).
- **체크 포인트**:
  - [ ] 1 레벨업 모달에 보이는 `atk_flat` 설명이 **"ATK +8"** (legacy는 "공격력 +5"였음).
  - [ ] 1 레벨업 모달에 보이는 `max_hp` 설명이 **"MaxHP +80"**.
  - [ ] 1 레벨업 모달에 보이는 `gate_hp` 설명이 **"GateHP +200"**.
  - [ ] **`range` 옵션 등장** — 지금까지 보이지 않던 "사거리 증가 +30px" 선택지가 추첨 풀에 포함됨.
  - [ ] 선택 후 실제 스탯 변화가 GDD 값과 정확히 일치 (예: `atk_flat` 선택 시 hero.atk += 8).

## 5. 레벨업 연속 시나리오

- **변화**: 누적 강화량이 1.5~1.7배 증가 (`stat-upgrades-gdd-diff.md` 참조).
- **체크 포인트**:
  - [ ] 연습 모드에서 XP 부스트로 레벨 5까지 빠르게 올린 뒤, 5회 연속 `atk_flat` 선택 → hero.atk 초기값 +40 (legacy는 +25이던 것).
  - [ ] 웨이브 체감: 이전보다 적 처치 속도가 빠르고, 웨이브 5~10 돌파 타이밍이 약 1.3~1.5× 빠름.

## 6. tsc/빌드/테스트 (자동 회귀)

- [x] `npx tsc --noEmit` = 0 errors.
- [x] `npx vitest run` = 988 passed / 1 skipped / 0 failed.
- [x] `npx vite build` = success (5.12s).

## 7. Fallback 시나리오

- **변화**: 없음. `GameStateManager.getHero()`의 `_heroEntity === null` fallback 경로는 이전과 동일하게 `_heroStats` (내부 캐시) 반환. 단 내부 캐시 초기화가 이제 domain `HERO_CONFIGS`에서 옴.
- **체크 포인트**:
  - [ ] 테스트 모드(엔티티 미등록)에서 `GameStateManager.getHero()`가 knight 기본값(HP 600, ATK 35...)을 반환.
