# Commit Draft — task-006 Phase 6c

```
refactor(task-006/6c): SkillPanel / StatsPanel 에 IWorld 주입 (constructor DI)

- `src/ui/SkillPanel.ts` constructor signature: `(scene, world: IWorld, config?)`.
  12건 `gameState.*` 호출 전량 `world.*` 치환. 스킬 쿨다운은 `world.getSkillCooldown(key)` 읽기 전용.
- `src/ui/StatsPanel.ts` constructor signature: `(scene, world: IWorld, config)`.
  5건 gameState 호출 치환. Hero/Level/Score 는 world 경유. Wave 는 domain SSoT 부재로 `setWave(n)` 외부 setter 유지 (ADR-T6-4).

현재 prod 에서 두 패널의 실사용 0건 (index.ts export 만 유지) — 향후 재사용 대비 인터페이스만 정비.

검증
- tsc 0 errors
- vitest green
- vite build success
```
