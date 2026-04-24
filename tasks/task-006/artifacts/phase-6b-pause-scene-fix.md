# Phase 6b — pause/resume('GameScene') 지뢰 해소

## 문제 (task-003 plan v2 §2.1 / notepad)

`src/scenes/UIScene.ts` 의 8곳에서 `this.scene.pause('GameScene')` / `this.scene.resume('GameScene')` 호출 중. 그러나 실제 scene key 는 `GamePhaserScene` / `PracticeScene`. Phaser 의 scene.pause() 는 scene key 미스매치 시 silently no-op. 결과: 레벨업/증강/일시정지/상태창 모달에서 **scene 을 멈추지 않은 상태로 UI 가 멈춘 채** 게임 로직이 백그라운드에서 계속 진행.

지뢰 정확 위치 (치환 전):
- UIScene.ts:493 (showStatsModal)
- UIScene.ts:647 (closeStatsModal)
- UIScene.ts:867 (pauseGame)
- UIScene.ts:1124 (resumeGame)
- UIScene.ts:1132 (showLevelUpModal)
- UIScene.ts:1298 (selectStatUpgrade)
- UIScene.ts:1352 (showAugmentModal milestone path)
- UIScene.ts:1558 (selectAugment)

## 수정

각 호출을 `this.world.pause()` / `this.world.resume()` 단일 경로로 단일화. `BaseGameWorld.pause()` 가 `isPausedState = true` 로 내부 플래그를 세팅하고, `BaseGameWorld.update()` 가 `if (this.isPausedState) return` 로 tick 을 멈춘다. scene key 미스매치 문제는 **아예 scene.pause() 를 호출하지 않는 구조**로 영구 해결.

치환 후 (UIScene 현재 LOC 기준):
```
rg -n "this\.scene\.pause\(|this\.scene\.resume\(" src/scenes/UIScene.ts
# 0 매치
rg -n "this\.world\.pause\(\)|this\.world\.resume\(\)" src/scenes/UIScene.ts
# showStatsModal / closeStatsModal / pauseGame / resumeGame / showLevelUpModal /
# onStatUpgradeSelected / showAugmentModal(invalid level) / onAugmentSelected
```

검증 grep:
```
$ rg "pause\('GameScene'\)|resume\('GameScene'\)" src/
# 0 hits
```

## 방어: 유사 버그 재발 방지

`IWorld.pause/resume` 단일 진입점이므로 scene key 하드코딩이 UI 측에 남아있을 수 없다. 추후 scene key 가 리네임되더라도 UI 는 영향 없음 (domain 내부 isPausedState 플래그 방식).
