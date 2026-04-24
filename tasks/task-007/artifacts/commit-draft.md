# Commit draft — task-007

본 task 의 변경사항 + 폐하 rm 요청 블록을 담는 단일 / 분할 commit 초안.

## 옵션 A — 단일 commit (간단. 폐하 rm 실행 전 / 실행 후 둘 다 stage 한 후 커밋)

```
chore(task-007): Legacy Migration 최종 정리 + ADR-016 + regression snapshot

- LevelUpEventFlow 회귀 수정 — LCG seed-mock 으로 test isolation flakiness 해소 (task-005 이후 잠복했던 문제)
- GSM 테스트 2개 커버리지 전량 domain/HeroModel · AugmentService · AugmentEffectProcessor · integration/Augment* 로 이관 확인 (test-migration-matrix.md)
- src/entities/** src/behaviors/** src/data/** src/objects/** src/managers/GameStateManager.ts src/managers/DataManager.ts 파일 일괄 rm + 디렉토리 rmdir
- src/services/{LocationService, GraphicService}.ts 빈 스텁 rm
- ADR-012 Current Architecture Map 갱신 — legacy 3행 삭제 처리
- ADR-016 Legacy Directory Removal 신설 — task-003~007 grep snapshot 포함
- regression snapshot 테스트 신설 — seed=42 / knight · archer / 60s 결정론 baseline
- tasks/README.md · CLAUDE.md 경로 언급 정리

검증:
- tsc 0 errors
- vitest 998 passed / 2 skipped / 0 failed (regression snapshot 3건 + LevelUpEventFlow 2건 포함)
- vite build success
- grep 9항목 전부 0 (final-grep-snapshot.md)
```

## 옵션 B — 분할 (task-007 로직 커밋 + rm 커밋 분리)

### Commit 1 — 문서/테스트 산출물

```
chore(task-007): LevelUpEventFlow 회귀 수정 + regression snapshot + ADR-016

- LevelUpEventFlow test 에 LCG seed-mock 적용 (test isolation flakiness 해소)
- RegressionSnapshot.test.ts 신설 — seed=42 기반 결정론 baseline 3 tests
- docs/ADR.md — ADR-012 legacy 3행 제거 + ADR-016 신설
- tasks/task-007/{prd, adr, artifacts/*}.md 산출물
- tasks/README.md · CLAUDE.md 경로 정리

검증: tsc 0 errors / vitest 998 passed / 0 failed
```

### Commit 2 — legacy 디렉토리 rm (폐하 실행 후)

```
chore(task-007): Legacy Migration Phase 5+6 — entities/behaviors/data/objects rm + GSM test shim rm

- src/entities/** (15 파일) rm + 디렉토리 rmdir
- src/behaviors/** (4 파일) rm + 디렉토리 rmdir
- src/data/** (5 파일) rm + 디렉토리 rmdir
- src/objects/** (2 파일) rm + 디렉토리 rmdir
- src/managers/GameStateManager.ts · DataManager.ts rm
- src/managers/__tests__/GameStateManager*.test.ts 2 파일 rm + 디렉토리 rmdir
- src/services/LocationService.ts · GraphicService.ts rm
- src/domain/__tests__/integration/_levelup_debug.test.ts (빈 placeholder) rm

검증: tsc 0 errors / vitest 997 passed / 1 skipped (LevelUpEventFlow 포함) / 0 failed
ADR-016 참조.
```

## 권장

- **옵션 B** 권장. 폐하가 rm 블록을 실행하기 전/후로 검증 로그가 명확해짐. Commit 1 만 pre-rm 시점에 커밋 가능 + Commit 2 는 rm 실행 직후 별도 커밋.
- 단, 본 executor 는 **커밋 실행 금지**. 초안 제공만.
