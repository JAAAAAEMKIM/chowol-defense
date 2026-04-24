# Phase 6b — UIScene gameState 치환 call-site 매트릭스

대상: `src/scenes/UIScene.ts` (1797 LOC, 45건 `gameState.*` 호출).

매핑 원칙
- 읽기 호출은 `world.*` 또는 `world.getHeroSnapshot()` 등 스냅샷으로 전환.
- 쓰기 호출은 `world.pause/resume/selectAugment/selectStatUpgrade` 로 단일화.
- 스킬 쿨다운 상태는 domain (HeroModel) 이 소유 — UIScene 은 `world.getSkillCooldown(key)` 로 읽기만 한다. `setSkillCooldown` 경로는 전부 삭제.
- `hero:level_up` eventManager 구독은 제거하고 `world.on((ev) => ev.type === 'level_up_choices_offered')` 경로로 전환 (task-005 에서 emit 중).

## 매핑

| line | 기존 | 교체 |
|---|---|---|
| 232 | `gameState.getSelectedHeroType()` | `this.world.getHeroType()` |
| 254 | `gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType(), key)` | `this.world.getLevel() < getSkillUnlockLevel(this.world.getHeroType(), key)` |
| 307-308 | `gameState.getLevel()/getSelectedHeroType()/isPaused()/isGameOver()` | `this.world.getLevel()/getHeroType()/isPaused()/isGameOver()` |
| 315 | 동상 | `this.world.*` |
| 323 | 동상 | `this.world.*` |
| 329 | 동상 | `this.world.*` |
| 341 | `gameState.getLevel()/getSelectedHeroType()` | `this.world.*` |
| 350 | `gameState.getAugments()` | `this.world.getAugmentSnapshot()` |
| 372 | `gameState.setSkillCooldown(key, actualCooldown)` | **제거** (domain 이 Hero.startCooldown 으로 소유; UIScene 은 useSkill 이벤트만 emit 후 domain 업데이트를 polling) |
| 444 | `gameState.isGameOver()` | `this.world.isGameOver()` |
| 480 | `gameState.isGameOver()/isPaused()` | `this.world.isGameOver()/isPaused()` |
| 492-493 | `gameState.setPaused(true); this.scene.pause('GameScene');` | `this.world.pause();` (단일) |
| 533-535 | `gameState.getHero()/getAugments()/getLevel()` | `this.world.getHeroSnapshot()/getAugmentSnapshot()/getLevel()` |
| 646-647 | `gameState.setPaused(false); this.scene.resume('GameScene');` | `this.world.resume();` |
| 657 | `eventManager.on('hero:level_up', ({newLevel, choices}) => ...)` | `this.world.on((ev) => { if (ev.type === 'level_up_choices_offered') this.onLevelUpChoicesOffered(ev); })` |
| 719 | `gameState.getLevel()/getSelectedHeroType()` | `this.world.*` |
| 762-763 | `gameState.getHero()` → hero.hp/hero.maxHp | `this.world.getHeroSnapshot()` |
| 775-776 | `gameState.getXP()/getXPToNextLevel()` | `this.world.getXP()/getXPToNextLevel()` |
| 866-867 | `gameState.setPaused(true); this.scene.pause('GameScene');` | `this.world.pause();` |
| 1123-1124 | `gameState.setPaused(false); this.scene.resume('GameScene');` | `this.world.resume();` |
| 1131-1132 | `gameState.setPaused(true); this.scene.pause('GameScene');` | `this.world.pause();` |
| 1292 | `gameState.getLevel()` | `this.world.getLevel()` |
| 1297-1298 | `gameState.setPaused(false); this.scene.resume('GameScene');` | `this.world.resume();` |
| 1303-1318 | `gameState.getHero()/getGate()/healGate()/updateHeroStat()` 기반 커스텀 applyStatUpgrade | **전부 제거** — `this.world.selectStatUpgrade(upgrade)` 단일 호출로 교체 |
| 1351-1352 | `gameState.setPaused(false); this.scene.resume('GameScene');` | `this.world.resume();` |
| 1409 | `gameState.getAugments()` | `this.world.getAugmentSnapshot()` |
| 1550 | `gameState.addAugment(augment)` | `this.world.selectAugment(augment)` — return slot 없이 voidy API 로 단순화 |
| 1557-1558 | `gameState.setPaused(false); this.scene.resume('GameScene');` | `this.world.resume();` |
| 1634,1640 | `gameState.isPaused()/isGameOver()` | `this.world.*` |
| 1654-1660 | `gameState.getHeroLane() / setHeroLane(newLane)` | `this.world.getHeroSnapshot().lane` 읽기 + `this.world.moveHeroUp()/moveHeroDown()` 쓰기 |
| 1666 | `gameState.getHeroLane()` | `this.world.getHeroSnapshot().lane` |
| 1705 | `gameState.isGameOver()` | `this.world.isGameOver()` |
| 1708 | `gameState.getTime()` | `this.world.getTime()` |
| 1722 | `gameState.getLevel()/getSelectedHeroType()` | `this.world.*` |
| 1734-1741,1759 | `gameState.getSkillCooldown() / setSkillCooldown()` polling | `this.world.getSkillCooldown(key)` 읽기로 전환; setSkillCooldown 호출은 전부 제거 (domain 이 tick 마다 감소) |

## init 경로

```ts
init(data: { world: IWorld }): void {
  this.world = data.world;
}
```

`this.scene.launch('UIScene', { world: this })` — 호출측은 target scene (GameWorld/PracticeWorld) 의 create() 가 책임.

## shutdown 정리

`eventManager.removeAllListeners('hero:level_up')` 등 UI 전용 리스너만 유지. task-005 domain 이벤트는 `world.off(listener)` 로 해제.

## `scene.pause('GameScene')` 8곳 → `world.pause/resume()` (phase-6b-pause-scene-fix.md 참조)
