# STAT_UPGRADES — Legacy vs Domain vs GDD 대조 (task-004 pre-scan)

**측정 시점**: 2026-04-23 (task-004 착수 전)
**GDD 버전 기준**: `docs/GDD.md` line 1155~1170 (§10 레벨업 보상)
**파일 위치**:
- Legacy: `src/data/UpgradeData.ts` (치환 전 기준, 현재는 빈 스텁)
- Domain: `src/domain/constants/BalanceConstants.ts:158` (canonical)

## 10 항목 대조 (GDD = Domain, Legacy 수치 명시)

| # | id | stat | GDD/Domain value | Legacy value | isPercent | Legacy 계수 |
|---|----|----|:-:|:-:|:-:|:-:|
| 1 | `atk_flat`    | atk        | **8**    | 5    | false | 1/1.6× |
| 2 | `atk_percent` | atk        | **0.12** | 0.10 | true  | 1/1.2× |
| 3 | `atk_speed`   | atkSpeed   | **0.15** | 0.1  | false | 1/1.5× |
| 4 | `crit_chance` | critChance | **0.05** | 0.03 | false | 1/1.67× |
| 5 | `crit_damage` | critDamage | **0.25** | 0.15 | false | 1/1.67× |
| 6 | `max_hp`      | maxHp      | **80**   | 50   | false | 1/1.6× |
| 7 | `def`         | def        | **5**    | 3    | false | 1/1.67× |
| 8 | `gate_hp`     | gateHp     | **200**  | 100  | false | 1/2.0× |
| 9 | `xp_gain`     | xpGain     | **0.15** | 0.10 | true  | 1/1.5× |
| 10 | `range`      | range      | **30**   | *(absent)* | false | Legacy 누락 |

**요약**:
- 9/9 항목의 값이 Legacy < Domain. Legacy 전 항목이 GDD의 **약 1/1.2~1/2**.
- `range` 항목(10번째)은 Legacy에 **아예 존재하지 않음** — GDD·Domain만 보유. 유저는 "사거리 증가" 선택지를 전혀 못 보고 있었음.
- GameStateManager.levelUp()이 Legacy를 호출 중이었으므로 프로덕션 밸런스는 9 항목 약한 값 + 1 항목 누락 상태.
- `presentation/GameWorld.ts:671`의 `const allUpgrades = [...STAT_UPGRADES]` 는 이미 domain 쪽을 사용 중 (즉 UI 일부가 'range' 옵션을 표시할 수 있었을 것이나, 실제 적용 경로는 legacy — 일관성 깨진 상태).

## 치환 후 체감 변화 (예상)

1 레벨업당 선택 가능 3/10 옵션 기준, 모든 옵션이 강해지므로 유저 체감은 "레벨업 보상이 세짐". 예시 시나리오:
- 5 레벨업 연속 `atk_flat` 선택: Legacy +25 ATK vs Domain +40 ATK (1.6배 차이).
- 5 레벨업 연속 `max_hp` 선택: Legacy +250 HP vs Domain +400 HP (1.6배 차이).
- 5 레벨업 연속 `gate_hp` 선택: Legacy +500 Gate HP vs Domain +1000 Gate HP (**2.0배** 차이).
- `range` 는 Legacy 에서 선택 불가였으므로 Domain 전환 후에만 노출 — 순증.

총합 효과는 대략 1.5~1.7× 강화로 추정되며, 플레이어는 웨이브 5~10 도달 시점이 눈에 띄게 빨라지는 것을 체감할 것이다. 이는 **의도된 GDD 밸런스 복원**이며 release note 대상이다.

## 치환 경로 (최종)

```
GameStateManager.levelUp()
  → getRandomStatUpgrades(3)
    from 'src/domain/services/StatUpgradeService'
      → STAT_UPGRADES
        from 'src/domain/constants/BalanceConstants'
          (GDD §10 line 1158 1:1 복제)
```

## 검증

- `src/domain/__tests__/integration/StatUpgrades.test.ts` (23 tests) — 10 항목 전부 GDD 수치로 검증. task-004 전후 모두 녹색.
- grep `STAT_UPGRADES` 결과 legacy 소비자 0건 (`prd.md §4 성공 기준` 참조).
