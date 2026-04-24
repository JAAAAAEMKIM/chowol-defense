# P0-a — UIScene lingering 제거

## 증상

`GameWorld.onGameEvent('game_over')` 가 `this.scene.start('GameOverScene', ...)` 만 호출 → parallel launch 된 UIScene 은 자동 stop 되지 않음 → GameOverScene 위에 이전 HUD 잔상. 동일하게 MenuScene 재진입 시 잔상.

## 적용

### `src/presentation/GameWorld.ts`

```ts
case 'game_over':
  // task-008 P0-a: GameOverScene 전이 전에 UIScene 명시 stop — HUD 잔상 방지.
  if (this.scene.isActive('UIScene')) {
    this.scene.stop('UIScene');
  }
  this.scene.start('GameOverScene', { ... });
  break;
```

### `src/scenes/GameOverScene.ts` (이중 방어)

```ts
create(): void {
  // task-008 P0-a: GameWorld.onGameEvent('game_over') 에서 이미 stop 하지만, 다른 진입 경로
  //   (예: 직접 scene.start) 나 Phaser race 대비 이중 방어.
  if (this.scene.isActive('UIScene')) {
    this.scene.stop('UIScene');
  }
  ...
}
```

### `src/scenes/MenuScene.ts`

```ts
create(): void {
  // task-008 P0-a: 게임 중 "메뉴로" 로 복귀할 때 UIScene 이 parallel scene 으로 남아있을 수 있다.
  //   명시적으로 stop 해 HUD 잔상을 차단.
  if (this.scene.isActive('UIScene')) {
    this.scene.stop('UIScene');
  }
  ...
}
```

### `src/scenes/UIScene.ts` (자체 방어)

`worldListener` 가 `game_over` 이벤트를 받으면 **자기 `world.off(listener)` 만** 호출. `scene.stop(this)` 같은 자기-중지는 race 위험이라 하지 않음 — 외부 (GameWorld/GameOverScene) 가 명시적으로 stop.

## 검증

- `rg "scene\.(stop|isActive)\('UIScene'\)" src/` → 3 hits (GameWorld · GameOverScene · MenuScene).
- tsc 0 errors / vitest 943 passed.
- 수동 QA 체크포인트 (Playwright 자동화는 task-009 후보):
  1. 게임 시작 → 게이트 파괴 → GameOverScene 위에 HUD 잔상 0.
  2. GameOverScene 의 "MENU" → MenuScene 에 HUD 잔상 0.
  3. Menu → Practice → Menu 복귀 시 Practice HUD 잔상 0 (Practice 는 UIScene 미런치지만 동일 경로 방어로 무해).
