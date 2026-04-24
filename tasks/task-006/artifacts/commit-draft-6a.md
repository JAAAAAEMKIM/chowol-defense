# Commit Draft — task-006 Phase 6a

```
refactor(task-006/6a): IWorld 인터페이스 신설 + BaseGameWorld implements IWorld

- src/presentation/interfaces/IWorld.ts (직전 executor 신설)
- BaseGameWorld 가 IWorld 구현. getHeroSnapshot/GateSnapshot/SessionSnapshot,
  isPaused/isGameOver, pause/resume, moveHeroUp/Down, selectAugment/selectStatUpgrade,
  getSkillCooldown, getCooldownMultiplier, on/off 이벤트 버스 전부 구현.
- GameController.applyStatUpgrade(upgrade) 추가 — gateHp/xpGain 분기 포함.
- GameController.removeAugment(id) 추가.
- GameWorld 의 override private 메서드 3개 rename (IWorld 공개 계약 충돌 회피):
  * selectStatUpgrade(u, l, m) → onStatUpgradeSelected(u, l, m) (모달 콜백)
  * selectAugment(a) → onAugmentSelected(a)
  * moveHeroUp/Down() → moveHeroUpWithAnimation/DownWithAnimation()
- HeroSnapshot/GateSnapshot/SessionSnapshot 타입을 src/domain/interfaces/types.ts 에 추가.

tsc: 0 errors
vitest: 전체 green 유지 (no 신규 테스트 아직)
```
