# task-008 로컬 ADR — Post-Migration Cleanup (2026-04-24)

본 문서는 task-008 내부에서 확정된 세부 결정을 단일 위치에 모은 것이다. 프로젝트 전반 영향이 있는 결정은 `docs/ADR.md` ADR-017 (신설) 및 ADR-012/015/016 갱신으로 반영되어 있다.

## ADR-T8-1: UIScene lingering 제거 — 세 진입점 모두에서 scene.stop('UIScene')

**Context:** `scene.launch('UIScene')` 는 parallel scene 이라 target scene 의 `start()` 만으로는 자동 stop 되지 않는다. 결과적으로 GameOverScene/MenuScene 전이 시 이전 HUD 가 잔존.

**Decision:**
- `GameWorld.onGameEvent('game_over')` — scene.start 직전에 `if (this.scene.isActive('UIScene')) this.scene.stop('UIScene')`.
- `GameOverScene.create()` 서두 — 이중 방어.
- `MenuScene.create()` 서두 — 메뉴 복귀 경로 방어.
- UIScene 은 domain `game_over` 구독 시 자체 `worldListener` 만 off (race 위험으로 자기 stop 호출 금지).

**거절한 대안:** UIScene 자체가 `scene.stop(this.scene.key)` 를 호출하는 경로 — Phaser 생명주기에서 race 가능 (listener off 와 동일 tick 에 stop).

## ADR-T8-2: Wave/Breakthrough/InitialAugment 도메인 이벤트 — 단일 발행자 + 플래그 기반 재발행 차단

**Context:** 이벤트 중복 발행은 UI 에 다중 모달/연출을 유발한다.

**Decision:**
- `GameController` 에 `lastConceptualWave`, `breakthroughAnnounced`, `initialAugmentEmitted` flag 3종 추가.
- 각각 tick() 내부 early-check 로 감싸 최초 전이/도달 시점에만 emit.
- elapsedMs=0 시점의 wave 를 1 로 가정 (gameClock 도 1-indexed).

## ADR-T8-3: SessionSnapshot.wave 필드 + IWorld.getCurrentWave() — 중복 노출의 의미

**Context:** UIScene 의 Wave HUD 는 이벤트 구독만으로도 갱신되지만, stats 모달·gameover 통계 등 snapshot 읽기 경로도 필요.

**Decision:** 두 경로 모두 유지. `wave_changed` 이벤트는 **HUD 업데이트 트리거** 용, `SessionSnapshot.wave` 와 `IWorld.getCurrentWave()` 는 **값 조회** 용. 두 경로 모두 `clock.getConceptualWave(elapsedMs)` 단일 SSoT 경유.

## ADR-T8-4: GameTypes 이관 — canonical = domain/interfaces/types

**Context:** `StatUpgrade.stat: keyof HeroStats | 'gateHp' | 'xpGain'` 의 legacy narrow 유니온은 domain `StatUpgrade.stat: string` 과 호환되지 않았다. 신규 stat (`range` 등) 추가 시 컴파일 실패.

**Decision:**
- domain `types.ts` 를 canonical 로 확정.
- `HeroStats / GateStats / SessionStats / EnemyStats / SkillConfig / SkillType` 전부 domain 이관.
- `SkillConfig.skillType: SkillType | string` 으로 확장 — strategy-dispatched 코드가 유니온을 모두 매칭하지 않아도 됨.
- consumer 4 파일 (SkillData, SkillRegistry, KnightWSkill, ArcherWSkill) + test 1 파일 import 경로 치환.
- `src/types/GameTypes.ts` 는 빈 스텁 (실제 rm 은 폐하 단계).

## ADR-T8-5: MILESTONE_LEVELS — domain canonical + config re-export

**Context:** domain 과 `src/config/Constants.ts` 에 이중 정의되어 있었음.

**Decision:** domain 이 canonical. config 는 re-export 로만 유지 — UIScene import 경로가 기존 `from '../config/Constants'` 를 깨지 않게. 소비자 2곳 (UIScene 의 line 103 / 796) 모두 정상 동작.

## ADR-T8-6: Vite manualChunks — phaser 단독 분리

**Context:** 초기 번들 1,424 kB 의 대부분이 Phaser. tree-shake 되지 않음.

**Decision:** `{ 'vendor-phaser': ['phaser'] }` 만 적용. skill/EffectSystem dynamic import 는 추가 복잡성 대비 효과 미지수라 후속 task 로.

**결과:** 초기 app chunk 217 kB (gzip 58 kB) + phaser 1,208 kB (gzip 332 kB). 재방문 시 phaser 캐시 적중.

## ADR-T8-7: Fisher-Yates shuffle — rng 주입 가능 구조

**Context:** `sort(() => Math.random() - 0.5)` 는 V8 TimSort 의 비대칭 결과 해석으로 편향이 생기는 잘 알려진 안티패턴.

**Decision:** Fisher-Yates 교체. `rng: () => number = Math.random` 파라미터화로 결정론 테스트 시 LCG seed mock 주입 가능. 기존 `Math.random` spy 경로는 그대로 작동.

## ADR-T8-8: eslint no-shadow — 미설치 도구 도입 보류

**Context:** @typescript-eslint/no-shadow 도입 PRD 였으나 프로젝트에 eslint 자체가 설치되어 있지 않음.

**Decision:** 도구 도입은 별도 task 로 분리. task-008 스코프 내에서는 `CLAUDE.md` 불변식 섹션을 "로컬 상수 섀도잉 금지 (특히 LANE/ENEMY_TYPES 상수)" 로 강화.

## ADR-T8-9: causeOfDeath 확장 — discriminated union 대신 단순 유니온

**Context:** 엔딩 종류 확장 대비.

**Decision:** `CauseOfDeath = 'gate_destroyed' | 'timeout' | 'victory' | 'unknown'` 단순 유니온. discriminated union (payload 차이) 은 현 단계에서 payload 가 동일하므로 과설계.
