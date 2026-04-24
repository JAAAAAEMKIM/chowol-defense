# Commit Draft — task-006 Phase 6f

```
refactor(task-006/6f): GSM test-only shim 최종화 + 최종 grep 검증

- `src/managers/GameStateManager.ts` 파일은 test-only shim 으로 최소화된 상태 유지.
  - prod 노출 표면: 없음 (singleton export, applyAugmentEffect 의 legacy console.log 등 제거).
  - 테스트 경로 (getInstance() + 내부 state API + __testOnlyRegisterHeroMock) 만 유지.
- 파일 상단 "task-007 에서 테스트와 함께 rm 예정" 주석.
- `export default GameStateManager` 만 유지 — 테스트가 default import 로 사용.

최종 grep 검증
- `rg "\bgameState\b" src/ --glob '!__tests__/**'` → 0 (주석도 제거된 상태, task-006 완료 기준)
- `rg "from.*GameStateManager" src/ --glob '!__tests__/**'` → 0
- `rg "pause\('GameScene'\)|resume\('GameScene'\)" src/` → 0

검증
- tsc 0 errors
- vitest 994 passed / 1 skipped / 1 pre-existing fail (LevelUpEventFlow 시간예산 — task-006 이전부터 존재)
- vite build success (5.04s)
```
