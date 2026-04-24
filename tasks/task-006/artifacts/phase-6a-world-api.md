# Phase 6a — World API 설계 (완료)

본 문서는 직전 executor 가 `src/presentation/interfaces/IWorld.ts` 로 신설한 IWorld 인터페이스의 전체 계약을 기록한다. 이번 deep-executor 세션에서는 다음 두 가지 후속 수정이 반영되었다:

1. `GameWorld.selectStatUpgrade(upgrade, level, isMilestone)` override 가 `BaseGameWorld.selectStatUpgrade(upgrade)` 의 IWorld 계약과 충돌 → `GameWorld.onStatUpgradeSelected(upgrade, level, isMilestone)` 로 이름 분리. 내부에서 `super.selectStatUpgrade(upgrade)` 호출로 도메인 경로 위임.
2. `GameWorld.selectAugment(augment)` (private) 와 `moveHeroUp/Down()` (private) 이 IWorld public 과 충돌 → 각각 `onAugmentSelected(augment)`, `moveHeroUpWithAnimation()`, `moveHeroDownWithAnimation()` 로 rename. IWorld 의 public 버전은 `BaseGameWorld` 에 단일 구현.

## IWorld 카탈로그

### 읽기 — 스칼라
| 메서드 | 반환 | 의미 |
|---|---|---|
| `isReady()` | `boolean` | `gameController` 생성 완료 여부 (UI 주입 race guard) |
| `isPaused()` | `boolean` | pause 상태 |
| `isGameOver()` | `boolean` | game over 상태 |
| `getLevel()` | `number` | 현재 레벨 |
| `getXP()` | `number` | 현재 XP |
| `getXPToNextLevel()` | `number` | 다음 레벨까지 필요 XP |
| `getScore()` | `number` | 누적 점수 |
| `getTime()` | `number` | `elapsedMs` |
| `laneY(lane)` | `number` | LaneManager 경유 lane y 좌표 |
| `getHeroType()` | `HeroType` | 'knight' \| 'archer' |

### 읽기 — 스냅샷
| 메서드 | 반환 |
|---|---|
| `getHeroSnapshot()` | `HeroSnapshot` (hp/maxHp/atk/atkSpeed/critChance/critDamage/def/range/lane/cooldowns) |
| `getGateSnapshot()` | `GateSnapshot` (hp/maxHp/isDestroyed) |
| `getSessionSnapshot()` | `SessionSnapshot` (finalScore/timeSurvivedMs/finalLevel/killsByType/augmentsChosen/causeOfDeath) |
| `getAugmentSnapshot()` | `readonly Augment[]` |

### 읽기 — 파생
| 메서드 | 반환 | 의미 |
|---|---|---|
| `getSkillCooldown(key)` | `number` | Hero.getCooldown(key) 잔여 ms |
| `getCooldownMultiplier()` | `number` | augment 기반 cooldown 승수 (0~1) |

### 쓰기 — 게임 흐름
| 메서드 | 의미 |
|---|---|
| `pause()` | isPausedState = true (idempotent) |
| `resume()` | isPausedState = false (idempotent) |

### 쓰기 — 영웅
| 메서드 | 의미 |
|---|---|
| `moveHeroUp()` | pause/gameOver guard + LaneManager 위로 이동 + 애니 |
| `moveHeroDown()` | 동 반대 방향 |
| `useSkill(key)` | tryUseSkill 래퍼 (pause/gameOver guard 포함) |
| `selectStatUpgrade(upgrade)` | GameController.applyStatUpgrade — gateHp/xpGain 분기 단일화 |
| `selectAugment(augment)` | GameController.addAugment 위임 |
| `removeAugment(id)` | GameController.removeAugment 위임 |

### 이벤트 버스 (domain → UI)
| 메서드 | 의미 |
|---|---|
| `on(listener)` | tick 이벤트 fanout 구독 (Set<Listener>) |
| `off(listener)` | 구독 해제 |

`BaseGameWorld.update()` 의 event loop 가 `worldListeners` 전부를 순회하며 listener(event) 호출. UIScene/Panel 은 이 경로로 `level_up_choices_offered` / `enemy_killed` / `game_over` 등을 받는다.

## 구현 요약

- `BaseGameWorld` 가 `implements IWorld` 선언. 모든 읽기/쓰기 메서드 단일 구현.
- `GameWorld` / `PracticeWorld` 는 BaseGameWorld 를 상속하며 IWorld 계약을 직접 override 하지 않는다.
- UI 주입 race: `isReady()` 가 `gameController` 존재 여부를 즉시 반환. UIScene 은 init 시점에 world 를 받고, 첫 프레임의 update 에서 `isReady()` 가 true 가 될 때만 HUD 를 그린다.

## 공통 치환 매트릭스 (task-006 Phase 6b ~ 6e 참조)

| GSM 호출 | World/Snapshot 경유 |
|---|---|
| `gameState.getLevel()` | `world.getLevel()` |
| `gameState.getXP()` | `world.getXP()` |
| `gameState.getXPToNextLevel()` | `world.getXPToNextLevel()` |
| `gameState.getScore()` | `world.getScore()` |
| `gameState.getTime()` | `world.getTime()` |
| `gameState.isPaused()` | `world.isPaused()` |
| `gameState.isGameOver()` | `world.isGameOver()` |
| `gameState.getSelectedHeroType()` | `world.getHeroType()` |
| `gameState.getHero()` | `world.getHeroSnapshot()` |
| `gameState.getGate()` | `world.getGateSnapshot()` |
| `gameState.getAugments()` | `world.getAugmentSnapshot()` |
| `gameState.getHeroLane()` | `world.getHeroSnapshot().lane` |
| `gameState.setHeroLane()` | `world.moveHeroUp/Down()` (방향 계산은 호출측) |
| `gameState.setPaused(true)` | `world.pause()` |
| `gameState.setPaused(false)` | `world.resume()` |
| `gameState.getSkillCooldown(key)` | `world.getSkillCooldown(key)` |
| `gameState.setSkillCooldown(...)` | (제거 — domain 이 Hero 쿨다운을 소유) |
| `gameState.addAugment(augment)` | `world.selectAugment(augment)` |
| `gameState.healGate(n)` | `world.selectStatUpgrade({ stat: 'gateHp', value: n, isPercent: false, ... })` 또는 domain 이벤트 |
| `gameState.updateHeroStat(k, v)` | `world.selectStatUpgrade(upgrade)` — stat-upgrade 경로로 단일화 |
| `gameState.getSessionStats()` | `world.getSessionSnapshot()` |
| `gameState.reset()` | Scene 재진입 시 `new GameController(...)` 로 자연 리셋 (GameWorld.init) |
| `eventManager.on('hero:level_up', …)` | `world.on(ev => if ev.type === 'level_up_choices_offered') …)` |
