# Task-004 — DataManager 해체 (α 경로) + STAT_UPGRADES domain 단일화

- **상태**: ✅ 완료 (2026-04-23)
- **실행**: 2026-04-23 단일 세션 (task-003과 병렬)
- **상위 계획**: `.omc/plans/task-003-plan-v2.md` §task-004

---

## 1. 배경

task-001(R1~R8)·task-002(Phase 1) 이후 잔여 레거시의 한 축이 `DataManager/DataSource 추상화` + `STAT_UPGRADES` 이중화였다. 리뷰에서 두 가지 치명 이슈가 드러남:

- **GDD 미준수 (밸런스 약화)**: `src/data/UpgradeData.ts`의 STAT_UPGRADES 9 항목이 GDD §10 line 1158 canonical 값의 약 1/1.5~1/2 수준. 즉 프로덕션이 GDD 공식 밸런스보다 약한 값을 유저에게 제공 중이었음 (예: atk_flat 5 vs GDD 8, max_hp 50 vs GDD 80). GameStateManager.levelUp() 이 legacy 쪽을 호출.
- **이중화된 데이터 소스 추상화**: `DataManager + IGameDataSource + MemoryDataSource`가 "향후 JSON/서버 이관 대비" 명분으로 도입되었으나, 서버/JSON 전환 근거 코드 0건. 결과적으로 같은 상수를 두 단계 전달하는 계층만 추가되어 유지보수 비용만 증가.

## 2. 선결 확정

- **STAT_UPGRADES canonical = domain** (`docs/GDD.md` line 1158 대조 확인). atk_flat=8, atk_percent=0.12, atk_speed=0.15, crit_chance=0.05, crit_damage=0.25, max_hp=80, def=5, gate_hp=200, xp_gain=0.15, range=30 (10 항목).
- **DataManager α 경로 확정** (해체 후 domain constants 직접 참조). ADR-014 신설.

## 3. 스코프

### 코드 변경

1. **STAT_UPGRADES 단일화**
   - `src/data/UpgradeData.ts` 빈 스텁 (getRandomStatUpgrades/STAT_UPGRADES legacy 배열 둘 다 삭제)
   - 신설 `src/domain/services/StatUpgradeService.ts` — `getRandomStatUpgrades(count)` + `getAllStatUpgrades()`. domain SSoT(`BalanceConstants.STAT_UPGRADES`)를 얇게 감싸는 순수 헬퍼. Phaser 의존 0.
   - `src/managers/GameStateManager.ts` import 경로만 치환: `'../data/UpgradeData'` → `'../domain/services/StatUpgradeService'`.
2. **DataManager α 제거**
   - `src/managers/DataManager.ts` 빈 스텁.
   - `src/data/IGameDataSource.ts`·`MemoryDataSource.ts` 빈 스텁.
   - `src/data/EnemyData.ts`·`HeroData.ts` 빈 스텁 (참조 0 확인).
3. **소비자 → domain constants 직접 참조**
   - `src/entities/Hero.ts:8,87` — `HERO_CONFIGS[type].baseStats` 직접 사용.
   - `src/entities/Gate.ts:6,13,20` — `GATE.hp` 직접 사용.
   - `src/managers/GameStateManager.ts:8,92-100` — `HERO_CONFIGS`/`GATE` 직접 사용.
4. **BootScene dataManager.initialize() 제거**
   - `src/scenes/BootScene.ts:5,415` — import 제거 + `await dataManager.initialize()` 라인 제거. `create()`는 async 불필요해져 sync로 전환. BGM/asset 로드는 Phaser preload pipeline이 책임.
5. **타입 이중화 해소 (HeroStats)**
   - legacy `src/data/IGameDataSource.ts`의 `HeroStats` 인터페이스는 스텁화로 사라짐. domain `HeroBaseStats`가 사실상 치환.
   - 별도로 `StatUpgrade` 타입 이중화 발견: legacy `src/types/GameTypes.ts`의 `StatUpgrade.stat`은 `keyof HeroStats | 'gateHp' | 'xpGain'`로 과도하게 좁혀져 domain `StatUpgrade.stat: string`과 호환 안됨. `src/types/Events.ts`의 `hero:level_up` payload import를 domain 으로 교체하여 해결. (자세한 내용: `artifacts/polished-hero-stats-migration.md`.)

### 의도적 제외

- `src/types/GameTypes.ts` 전체 이관은 task-007 스코프. 본 task는 `Events.ts`의 `StatUpgrade` 하나만 교체.
- entities/managers 의 rm 실행은 하지 않음 — 폐하의 rm 요청 리스트에 전달.

## 4. 성공 기준 결과

| 기준 | 측정 | 결과 |
|------|------|:----:|
| `rg "from.*DataManager\|from.*data/IGameDataSource\|from.*data/MemoryDataSource\|from.*data/UpgradeData\|from.*data/EnemyData\|from.*data/HeroData" src/` | grep | **0** ✅ |
| `rg "dataManager\." src/` | grep | **0** ✅ |
| `rg "STAT_UPGRADES" src/` 결과가 전부 domain 경로 또는 테스트/주석 | grep | ✅ (레거시 파일은 주석만) |
| `rg "getRandomStatUpgrades" src/` | grep | 전부 `domain/services/StatUpgradeService` 경로로 귀결 ✅ |
| `src/data/*.ts` 내용 | 빈 스텁 5개 | ✅ (3-4 LOC) |
| `src/managers/DataManager.ts` | 빈 스텁 | ✅ (4 LOC) |
| 988 도메인+매니저 테스트 녹색 | `npx vitest run` | **988 pass / 1 skipped / 0 fail** ✅ |
| GDD §10 `STAT_UPGRADES` 밸런스 적용 | `StatUpgrades.test.ts` 23건 | **전부 녹색** ✅ |
| `npx tsc --noEmit` | tsc | **0 errors** ✅ |
| `npx vite build` | build | **success (5.12s)** ✅ |

## 5. 산출 파일

### 신설
- `src/domain/services/StatUpgradeService.ts`
- `tasks/task-004/prd.md`
- `tasks/task-004/adr.md`
- `tasks/task-004/artifacts/stat-upgrades-gdd-diff.md`
- `tasks/task-004/artifacts/visual-regression-points.md`
- `tasks/task-004/artifacts/polished-hero-stats-migration.md`
- `tasks/task-004/artifacts/commit-draft.md`

### 수정
- `src/managers/GameStateManager.ts` — import 경로 + reset() 치환
- `src/entities/Hero.ts` — import 경로 + constructor 치환
- `src/entities/Gate.ts` — import 경로 + constructor 치환
- `src/scenes/BootScene.ts` — import 제거 + create() sync 전환
- `src/types/Events.ts` — StatUpgrade import 경로를 domain 으로

### 빈 스텁 (task-001 R8과 동일 관례 — "삭제파일" 주석 한 줄 + `export {};`)
- `src/data/UpgradeData.ts`
- `src/data/IGameDataSource.ts`
- `src/data/MemoryDataSource.ts`
- `src/data/EnemyData.ts`
- `src/data/HeroData.ts`
- `src/managers/DataManager.ts`

## 6. 후속 task 영향

- **task-005** (entities + behaviors 일괄 삭제) — 본 task가 `src/entities/Hero.ts`, `Gate.ts`의 `dataManager` 의존을 제거했으므로 task-005에서 두 파일을 빈 스텁화하는 데 장애물 없음. `src/managers/DataManager.ts`의 최종 `rm`은 task-005 rm 요청에 병합 권장.
- **task-007** — `src/data/` 디렉토리 자체 `rmdir` 및 `src/types/GameTypes.ts`의 `StatUpgrade` legacy 정의 정리 예정.

## 7. 밸런스 영향 (유저 체감)

STAT_UPGRADES 9/9 항목 전부 강화 (GDD 복원). 유저는 "레벨업 보상 체감이 강해짐" — 의도된 변화이며 GDD 준수 복원이다. 연속 레벨업 시나리오에서 HP/ATK 총합이 이전보다 약 1.5~1.6배 증가 추정 (`artifacts/stat-upgrades-gdd-diff.md` 참조).
