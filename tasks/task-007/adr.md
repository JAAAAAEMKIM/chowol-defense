# task-007 로컬 ADR

아래 결정들은 전역 ADR-016 (docs/ADR.md — Legacy Directory Removal) 의 근거 세부사항.

## ADR-T7-1 — LevelUpEventFlow 회귀는 테스트 쪽 결함 (프로덕션 변경 없음)

**Decision:** `LevelUpEventFlow.test.ts` 의 `tickUntilLevelUp(gc)` 이 raw `Math.random` 에 의존한 구조적 결함을 해결하기 위해 **테스트만 수정**. 프로덕션 코드는 건드리지 않음.

**Alternative 거절:**
- 프로덕션(`GameController.processKill`)의 `level_up` / `level_up_choices_offered` emit 순서 수정 — 현재 로직은 ADR-015 계약 그대로이며 단독 실행 시 pass. 수정할 결함 없음.
- 테스트를 `processKill` 직접 호출 기반으로 쪼개기 — `GameController.processKill` 이 private. 노출은 계약을 오염.

**근거**: GameLifecycle 1.5 에 동일한 LCG seed-mock 패턴이 이미 존재. 표준 방어 수단으로 확립됨.

## ADR-T7-2 — 폐하 rm 블록은 단일 bash 블록으로 통합 제공

**Decision:** task-003~007 기간 동안 축적된 모든 rm 요청을 본 task 의 §7 rm 블록 하나에 통합. 폐하는 단일 commit 또는 단일 실행으로 레거시 디렉토리 완전 제거 가능.

**Alternative 거절:**
- task 별 분할 블록 — 이미 task-003 / task-004 / task-005 / task-006 에서 개별 rm 블록이 있었지만 **폐하가 실제로 실행한 적은 없음**. 순서 혼란만 가중.
- executor 가 직접 rm — **폐하 절대 규칙("파일 rm 금지. 빈 스텁만")** 위반.

## ADR-T7-3 — `src/types/GameTypes.ts` 는 유지 (전면 이관은 task-008 후보)

**Decision:** 본 task 는 `GameTypes.ts` 를 유지하고, 전면 이관을 별도 task 로 분리.

**Alternative 거절:**
- 전면 이관 — 23 import · 50+ 파일 수정 범위. task-007 의 "최종 정리" 스코프를 초과. 별도 ADR 과 마이그레이션 매트릭스를 요구.
- 주석만 추가 — 근본 중복(`StatUpgrade` narrowing) 이 GSM 테스트 제거로 자연 소멸하므로 주석만 남기는 게 과함.

**Consequence:** task-007 rm 실행 후에는 `GameTypes.ts` 의 `StatUpgrade` legacy 정의가 import 0건이 되어 safe-rename 가능해짐. task-008 에서 전면 이관 수행 권장.
