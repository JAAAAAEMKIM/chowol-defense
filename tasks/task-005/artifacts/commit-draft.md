# task-005 커밋 메시지 초안

실제 커밋 실행은 폐하 명령 대기. 아래 초안을 그대로 사용하거나 폐하의 선호 형식으로 조정할 것.

---

## 제안 커밋 메시지 (단일 커밋 버전)

```
feat(task-005): entities/objects/GraphicService 빈 스텁화 + level_up_choices_offered 이벤트 신설

- src/entities/** (15) / src/objects/** (2) / src/services/GraphicService.ts 빈 스텁화
- GameStateManager: register* public API 제거 + __testOnlyRegisterHeroMock 격리
- services/interfaces.ts: entities 전용 인터페이스 6종 제거 + ICollisionTarget 좁히기
- domain XPLevelService.generateStatUpgradeChoices(count=3) 추가
- domain GameEvent union: level_up_choices_offered { newLevel, isMilestone, choices } 추가
- GameController.processKill(): level_up 직후 동일 tick 에 level_up_choices_offered emit
- HeroCombatSystem/ProjectileSystem reflect 경로: gate.takeDamage 에 damageReduction 인수 전달

테스트: 995 pass / 1 skipped / 0 fail
신규 테스트: XPLevelService.choices (5) + LevelUpEventFlow (2)
tsc: 0 errors
vite build: success

ADR-015 (Domain Event as SSoT for UI State) 신설.
후속: task-006 6b 에서 UIScene 이 level_up_choices_offered 구독으로 전환.
```

## 제안 커밋 메시지 (분할 버전 — 선택 사항)

폐하가 세분화를 원하면 아래 3~4 커밋으로 쪼갤 수 있다:

1. `feat(domain): level_up_choices_offered 이벤트 + XPLevelService.generateStatUpgradeChoices`
   - XPLevelService.ts / GameController.ts 수정
   - 신규 테스트 파일 2개 추가

2. `fix(domain): reflect 경로에도 gate damage reduction 일관 적용`
   - HeroCombatSystem / ProjectileSystem 의 reflect 경로 수정

3. `refactor(legacy): entities/objects/GraphicService 빈 스텁화`
   - 18 파일 빈 스텁 + interfaces.ts 정리

4. `refactor(manager): GameStateManager register* public API 제거`
   - GameStateManager.ts + 테스트 치환

---

## 커밋 전 체크리스트 (폐하 수행)

- [ ] `npx tsc --noEmit` = 0 errors
- [ ] `npx vitest run` = 995/1 skipped/0 fail
- [ ] `npx vite build` = success
- [ ] `rg "from.*entities|from.*behaviors|from.*objects" src/` 에서 src/domain/** 및 자체 경로 제외 시 0건
- [ ] `rg "registerHero|registerGate" src/` 에서 SkillRegistry·주석 외 0건
- [ ] `rg "gameState\." src/entities/ src/objects/ src/behaviors/` = 0
- [ ] `rg "level_up_choices_offered" src/domain/` ≥ 2

(**task-005 executor 최종 검증 시점 기준으로 모두 통과**)

---

## 후속 rm 커밋 (폐하 수행)

폐하가 `.omc/plans/task-003-rm-commands.md` Phase 4 에 해당하는 rm 블록을 수행한 뒤 별도 커밋:

```
chore: task-005 legacy files removal

git rm src/entities/Entity.ts src/entities/Attack.ts src/entities/Hero.ts src/entities/Gate.ts \
  src/entities/enemies/Enemy.ts src/entities/enemies/BasicEnemy.ts src/entities/enemies/RushEnemy.ts \
  src/entities/enemies/TankEnemy.ts src/entities/enemies/SplitEnemy.ts \
  src/entities/heroes/KnightHero.ts src/entities/heroes/ArcherHero.ts src/entities/heroes/index.ts \
  src/entities/skills/Skill.ts src/entities/skills/KnightSkills.ts src/entities/skills/ArcherSkills.ts \
  src/objects/Effect.ts src/objects/Projectile.ts \
  src/services/GraphicService.ts \
  src/managers/DataManager.ts

디렉토리 rmdir 은 task-007 에서 src/data/ 등 타 디렉토리와 함께 일괄.
```

주의: `src/managers/GameStateManager.ts` 는 **rm 금지** (task-006 에서 점진 해체 후 task-007 에서 최종 빈 스텁/삭제 결정).
