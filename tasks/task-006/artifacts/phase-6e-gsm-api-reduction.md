# Phase 6e — GameStateManager public API 축소

## 배경

task-006 Phase 6b/6c/6d 완료 시점에 prod 코드 (`src/**` 중 `__tests__` 제외) 에서 `gameState.*` / `GameStateManager.getInstance()` / `from '.../GameStateManager'` 호출은 **0건**. 즉 GSM 은 test-only 의존성만 남은 상태.

## 제거 대상 public API (prod 사용 0건 확인)

| 메서드 | 대체 |
|---|---|
| `getState()` | world snapshot (`IWorld.getHeroSnapshot/GateSnapshot/SessionSnapshot`) |
| `getHero()` | `world.getHeroSnapshot()` |
| `getGate()` | `world.getGateSnapshot()` |
| `getScore()` | `world.getScore()` |
| `getTime()` | `world.getTime()` |
| `getLevel()` | `world.getLevel()` |
| `getXP()` | `world.getXP()` |
| `getXPToNextLevel()` | `world.getXPToNextLevel()` |
| `getAugments()` | `world.getAugmentSnapshot()` |
| `getDifficulty()` | (미사용) |
| `isPaused()` | `world.isPaused()` |
| `isGameOver()` | `world.isGameOver()` |
| `getHeroLane()` | `world.getHeroSnapshot().lane` |
| `setHeroLane()` | `world.moveHeroUp/Down()` |
| `getWave()` / `setWave()` | (domain SSoT 미존재, legacy) |
| `getSkillCooldown()` / `setSkillCooldown()` | `world.getSkillCooldown()` (read-only) + `HeroModel.startCooldown()` (domain internal) |
| `getSelectedHeroType()` / `setSelectedHeroType()` | `world.getHeroType()` |
| `addXP()` | `GameController.processKill` 경로 내부 |
| `addScore()` | `GameController.processKill` 경로 내부 |
| `recordKill()` | `GameController.processKill` 경로 내부 |
| `damageGate()` | `GameController.tick` 경로 (gate_damaged / game_over 이벤트) |
| `healGate()` | `GameController.applyStatUpgrade({stat:'gateHp'})` 또는 도메인 regen 경로 |
| `updateHeroStat()` | `GameController.applyStatUpgrade(upgrade)` / `HeroModel.applyStat()` |
| `addAugment()` | `world.selectAugment()` → `GameController.addAugment()` |
| `replaceAugment()` / `removeAugment()` / `clearAllAugments()` | `GameController` augment service (AugmentService) |
| `updateDifficulty()` | legacy (현재 domain 에 연결 안 됨) |
| `setPaused()` / `setGameOver()` | `world.pause/resume()` / domain `game_over` 이벤트 |
| `reset()` | `new GameController(...)` (scene.init 시점) |
| `getSessionStats()` | `world.getSessionSnapshot()` |

## test-only 유지 경로

`GameStateManager.test.ts` 및 `GameStateManager.augment.test.ts` (총 2개, 689 LOC) 가 이 GSM 의 과거 동작을 단위로 테스트 중. task-007 에서 이 두 파일을 삭제하면서 GSM 도 완전 rm 예정.

본 task-006 6f 에서는 **prod 노출 표면만 최소로 축소**한다:
- `gameState` singleton export 제거.
- `damageGate()` 의 `eventManager.emit('gate:damaged'/'game:over')` 경로 제거 — domain `GameController` 의 이벤트가 SSoT (ADR-015).
- `__testOnlyRegisterHeroMock` + 테스트가 필요로 하는 인스턴스 메서드만 "test-only" 주석으로 마킹하고 유지.

## Grep 검증 (task-006 종료 시점)

```
$ rg '\bgameState\b' src/ --glob '!__tests__/**'
# 0 hits (prod 경로)
$ rg "from.*GameStateManager" src/ --glob '!__tests__/**'
# 0 hits (prod 경로)
$ rg "scene\.pause\('GameScene'\)|scene\.resume\('GameScene'\)" src/
# 0 hits
```

테스트 파일 내부 import 는 task-007 에서 테스트 제거와 함께 사라진다.
