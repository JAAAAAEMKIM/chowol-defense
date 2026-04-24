# Commit Draft — task-006 Phase 6d

```
refactor(task-006/6d): Scene 주입 경로 정비 — HeroSelect → target → UIScene.launch(world)

- `HeroSelectScene.selectHero()` 에서 `this.scene.launch('UIScene')` 제거. target scene 만 start.
- `GameWorld.create()` 에 `this.scene.launch('UIScene', { world: this })` 추가.
- `PracticeWorld.create()` 는 자체 HUD 사용 (UIScene 미런치) — notepad 2026-02-23 이슈 확정 답 (연습 모드 전용 HUD 가 UIScene 오버레이를 대체).
- `MenuScene.create()` 에서 `gameState.reset()` 1건 제거 — GameController 가 scene.init 에서 new GameController(...) 로 자연 리셋.
- `GameOverScene.init(data: { sessionStats: SessionSnapshot, augments: Augment[] })` 로 payload 주입. `gameState.getSessionStats()/getAugments()` 2건 제거.
- `GameWorld.onGameEvent('game_over')` 가 payload 전달: `this.scene.start('GameOverScene', { sessionStats: this.getSessionSnapshot(), augments: this.getAugmentSnapshot().slice() })`.
- `UIScene` constructor 가 `super({ key: 'UIScene', active: false, visible: false })` 로 auto-start 방지.
- `GameConfig.ts` scene 배열 코멘트 갱신 — UIScene 이 active:false 로 선언되었음을 문서화.

검증
- tsc 0 errors
- vitest green
- vite build success
- grep: `rg "scene\.launch\('UIScene'" src/` → HeroSelectScene 0건 · GameWorld 1건 · PracticeWorld 0건
```
