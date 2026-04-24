# Commit Draft — task-006 Phase 6e

```
refactor(task-006/6e): GameStateManager prod API 축소 — `gameState` singleton export 제거

- `export const gameState = GameStateManager.getInstance()` 제거. prod 경로에서 singleton 미노출.
- `damageGate()` 내부 `eventManager.emit('gate:damaged'/'game:over'/'gate:destroyed')` 제거 —
  domain `GameController` 의 `gate_damaged` / `game_over` 이벤트가 SSoT (ADR-015).
- `addXP() / addScore()` 의 `eventManager.emit('xp:gained'/'score:updated')` 제거 (prod 구독자 0).
- `setPaused()/setGameOver()` 의 `eventManager.emit('game:paused'/'game:resumed'/'difficulty:breakthrough')` 제거.
- class-level JSDoc 에 `@deprecated` + "task-007 에서 테스트 파일과 함께 rm 예정" 마킹.
- 테스트 파일 2개는 그대로 (task-007 담당).

grep 검증
- `rg "\bgameState\b" src/ --glob '!__tests__/**'` → 주석만 (5건), 실코드 참조 0
- `rg "from.*GameStateManager" src/ --glob '!__tests__/**'` → 0 hits

검증
- tsc 0 errors
- vitest 994 passed (테스트 호환 유지 — 내부 API 는 유지)
- vite build success
```
