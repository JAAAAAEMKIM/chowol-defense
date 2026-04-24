# Commit Draft (task-004)

폐하가 직접 커밋하실 때 사용할 초안.

## 제안 제목

```
refactor(task-004): DataManager 해체(α) + STAT_UPGRADES domain 단일화 (GDD 준수 복원)
```

## 제안 본문

```
task-003 계획서 §task-004 스코프.

- STAT_UPGRADES single source of truth = domain (GDD §10 line 1158)
  - src/domain/services/StatUpgradeService.ts 신설 (getRandomStatUpgrades + getAllStatUpgrades)
  - src/data/UpgradeData.ts 빈 스텁. 9/9 항목 legacy 약한 값 제거, +range 신규 노출
  - GameStateManager.levelUp() 이 domain 경로로 호출 → 프로덕션 밸런스가 GDD와 일치

- DataManager α 제거 (데이터 소스 추상화 계층 해체)
  - src/managers/DataManager.ts, src/data/IGameDataSource.ts, src/data/MemoryDataSource.ts,
    src/data/EnemyData.ts, src/data/HeroData.ts 전부 빈 스텁
  - 소비자(Hero.ts, Gate.ts, GameStateManager.ts) → domain HERO_CONFIGS/GATE 직접 import
  - BootScene.create() async → sync (await dataManager.initialize() 제거; BGM/asset 로드는 Phaser preload가 책임)

- 타입 이중화 해소
  - src/types/Events.ts 의 StatUpgrade import 경로를 domain 으로 교체
    (legacy GameTypes 의 stat: keyof HeroStats|'gateHp'|'xpGain' narrow 타입 → domain string)
  - as any/as unknown 캐스트 없음

검증:
- tsc --noEmit: 0 errors
- vitest run: 988 passed / 1 skipped / 0 failed
- vite build: success (5.12s)
- grep: DataManager/data/* import 0, dataManager. 호출 0,
        STAT_UPGRADES 소비 전부 domain 경로

ADR-014 (DataManager 해체 α), ADR-T4-1~5 신설. 본 task artifacts:
- tasks/task-004/prd.md
- tasks/task-004/adr.md
- tasks/task-004/artifacts/stat-upgrades-gdd-diff.md
- tasks/task-004/artifacts/visual-regression-points.md
- tasks/task-004/artifacts/polished-hero-stats-migration.md

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
```

## 변경 파일 리스트

### 신설 (4)
- `src/domain/services/StatUpgradeService.ts`
- `tasks/task-004/prd.md`
- `tasks/task-004/adr.md`
- `tasks/task-004/artifacts/*.md` (4개)

### 수정 (5)
- `src/managers/GameStateManager.ts`
- `src/entities/Hero.ts`
- `src/entities/Gate.ts`
- `src/scenes/BootScene.ts`
- `src/types/Events.ts`

### 빈 스텁 전환 (6)
- `src/data/UpgradeData.ts`
- `src/data/IGameDataSource.ts`
- `src/data/MemoryDataSource.ts`
- `src/data/EnemyData.ts`
- `src/data/HeroData.ts`
- `src/managers/DataManager.ts`

### 문서 갱신 (2)
- `docs/ADR.md` — ADR-014 신설
- `tasks/README.md` — task-004 인덱스 행 추가

## 커밋 전 체크리스트

- [ ] `git status` 확인 — 스테이지에 넣을 파일 17개 (신설 + 수정 + 스텁) + docs 2개 = 19개.
- [ ] 위 제목/본문으로 `git commit -m "$(cat <<'EOF' ... EOF)"` 포맷 유지.
- [ ] task-003 브랜치와 병렬 진행 중이라면 merge 전에 rebase 확인.
- [ ] 폐하 rm 요청 리스트 (별도 단일 bash 블록 — 최종 보고서 참조).
