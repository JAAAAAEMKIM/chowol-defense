# Task-004 ADR — DataManager 해체 (α) + STAT_UPGRADES domain 단일화

본 문서는 task-004에서 확정된 결정들을 기록합니다. 프로젝트 전반의 ADR은 `docs/ADR.md` (ADR-014) 참조.

---

## ADR-T4-1 — STAT_UPGRADES canonical은 `src/domain/constants/BalanceConstants.ts`

**Status**: Accepted (2026-04-23)

**Context**: STAT_UPGRADES 배열이 **legacy `src/data/UpgradeData.ts`** 와 **domain `src/domain/constants/BalanceConstants.ts`** 양쪽에 존재. 9/9 항목 값이 불일치. 예:
- `atk_flat`: legacy 5 / GDD 8
- `max_hp`: legacy 50 / GDD 80
- `gate_hp`: legacy 100 / GDD 200
- `xp_gain`: legacy 0.10 / GDD 0.15
GameStateManager.levelUp()은 legacy 쪽을 호출 — 즉 프로덕션이 GDD 공식 밸런스보다 약한 값을 적용 중. 이는 "GDD = SSoT" 원칙(CLAUDE.md 불변식) 위반이다. 또한 `presentation/GameWorld.ts:671`은 이미 domain 쪽을 사용 중이라 "레벨업 모달 UI 표시"와 "실제 적용값"이 서로 다른 문서를 보고 있었다.

**Decision**: GDD §10 line 1158 canonical = **domain**. `src/data/UpgradeData.ts`를 빈 스텁화하고 모든 소비자는 `src/domain/constants/BalanceConstants.ts`의 `STAT_UPGRADES`를 사용. 랜덤 추첨 헬퍼는 `src/domain/services/StatUpgradeService.ts`에 신설.

**Consequence**:
- 프로덕션 밸런스가 GDD와 일치 복원 (9 항목 강화). 유저 체감은 "레벨업 보상이 세짐" — 의도된 변화.
- presentation/domain 간 STAT_UPGRADES 불일치 해소.
- 다음 GDD 수정 시 domain 한 곳만 손대면 됨.

---

## ADR-T4-2 — DataManager α 경로: 데이터 소스 추상화 계층 제거

**Status**: Accepted (2026-04-23)

**Context**: `DataManager + IGameDataSource + MemoryDataSource` 3층 구조는 "향후 JSON/서버 데이터 소스 교체"를 위한 전략 패턴이었다. 그러나:
- 코드베이스 전체에서 `setDataSource` 호출 0건. `initialize()` 는 `Promise.resolve()` 즉시 반환.
- `JsonDataSource`, `ServerDataSource` 등 대체 구현 0건.
- `MemoryDataSource`가 하는 유일한 일은 `src/config/Constants.ts` 상수를 읽어 interface 형태로 포장.
- 현재 빌드 타임에 확정되는 domain constants가 생긴 이상 (`src/domain/constants/BalanceConstants.ts`), 런타임 추상화 계층은 순수 오버헤드.

**Decision** (α 경로): DataSource 추상화 계층을 제거하고 소비자가 domain constants를 직접 import한다.
- `src/managers/DataManager.ts`, `IGameDataSource.ts`, `MemoryDataSource.ts` → 빈 스텁.
- 소비자(`Hero.ts`, `Gate.ts`, `GameStateManager.ts`) → `HERO_CONFIGS`/`GATE` 직접 import.
- `BootScene.create()`의 `await dataManager.initialize()` 제거 → `create(): void` (sync).

거절한 대안 β: "DataManager를 domain 쪽 façade로 유지한 채 MemoryDataSource만 삭제" — 두 단계 pass-through가 사라지지 않아 실익 없음.

**Consequence**:
- 프로덕션에서 GDD constants 변경 시 런타임 로딩 단계 없음. 빌드 타임에 즉시 확정.
- 향후 진짜 JSON/서버 이관이 필요해질 때는 별도 로더 모듈을 명시적으로 도입 (이 시점에 ADR 신설).
- `src/data/` 디렉토리는 task-007에서 `rmdir` 예정 (5 파일 빈 스텁 + 폐하 rm 후).

---

## ADR-T4-3 — BootScene.create()는 sync

**Status**: Accepted (2026-04-23)

**Context**: 기존 `create()`가 `async`였던 유일한 이유는 `await dataManager.initialize()`. 이제 `initialize()` 자체가 사라짐. BGM/spritesheet 로딩은 이미 Phaser의 `preload()` 파이프라인에서 처리되며, `create()` 호출 시점엔 모든 에셋이 캐시에 있음이 보장된다(Phaser 스펙).

**Decision**: `BootScene.create()`를 `async` → sync로 변환. 내부에서 `audioManager.init(this)` → `createAnimations()` → `this.scene.start('MenuScene')`.

**Consequence**:
- 씬 전환 중 race condition 제거 — `async create()`는 Phaser scene lifecycle과 미묘하게 어긋날 수 있음(비동기 완료 전 Phaser가 다음 tick을 실행). sync로 단순화.
- 향후 진짜 async 리소스 로딩이 필요하면 `preload()` 안에서 처리하고 `create()`는 sync 유지 원칙.

---

## ADR-T4-4 — `StatUpgrade` 타입은 domain이 canonical

**Status**: Accepted (2026-04-23)

**Context**: `src/types/GameTypes.ts`의 `StatUpgrade.stat`은 `keyof HeroStats | 'gateHp' | 'xpGain'`로 과도하게 좁혀져 있어 domain `StatUpgrade.stat: string`과 불일치. `src/types/Events.ts`의 `hero:level_up` payload가 legacy 타입을 참조 중이었기에 GameStateManager가 domain의 `StatUpgrade[]`를 emit할 때 타입 불일치 발생.

**Decision**: `src/types/Events.ts`에서 `StatUpgrade` import를 domain `../domain/interfaces/types`로 교체. legacy `src/types/GameTypes.ts`의 `StatUpgrade` 인터페이스는 task-007에서 일괄 정리.

**거절한 대안**: `as unknown as StatUpgrade[]` 캐스트 — CLAUDE.md 불변식("`as any`/`as unknown` 금지") 위반.

**Consequence**:
- 이벤트 payload 타입이 GDD SSoT와 일관. consumer(UIScene) 쪽은 소비 패턴이 `{ newLevel, choices }` 구조분해뿐이라 무영향.
- task-007의 GameTypes → domain 이관 범위에서 StatUpgrade 관련 부채 선제 상환.

---

## ADR-T4-5 — Legacy 파일은 "빈 스텁 + 주석"으로 표시 (task-001 R8 관례 재적용)

**Status**: Accepted (폐하 지시 — 2026-04-23, task-001 ADR-F1-10 재확인)

**Context**: task-004 스코프의 6개 파일(`src/data/*` 5개 + `src/managers/DataManager.ts`)을 `rm`으로 삭제하지 않고 내용만 비워 "삭제파일" 주석 한 줄 + `export {};`로 덮어쓴다. 실제 `rm`은 폐하가 직접 수행.

**Decision**: 6 파일 모두 동일 패턴:
```ts
// 삭제파일 (task-004 DataManager 해체 + STAT_UPGRADES domain 단일화 2026-04-23)
// ...[대체 경로 설명]...
export {};
```

**Consequence**: git log 에 삭제 경로가 명확히 남고, 재생이 필요하면 해당 파일에 그대로 코드를 되돌릴 수 있다. 또한 import하는 코드가 없음은 grep으로 보장되었다 (§성공 기준 grep 4종 = 0).
