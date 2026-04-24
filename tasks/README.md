# Tasks 지식베이스

작업 단위(task)별 PRD와 ADR을 관리하는 지식베이스입니다. 기능/리팩토링/마이그레이션/버그 수정 등 "하나의 의도된 작업 묶음"을 1 task로 번호 순서대로 기록합니다.

## 디렉토리 규약

```
tasks/
  task-NNN/
    prd.md        # 작업 배경·목표·스코프·성공 기준·결과
    adr.md        # 이 task에서 확정된 아키텍처 결정들
    artifacts/    # 계획·감사·리뷰 등 과정 산출물 (선택)
```

- `NNN`은 3자리 연속 번호(`001`부터).
- task 완료 시 `prd.md` 상단 상태를 `✅ 완료`로 변경.
- 한 task가 너무 커지면 분할 (예: R9는 task-002로).

## 현재 task 인덱스

| # | 제목 | 상태 | 링크 |
|---|------|------|------|
| 001 | 아키텍처 리팩토링 R1~R8 | ✅ 완료 (2026-04-23) | [prd](task-001/prd.md) · [adr](task-001/adr.md) |
| 002 | Legacy Migration Phase 1 (LANES.y 치환 / UIScene 등록 / MED-2) | ✅ 완료 (2026-04-23) | [prd](task-002/prd.md) |
| 003 | LANES 전수 제거 + EffectSystem 지뢰 수정 + LocationService 정리 | ✅ 완료 (2026-04-23) | [prd](task-003/prd.md) · [adr](task-003/adr.md) |
| 004 | DataManager 해체 (α) + STAT_UPGRADES domain 단일화 (GDD 준수 복원) | ✅ 완료 (2026-04-23) | [prd](task-004/prd.md) · [adr](task-004/adr.md) |
| 005 | entities/objects/GraphicService 빈 스텁화 + register* API 제거 + `level_up_choices_offered` 이벤트 신설 | ✅ 완료 (2026-04-23) | [prd](task-005/prd.md) · [adr](task-005/adr.md) |
| 006 | GameStateManager 해체 + UIScene World API (IWorld 주입) + pause('GameScene') 지뢰 해소 (6a~6f) | ✅ 완료 (2026-04-23) | [prd](task-006/prd.md) · [adr](task-006/adr.md) |
| 007 | 최종 정리: LevelUpEventFlow 회귀 수정 + 테스트 이관 매트릭스 + GSM/DataManager rm + entities/behaviors/data/objects rmdir + ADR-012 갱신 + ADR-016 + regression snapshot + **pre-commit hotfix C1~C4 (HUD 이중 제거 · dead event 청소 · 초기 pause · state 일관화)** | ✅ 완료 (2026-04-24) | [prd](task-007/prd.md) · [adr](task-007/adr.md) · [hotfix](task-007/artifacts/c1-c4-cleanup.md) |
| 008 | Post-Migration Cleanup: UIScene lingering 제거 · eventManager 완전 단일화 · **Wave/Breakthrough domain SSoT 복원 (ADR-017)** · GameTypes/Constants/services/ui dead code 빈 스텁 · VRAM/drag/null-guard 성능 수정 · Vite code splitting · Fisher-Yates · causeOfDeath 유니온 | ✅ 완료 (2026-04-24) | [prd](task-008/prd.md) · [adr](task-008/adr.md) · [artifacts](task-008/artifacts) |

## 전체 아키텍처(횡단) 문서

- `docs/ADR.md` — 프로젝트 전반의 아키텍처 결정 기록 (ADR-001~ADR-012 등). task별 ADR보다 상위.
- `docs/GDD.md` — 게임 밸런스 SSoT.
- `CLAUDE.md` — 프로젝트 불변식·개발 원칙.
