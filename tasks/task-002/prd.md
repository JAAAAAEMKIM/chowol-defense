# Task-002 — Legacy Migration (R9) — Phase 1

- **상태**: ✅ Phase 1 완료 (2026-04-23)
- **시작**: 2026-04-23
- **범위**: R9 전체는 2~3주짜리 대공사이므로 **Phase 1(이번 세션)** 은 위험 낮은 기계적 치환·등록만 수행. UI/Scene `GameStateManager` 마이그레이션은 **Phase 2 이후 별 task**로 분리.

---

## Phase 1 범위 (이번 세션)

1. **R9-a — `LANES[lane].y/x` 16건 → `laneManager.laneY(lane)` 치환**
   - 대상: `BaseGameWorld.ts` 8건, `PracticeWorld.ts` 5건, `HeroRenderer.ts` 2건, 기타
   - `src/config/Constants.ts LANES` 상수는 **이번 Phase에선 제거하지 않음** (UIScene 등 presentation 서브시스템이 아직 의존 가능)
   - 각 Scene이 `GameController.laneManager` 접근자를 통해 laneY 조회

2. **UIScene GameConfig 등록**
   - 현재 `scene.launch('UIScene')` 호출 시 `Scene key not found` 경고
   - `src/config/GameConfig.ts`의 `scene: [...]` 배열에 `UIScene` 추가
   - UIScene 내부 `GameStateManager` 의존은 그대로 유지(Phase 2 범위)

3. **MED-2 — `spawnClone` 중복 dead code 정리**
   - `GameController.spawnClone` + `HeroCombatSystem.wireSpawnClone` 경로는 실제 호출되지 않음
   - Phantom은 `onTick` 기반 clone 스폰이며 `EnemyLifecycleSystem.createActionContext`만 사용
   - GameController와 HeroCombatSystem의 spawnClone wire 전부 삭제

## Phase 2+ (별 task로 분리 예정)

- UIScene/MenuScene/GameOverScene/StatsPanel/SkillPanel 의 `GameStateManager` 의존 제거
- Hero/Gate 의 `registerHero`/`registerGate` 역참조 구조 제거
- BootScene `DataManager.initialize()` 경로 치환
- `src/entities/`·`src/data/`·`src/managers/` 빈 스텁화
- `src/config/Constants.ts LANES` 상수 완전 제거

**예상 소요**: 2~3주. 별 task로 설계·진행 필요.

## 성공 기준 (Phase 1)

| 기준 | 측정 |
|------|------|
| presentation 의 `LANES[...].y`/`LANES[...].x` = 0 | grep |
| `Scene key not found: UIScene` 경고 = 0 | Playwright 콘솔 |
| GameController·HeroCombatSystem의 spawnClone wire/private 메서드 = 0 | grep |
| 988+ 테스트 녹색 | vitest |
| tsc green · build success | tsc · vite build |
| Playwright 로 knight·archer 씬 전환 정상 | 자동 재현 |

## 불변

- `src/config/Constants.ts LANES` 상수 자체는 **유지** (Phase 2)
- `GameStateManager`·`DataManager`·`src/entities/`·`src/data/`·`src/managers/` **건드리지 않음**
