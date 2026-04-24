# P1 — legacy eventManager 완전 단일화

## Before (task-007 hotfix 이후 상태)

UIScene + 기타 scene 에 잔존하던 dead emit/subscribe:

| # | 위치 | 종류 | 판정 |
|---|------|------|------|
| 1 | UIScene `triggerSkillUse` | emit `hero:skill_used` | 구독자 0건 → dead |
| 2 | UIScene `onStatUpgradeSelected` | emit `hero:stat_upgraded` | 구독자 0건 → dead |
| 3 | UIScene `showPauseModal` | emit `ui:modal_opened(pause)` | 분석 훅 유지 |
| 4 | UIScene `resumeGame` | emit `ui:modal_closed(pause)` | 분석 훅 유지 |
| 5 | UIScene `showLevelUpModal` | emit `ui:modal_opened(levelup)` | 분석 훅 유지 |
| 6 | UIScene `closeLevelUpModal` | emit `ui:modal_closed(levelup)` | 분석 훅 유지 |
| 7 | UIScene `showAugmentModal` | emit `ui:modal_opened(augment)` | 분석 훅 유지 |
| 8 | UIScene `closeAugmentModal` | emit `ui:modal_closed(augment)` | 분석 훅 유지 |
| 9 | UIScene `setupEventListeners` | on `game:initial_augment` | 발행자 1건 (GameWorld) — 제거 후 domain event 로 이관 |
| 10 | HeroSelectScene `selectHero` | emit `hero:selected` | 구독자 0건 → dead |
| 11 | MenuScene `startGame` | emit `game:started` | 구독자 0건 → dead |
| 12 | MenuScene `showHowToPlay` | emit `ui:modal_opened(howtoplay)` | 분석 훅 유지 |
| 13 | MenuScene `hideHowToPlay` | emit `ui:modal_closed(howtoplay)` | 분석 훅 유지 |
| 14 | GameOverScene `create` | emit `ui:modal_opened(gameover)` | 분석 훅 유지 |
| 15 | GameOverScene RETRY/MENU 버튼 | emit `ui:modal_closed(gameover)` | 분석 훅 유지 |
| 16 | GameWorld `create` | emit `game:initial_augment` | 9 와 쌍으로 제거 |

## After

- **제거**: 1, 2, 9, 10, 11, 16 (총 6지점 + UIScene subscribe 1). 나머지는 `ui:modal_*` 분석 훅으로 유지.
- **신규 domain event**: `initial_augment_required` (GameController 가 첫 tick 에 emit, UIScene worldListener 가 구독).
- `src/types/Events.ts` 축소:
  - GameEvents 에 `ui:modal_opened / ui:modal_closed / augment:selected (soft)` 만 잔존.
  - 전체 domain 이벤트 계약 (hero/enemy/gate/score/wave/difficulty/xp/game) 제거.

## After 검증 grep

```
$ rg "eventManager\.(emit|on)\s*\(\s*['\"](hero:skill_used|hero:stat_upgraded|hero:selected|hero:damaged|hero:healed|hero:skill_key_pressed|hero:level_up|hero:lane_changed|game:started|game:paused|game:resumed|game:over|game:initial_augment|wave:started|difficulty:breakthrough|enemy:spawned|enemy:damaged|enemy:killed|enemy:reached_gate|gate:damaged|gate:destroyed|xp:gained|score:updated|score:breakdown|augment:offered|augment:replaced|augment:removed|augment:cleared|difficulty:increased)['\"]" src/
→ 0 hits
```

살아있는 eventManager 경로:

```
$ rg "eventManager\.(emit|on)" src/
src/scenes/UIScene.ts — ui:modal_opened ×4 / ui:modal_closed ×4 (pause, levelup, augment)
src/scenes/MenuScene.ts — ui:modal_opened ×1 / ui:modal_closed ×1 (howtoplay)
src/scenes/GameOverScene.ts — ui:modal_opened ×1 / ui:modal_closed ×2 (gameover)
```

구독자는 0이지만 분석 훅 용도로 emit 경로만 유지 — 차후 외부 analytics 연결 대비.

## Consequence

- **eventManager 의 domain 의존 0** 달성.
- UIScene `cleanupEventListeners` 가 `removeAllListeners` 없이 `worldListener off` 만 담당 — 코드 악취 제거.
- `game:initial_augment` race (500ms delayedCall) 완전 제거 — domain 이 첫 tick 에 결정론적으로 emit.
