# Final Grep Snapshot — task-008 완료 (2026-04-24)

모든 요구 grep 10+ 항목 = 0. 최종 확인 결과.

## 1. 레거시 전역 상태

```
$ rg "\bgameState\b" src/ --glob '!__tests__/**'
(0 hits)

$ rg "from.*DataManager|from.*GameStateManager" src/ --glob '!__tests__/**'
(0 hits)
```

## 2. 레거시 Lane 상수

```
$ rg "\bLANES\." src/
(0 hits)

$ rg "LANES\[" src/
(0 hits)
```

## 3. 삭제된 디렉토리 참조

```
$ rg "from ['\"](\.\./)+entities|from ['\"](\.\./)+behaviors|from ['\"](\.\./)+objects" src/ --glob '!src/domain/**' --glob '!__tests__/**'
(0 hits)
```

## 4. 잘못된 scene key

```
$ rg "pause\('GameScene'\)|resume\('GameScene'\)" src/
(0 hits)
```

## 5. 빈 스텁된 디렉토리/파일

```
$ rg "from.*ui/SkillPanel|from.*ui/StatsPanel|from.*ui/index" src/
(0 hits)

$ rg "from.*types/GameTypes" src/
(0 hits)

$ rg "from.*services/CollisionService|from.*services/GraphicService|from.*services/interfaces" src/
(0 hits)
```

## 6. Dead eventManager 경로

```
$ rg "eventManager\.(emit|on)\s*\(\s*['\"](hero:skill_used|hero:stat_upgraded|hero:selected|game:started|wave:started|difficulty:breakthrough|hero:skill_key_pressed|game:initial_augment)['\"]" src/
src/presentation/GameWorld.ts — 주석 2건 (설명 텍스트, 실코드 참조 아님)
```

**실코드 참조 0건.** 주석 2건은 의도적 ADR 설명.

## 7. Dead Constants export

```
$ rg "HERO_STATS|KNIGHT_STATS|ARCHER_STATS|GATE_STATS|ENEMY_STATS|SKILL_DATA|PROJECTILE_CONFIG|WAVE_CONFIG|DIFFICULTY_SCALING|XP_CONFIG" src/ --glob '!config/Constants.ts' --glob '!__tests__/**'
(0 hits — domain `ENEMY_BASE_STATS`/`HERO_CONFIGS`/`GATE`/`XP` 만 존재)
```

## 8. 살아있는 eventManager 사용처 (정상)

```
$ rg "eventManager\.(emit|on)" src/
src/scenes/UIScene.ts      — ui:modal_opened/closed (pause/levelup/augment)
src/scenes/MenuScene.ts    — ui:modal_opened/closed (howtoplay)
src/scenes/GameOverScene.ts — ui:modal_opened/closed (gameover)
```

분석 훅 용도로 유지. 구독자는 없어도 외부 analytics 연결 대비.

## 9. 신규 domain 이벤트 발견 위치

```
$ rg "wave_changed|breakthrough_reached|initial_augment_required" src/ --glob '!node_modules/**'
src/domain/services/GameController.ts           — type 정의 + emit 3지점
src/scenes/UIScene.ts                           — worldListener switch case 3종
src/domain/__tests__/integration/WaveChangedEvent.test.ts — 3 케이스
src/domain/__tests__/integration/Breakthrough.test.ts     — 2 케이스
```

## 검증 명령 3종

```
$ npx tsc --noEmit
(exit 0, no output)

$ npx vitest run
Test Files  60 passed | 1 skipped (61)
     Tests  943 passed | 1 skipped (944)

$ npx vite build
dist/index.html                            2.16 kB │ gzip:   0.92 kB
dist/assets/index-CmVHGDtB.js            217.25 kB │ gzip:  57.67 kB
dist/assets/vendor-phaser-DFK5Ua9d.js  1,208.11 kB │ gzip: 332.22 kB
✓ built in 4.54s
```

## Bundle 변화 요약

| 지표 | task-007 | task-008 | Delta |
|------|------:|------:|------:|
| 초기 app chunk (raw) | 1,424 kB | 217 kB | **−1,207 kB (−84.8%)** |
| 초기 app chunk (gzip) | 390 kB | 58 kB | **−332 kB (−85.1%)** |
| vendor-phaser (raw) | (포함) | 1,208 kB | 분리 |
| vendor-phaser (gzip) | (포함) | 332 kB | 분리 |
| 총량 (raw) | 1,424 kB | 1,425 kB | +1 kB (negligible) |

재방문 캐시 적중 시 app chunk 만 재전송 — 실제 유저 체감 속도 개선.

## 테스트 개수 변화

| 지표 | task-007 | task-008 |
|------|-------:|-------:|
| Test Files | 59 | 61 |
| Total tests | 939 | 944 |
| Passed | 938 | 943 |
| Skipped | 1 | 1 |
| Failed | 0 | 0 |

신규 5 테스트 = Wave(3) + Breakthrough(2).
