# task-008 commit-draft

폐하께서 커밋하실 때 사용할 메시지 초안. (task-008 지시: 커밋 금지 — 본 문서는 초안만 제공)

## 제목

```
refactor(task-008): Post-Migration Cleanup — eventManager 단일화 / Wave·Breakthrough domain event / dead code 전수 / bundle split
```

## 본문

```
task-003~007 Legacy Migration Phase 2 의 후속 종결 정리.

## P0 — Scene Lifecycle
- UIScene lingering 방어: GameWorld.onGameEvent('game_over') / GameOverScene.create() / MenuScene.create()
  세 경로 모두 `scene.isActive('UIScene') && scene.stop('UIScene')`.

## P1 — eventManager 완전 단일화
- dead emit 6종 제거: hero:skill_used / hero:stat_upgraded / hero:selected / game:started / game:initial_augment (GameWorld 측) / hero:skill_key_pressed 잔재 (SkillPanel 스텁).
- dead subscribe 제거: UIScene game:initial_augment (domain 이벤트로 대체).
- 생존: ui:modal_opened / ui:modal_closed (UIScene/MenuScene/GameOverScene) — 분석 훅.

## P2 — Wave / Breakthrough Domain SSoT (ADR-017)
- GameController 에 이벤트 3종 신설:
    wave_changed: { wave; previousWave }
    breakthrough_reached: { thresholdMs; elapsedMs }
    initial_augment_required: { level }
- IWorld.getCurrentWave() 추가.
- SessionSnapshot.wave 필드 추가.
- UIScene: waveText HUD 복원 + showBreakthroughAnnouncement 풀스크린 연출.
- Tests: WaveChangedEvent(3) + Breakthrough(2) 신규.

## P3 — Dead code 전수 정리 (빈 스텁화, 실 rm 은 폐하 블록)
- src/ui/ 3 파일.
- src/types/GameTypes.ts → src/domain/interfaces/types.ts 이관 (HeroStats/GateStats/EnemyStats/SessionStats/SkillType/SkillConfig + CauseOfDeath + ENEMY_TYPES).
- src/types/Events.ts 축소 — UI 커맨드만 유지.
- src/services/CollisionService.ts + src/services/interfaces.ts.
- src/config/Constants.ts 10종 dead export 제거. MILESTONE_LEVELS 는 domain re-export.

## P4 — Performance / Stability
- UIScene 9-slice canvas: Date.now() key 제거 → 결정론 key + textures.exists 가드 (VRAM leak 차단).
- pauseDragHandler 변수화 → off('drag', handler) 로 특정만 해제.
- BaseGameWorld.heroSprite getter null-guard + JSDoc.
- GameController.killCount: Partial<Record<EnemyType, number>> + ENEMY_TYPES 상수 순회로 SessionSnapshot 자동화.

## P5 — Long-term
- Vite manualChunks: { 'vendor-phaser': ['phaser'] } → 초기 app chunk 1,424 kB → 217 kB (gzip 390 → 58).
- StatUpgradeService Fisher-Yates shuffle (rng 주입 가능).
- SessionSnapshot.causeOfDeath: 'gate_destroyed' | 'timeout' | 'victory' | 'unknown' 확장.
- task-007 PRD 실측 수치 정정: 998/2 → 938/1 (ADR-016 반영).

## .gitignore
- .playwright-mcp/ 추가.

## ADR
- ADR-017 (신설) Wave + Breakthrough Domain Events.
- ADR-012 갱신 (src/types/GameTypes.ts / src/ui/ / src/services/ 상태 업데이트).
- ADR-015 갱신 (eventManager 최종 scope: ui:modal_* 만).
- ADR-016 갱신 (task-008 추가 정리 섹션).

## 검증
- tsc --noEmit: 0 errors
- vitest run: 943 passed / 1 skipped / 60 test files
- vite build: index 217 kB (gzip 58) + vendor-phaser 1,208 kB (gzip 332)
- grep 10+ 전항목 0 — tasks/task-008/artifacts/final-grep-snapshot.md 참조

폐하 rm 블록은 최종 보고서의 "rm 요청 블록" 참조.
```

## 주의

- 본 초안은 폐하가 직접 커밋 명령을 내리실 때까지 커밋하지 않음 (task-008 PRD 지시).
- `.playwright-mcp/` 는 `.gitignore` 에 추가되었으나 이미 추적중인 파일은 폐하 rm 블록에서 `git rm -r --cached` 필요.
