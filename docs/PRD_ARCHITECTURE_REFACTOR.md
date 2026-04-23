# 아키텍처 리팩토링 PRD (이관 안내)

이 PRD는 **feature-001**로 이관되었습니다.

- 👉 PRD: [`features/feature-001/prd.md`](../features/feature-001/prd.md)
- 👉 ADR: [`features/feature-001/adr.md`](../features/feature-001/adr.md)
- 👉 산출물: [`features/feature-001/artifacts/`](../features/feature-001/artifacts/)

## 상태

**R1~R8 완료** (2026-04-23). 988 test pass / tsc green / build success. 상세는 feature-001 PRD 참조.

R9(UI/Scene 마이그레이션 + GameStateManager/DataManager 제거 + LANES 상수 제거)는 별 feature(feature-002 예정)로 분리되었습니다.

## 이관 이유

프로젝트 지식베이스를 feature 단위로 구조화합니다. `features/feature-NNN/`에 PRD·ADR·산출물을 함께 보관하여 작업 이력을 추적하기 쉽게 만드는 것이 목적입니다. 규약은 [`features/README.md`](../features/README.md) 참조.
