# Task-003 Commit Draft

**중요**: 본 task 의 커밋은 **폐하께서 직접** 실행하십시오. 아래는 초안입니다.

---

## 커밋 메시지 초안

```
feat(task-003): LANES 전수 제거 + EffectSystem LANES.middle 런타임 지뢰 제거 + LocationService 정리

Phase 2 레거시 마이그레이션 task-003 완료. domain `LANE_Y` / `LaneManager.laneY()`
단일 경로로 레인 Y 조회 일원화. EffectSystem 의 로컬 `const LANES = {top,middle,bottom}`
섀도잉이 숨기고 있던 `LANES.middle.y → undefined.y` 런타임 지뢰 해소.

변경 요약:
- src/config/Constants.ts: `LANES` 상수 선언 제거 (주석 1줄만 남김)
- src/systems/EffectSystem.ts: 로컬 LANES 섀도잉 2곳 제거 → `LANE_Y.top/mid/bottom`
  치환. 상단에 `LANE_Y` import 추가. 기존 하드코딩 y=200/400/600 이 실제 레인
  287/428/569 과 43~69px 오차 있던 상태도 동시 시각 정렬 (Knight Q/Archer E 영향).
- src/presentation/PracticeWorld.ts: `createLaneVisuals` 가 `laneManager.laneY()` 경유.
- src/presentation/renderers/HeroRenderer.ts: `LANES.mid.y` → `LANE_Y.mid`.
- src/scenes/UIScene.ts: `LANES[lane].y` → `LANE_Y[lane]`. StatUpgrade import 를
  domain 으로 1줄 swap (task-004 선행 작업의 타입 이중화 우회).
- src/entities/skills/KnightSkills.ts: `LANES[lane].y` → `LANE_Y[lane]` (최소 개입,
  task-005 에서 파일 통째로 삭제 예정).
- src/services/interfaces.ts: `ILocationService` 인터페이스 제거.
- src/services/LocationService.ts: 빈 스텁화 (export {}; + 제거 이력 주석).
  실제 `rm` 은 아래 "폐하 rm 요청" 참조.

검증:
- tsc --noEmit: 0 errors
- vitest run: 988 passed / 1 skipped / 57 test files
- vite build: success (7.92s)
- rg "\bLANES\." src/ = 0
- rg "LANES\[" src/ = 0
- rg "LANES\.middle" src/ = 0
- rg "from.*LocationService" src/ = 0
- rg "ILocationService" src/ = 0 (주석 1건만)
- grep LANES src/systems/EffectSystem.ts = 0

task-003 스코프 외 우회 수정 1건:
- src/scenes/UIScene.ts:6 — `StatUpgrade` import 를 `types/GameTypes` → `domain/interfaces/types`
  로 swap. 본 task 의 LANE_Y import 추가로 인해 선행 task-004 작업에서 만든
  StatUpgrade 타입 이중화(Events.ts domain · GameTypes legacy)가 노출된 결과.
  최소 개입(import 1줄)만 수행, 실제 domain 일괄 이관은 task-006 에서.

후속:
- task-004: DataManager α + STAT_UPGRADES domain 단일화
- task-005: entities/behaviors/objects 디렉토리 삭제 (KnightSkills.ts 포함)
- task-006: UI World API 도입 + UIScene 의 `LANE_Y[lane]` 를 `world.laneY(lane)` 로 최종 치환

PRD/ADR: tasks/task-003/prd.md, tasks/task-003/adr.md
```

---

## 폐하 `rm` 요청 리스트

본 task 에서는 Edit 으로 **빈 스텁 처리만** 완료. 실제 파일 삭제는 폐하께서 일괄 rm 으로 처리하시기 바랍니다:

- [ ] `rm src/services/LocationService.ts` — 빈 스텁. 참조 0건.

주의: `src/services/interfaces.ts` 는 여전히 다른 인터페이스(`ITarget` / `IGraphicService` 등) 를 보유하므로 **삭제하면 안 됩니다**. task-005 (entities 일괄 삭제) 이후 남은 export 가 전부 dead 인지 확인 후 task-007 에서 일괄 정리.

---

## 후속 ADR 갱신 (본 커밋에 포함)

- `docs/ADR.md` ADR-010 (Lane Coordinate System) 에 아래 1단락 추가:

  > **2026-04-23 task-003 갱신**: `src/config/Constants.ts` 의 legacy `LANES: Record<Lane, {y, index}>` 상수를 완전 제거. 레인 Y 좌표 조회는 `domain/services/LaneManager.laneY(lane)` (런타임) 또는 `domain/constants/BalanceConstants.LANE_Y[lane]` (정적) 두 경로로 일원화. EffectSystem 내부의 로컬 `const LANES = { top, middle, bottom }` 섀도잉이 만들어 둔 런타임 지뢰 (`LANES.middle.y` = undefined 경로) 도 같이 제거. 모든 로컬 `const LANES` 재정의는 금지 — 본 ADR 로 강제.

- `tasks/README.md` task-003 인덱스 추가:

  ```
  | 003 | LANES 전수 제거 + EffectSystem 지뢰 해소 + LocationService 정리 | ✅ 완료 (2026-04-23) | [prd](task-003/prd.md) · [adr](task-003/adr.md) |
  ```

---

## 유의사항

1. 본 task 는 **폐하 task-004 선행 작업**(`StatUpgradeService.ts`, `DataManager → domain BalanceConstants` 치환 일부, `Events.ts` StatUpgrade 교체) 이 워킹트리에 공존하는 상태에서 수행됨.
2. 커밋 시 `src/config/Constants.ts`, `src/systems/EffectSystem.ts`, `src/presentation/*`, `src/scenes/UIScene.ts`, `src/services/*`, `src/entities/skills/KnightSkills.ts` 는 **task-003 변경분**.
3. `src/entities/Gate.ts`, `src/entities/Hero.ts`, `src/managers/DataManager.ts`, `src/managers/GameStateManager.ts`, `src/scenes/BootScene.ts`, `src/data/*`, `src/domain/services/StatUpgradeService.ts`, `src/types/Events.ts` 는 **task-004 선행 변경분**. 별도 커밋으로 분리하실지 결정 필요.
4. 폐하께서 task-003 만 독립 커밋하시려면 `git add -p` 로 task-003 파일만 선택. 권장 순서:

   ```
   git add src/config/Constants.ts \
           src/systems/EffectSystem.ts \
           src/presentation/PracticeWorld.ts \
           src/presentation/renderers/HeroRenderer.ts \
           src/scenes/UIScene.ts \
           src/entities/skills/KnightSkills.ts \
           src/services/LocationService.ts \
           src/services/interfaces.ts \
           tasks/task-003/ \
           tasks/README.md \
           docs/ADR.md
   ```

   (task-004 파일 — Gate.ts, Hero.ts, GameStateManager.ts, BootScene.ts, data/*, DataManager.ts, Events.ts, StatUpgradeService.ts — 는 별도 커밋으로 분리.)
