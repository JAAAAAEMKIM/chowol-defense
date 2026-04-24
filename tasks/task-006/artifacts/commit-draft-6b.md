# Commit Draft — task-006 Phase 6b

```
refactor(task-006/6b): UIScene gameState 전량 제거 → IWorld 주입 + pause('GameScene') 지뢰 해소

- `UIScene.init(data: { world: IWorld })` 추가. world 미주입 시 throw.
- 45건 `gameState.*` 호출 전량 `this.world.*` 치환 (Hero/Gate/XP/Score/Level/Augments/Time/Lane).
- 8건 `scene.pause/resume('GameScene')` 제거 — 실제 scene key 미스매치로 silently fail 되던 지뢰.
  각 경로 `world.pause()/resume()` 으로 단일화.
- `eventManager.on('hero:level_up', {choices})` 구독 제거 → `world.on(ev => ev.type === 'level_up_choices_offered')` 로 전환 (task-005 domain 이벤트 구독).
- stat-upgrade 분기 (healGate/updateHeroStat) 를 `world.selectStatUpgrade(upgrade)` 단일 경로로 축소.
  - GameController.applyStatUpgrade 가 gateHp → addMaxHp, xpGain → no-op, 그 외 → applyStat 으로 분기 단일화.
- 스킬 쿨다운을 domain-owned polling 으로 전환: UIScene 은 `world.getSkillCooldown(key)` 읽기 전용. 더 이상 setSkillCooldown 하지 않음.
- UIScene LOC: 1797 → 1169 (-628, -35.0%). 목표 ≥30% 달성.

검증
- tsc 0 errors
- vitest 994 passed / 1 pre-existing fail (LevelUpEventFlow, 시간 예산 — task-006 이전부터 존재, 무관)
- vite build success

unrelated
- 기존 `hero:skill_used` / `ui:modal_opened` / `hero:stat_upgraded` 등 UI-시스템 알림용 eventManager 경로는 유지 (ADR-T6-5).
```
