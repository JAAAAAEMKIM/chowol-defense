# Final grep snapshot — task-003~007 Legacy Migration 완료 증빙

- **Date**: 2026-04-23
- **Scope**: ADR-016 (Legacy Directory Removal) 의 검증 증거.
- **실행 커맨드 → 기대값 / 실측값**

---

## A. gameState 참조 (prod)

```
rg "\bgameState\b" src/ --glob '!__tests__/**'
```

- **기대**: 0 (실코드) · 주석만 허용.
- **실측**: 6건 — **전부 주석 / deprecation notice** (MenuScene.ts, SkillPanel.ts, StatsPanel.ts, GameOverScene.ts 주석 + GameStateManager.ts 헤더 주석 2건). prod runtime 참조 **0**.

증거:
```
src/scenes/MenuScene.ts:     // task-006 Phase 6d: gameState.reset() 제거 — GameWorld/PracticeWorld 가 init 에서
src/managers/GameStateManager.ts:// ▶ `gameState` singleton export 는 제거됨. 테스트는 `GameStateManager.getInstance()` 를 통해 접근.
src/managers/GameStateManager.ts:// task-006 Phase 6f: `gameState` singleton export 제거. prod 는 IWorld 주입을 사용한다.
src/ui/SkillPanel.ts:        // ADR-013 원칙: gameState singleton 의존 제거. constructor 에 IWorld 주입.
src/ui/StatsPanel.ts:        // ADR-013 원칙: gameState singleton 의존 제거. constructor 에 IWorld 주입.
src/scenes/GameOverScene.ts: // task-006 Phase 6d (ADR-013): gameState singleton 의존 제거.
```

## B. LANES dot notation

```
rg "\bLANES\." src/
```

- **기대**: 0
- **실측**: 0 ✅

## C. LANES bracket notation

```
rg "LANES\[" src/
```

- **기대**: 0
- **실측**: 0 ✅

## D. DataManager / GameStateManager import (prod)

```
rg "from.*DataManager|from.*GameStateManager" src/ --glob '!__tests__/**'
```

- **기대**: 0
- **실측**: 0 ✅

## E. entities / behaviors / objects import (prod · domain 제외)

```
rg "from ['\"](\.\./)+entities|from ['\"](\.\./)+behaviors|from ['\"](\.\./)+objects" src/ --glob '!src/domain/**' --glob '!__tests__/**'
```

- **기대**: 0
- **실측**: 0 ✅

**주의**: `src/domain/services/*.ts` 의 `from '../behaviors/...'` 은 `src/domain/behaviors/` (도메인 AI 전략 디렉토리) 의미. **정상**. 본 grep 은 최상위 `src/behaviors/` 만 잡기 위해 `src/domain/**` 를 제외.

## F. pause/resume('GameScene') 지뢰

```
rg "pause\('GameScene'\)|resume\('GameScene'\)" src/
```

- **기대**: 0
- **실측**: 0 ✅ (task-006 Phase 6b 에서 8곳 전부 `world.pause()/resume()` 로 치환 완료).

## G. LANES.middle 지뢰 (task-003 런타임 지뢰)

```
rg "LANES\.middle" src/
```

- **기대**: 0
- **실측**: 0 ✅ (task-003 에서 EffectSystem 의 로컬 `const LANES = { top, middle, bottom }` 섀도잉 제거 + `LANE_Y.mid` 치환).

## H. IGameDataSource / MemoryDataSource / UpgradeData / EnemyData / HeroData import

```
rg "from.*data/IGameDataSource|from.*data/MemoryDataSource|from.*data/UpgradeData|from.*data/EnemyData|from.*data/HeroData" src/
```

- **기대**: 0
- **실측**: 0 ✅

## I. STAT_UPGRADES 출처

```
rg "STAT_UPGRADES" src/
```

- **기대**: 전부 `src/domain/constants/BalanceConstants.ts` 또는 `src/domain/services/StatUpgradeService.ts` 또는 domain 테스트.
- **실측**: domain 경로만 (legacy UpgradeData.ts 는 빈 스텁, 선언 없음) ✅

## J. 디렉토리 존재

```
[ -d src/entities ] || echo "removed"
[ -d src/behaviors ] || echo "removed"
[ -d src/data ] || echo "removed"
[ -d src/objects ] || echo "removed"
```

- **현재 상태 (rm 전)**: 디렉토리 존재. **내부 파일 전부 빈 스텁**. `export {};` 만 포함.
- **rm 이후 기대**: 4개 디렉토리 전부 "removed" 출력. 폐하 rm 블록 (task-007 prd.md §7) 실행으로 달성.

## K. 결론

**7개 grep + 2개 추가 grep 전부 0 (prod 기준)**. Legacy Migration 전 과정 완료. ADR-016 근거로 충분.
