# task-006 로컬 ADR

아래 결정들은 전역 ADR-013 (docs/ADR.md) 의 근거 세부사항.

## ADR-T6-1 — IWorld 인터페이스 in `src/presentation/interfaces/`

**Decision:** `IWorld` 를 `src/presentation/interfaces/IWorld.ts` 에 둔다. domain 이 아닌 presentation 에 두는 이유: IWorld 는 UI layer 의 단일 진입점이며, 도메인은 `IWorld` 를 몰라야 한다 (domain → presentation 의존 금지). `BaseGameWorld` 는 presentation 이고, domain 모델은 `IWorld` 를 직접 참조하지 않는다.

**Alternative 거절:** domain/interfaces 에 두면 domain 테스트가 `IWorld` 를 import 하게 될 수 있음. 계층 교차 오염 위험.

## ADR-T6-2 — UIScene init 에서 throw

**Decision:** `UIScene.init(data)` 에서 `data?.world` 가 없으면 즉시 throw. fallback 없음.

**Alternative 거절:**
- "world 없으면 gameState singleton 으로 fallback" — GSM 제거 목표와 상충.
- "world 없으면 조용히 return" — silent failure. 디버깅 난이도 증가.

## ADR-T6-3 — GameWorld 의 모달 콜백 메서드 rename

**Decision:** IWorld 의 public 계약 `selectAugment(a)/selectStatUpgrade(u)/moveHeroUp/Down()` 와 이름 충돌하던 GameWorld 의 private 메서드를 `onAugmentSelected/onStatUpgradeSelected/moveHeroUp/DownWithAnimation` 으로 rename. private 메서드는 모달 닫기 + resume 등 UI 책임을 포함하므로 시그니처가 다르다 — 다른 이름으로 분리가 정확.

**Alternative 거절:**
- 같은 이름을 override 하되 시그니처 확장 — TypeScript 의 strict override 규칙 위반 (Phase 6a 진행 중 tsc error 로 확인됨).
- IWorld 메서드를 optional 로 만들기 — 계약 약화.

## ADR-T6-4 — StatsPanel.wave 는 외부 setter 유지

**Decision:** wave 개념은 아직 domain SSoT 가 없고 legacy spawn 시스템이 eventManager 로 wave 를 emit 함. StatsPanel 은 `setWave(n)` 메서드로 외부에서 강제 설정할 수 있도록 유지.

**Alternative 보류:** wave 를 domain 으로 이관하는 task 는 task-007 이후 별도 과제. 현재는 pragmatic compromise.

## ADR-T6-5 — UIScene 의 `eventManager` 부분 존치

**Decision:** UIScene 은 `game:initial_augment`, `difficulty:breakthrough`, `wave:started`, `hero:skill_key_pressed`, `hero:skill_used`, `ui:modal_opened/closed`, `hero:stat_upgraded` 등 **UI-시스템 간 알림 채널** 에 한해 `eventManager` 유지. 게임 상태 변화 이벤트 (level_up*, game_over, enemy_*) 는 전부 `world.on(listener)` 경유.

**Alternative 거절:** 모든 eventManager 경로 제거 — 현재 BootScene / GameScene / wave 시스템 / key bindings 전체가 eventManager 에 의존. task-006 의 스코프를 넘어섬.
