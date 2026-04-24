# P3 — Dead Code 전수 정리

모든 "삭제" 는 **빈 스텁 파일** 로 수행 (폐하 지시 준수). 실제 `rm` 은 최종 보고서의 단일 bash 블록 참조.

## P3-a — `src/ui/` 3 파일

```
src/ui/SkillPanel.ts   179 LOC → 3 LOC 스텁
src/ui/StatsPanel.ts   129 LOC → 3 LOC 스텁
src/ui/index.ts         10 LOC → 2 LOC 스텁
```

grep: `rg "from.*ui/SkillPanel|ui/StatsPanel|ui/index" src/` = 0.

## P3-b — `src/types/GameTypes.ts` → domain 이관

- domain `src/domain/interfaces/types.ts` 를 canonical 로.
- 추가된 타입: `HeroStats`, `GateStats`, `EnemyStats`, `SessionStats`, `SkillType`, `SkillConfig`, `ENEMY_TYPES` (runtime enumeration), `CauseOfDeath`.
- consumer import 경로 치환:
  - `src/domain/skills/SkillRegistry.ts`
  - `src/domain/skills/KnightWSkill.ts`
  - `src/domain/skills/ArcherWSkill.ts`
  - `src/domain/data/SkillData.ts`
  - `src/domain/__tests__/skills/SkillStrategy.test.ts`
- `src/types/GameTypes.ts` 빈 스텁.

`src/types/Events.ts` 도 축소 — UI 커맨드만 유지:
- 삭제: enemy:* / hero:* (skill_used, stat_upgraded, level_up, damaged, healed, skill_key_pressed, selected, lane_changed, attack) / gate:* / xp:* / wave:* / difficulty:* / score:* / game:* (started/paused/resumed/over/initial_augment) / augment:offered/replaced/removed/cleared
- 유지: `ui:modal_opened / ui:modal_closed / augment:selected`

grep:
```
$ rg "from.*types/GameTypes" src/ → 0
```

## P3-c — `src/services/` 전면 정리

```
src/services/CollisionService.ts   173 LOC → 3 LOC 스텁
src/services/interfaces.ts         166 LOC → 3 LOC 스텁
```

삭제된 dead 인터페이스: `ITimer, ITween, IGameObjectFactory, ISprite, IGraphics, IText, IRectangle, ICamera, ITextures, IAnims, ICollisionService, ICollisionTarget, Collidable, CollisionResult`.

grep:
```
$ rg "from.*services/interfaces|services/CollisionService" src/ → 0
```

## P3-d — `src/config/Constants.ts` 다이어트

### 제거된 dead exports

- `HERO_STATS` (domain `HERO_CONFIGS.knight.baseStats` 와 중복 + 구 MVP base 값 — legacy)
- `KNIGHT_STATS / ARCHER_STATS` (domain `HERO_CONFIGS` 단일화)
- `GATE_STATS` (domain `GATE`)
- `ENEMY_STATS` (domain `ENEMY_BASE_STATS`)
- `SKILL_DATA` (domain `SkillData.ts`)
- `PROJECTILE_CONFIG` (domain `HERO_ATTACK.rangedProjectileSpeed`)
- `WAVE_CONFIG` (domain `CYCLE.phaseDuration`)
- `DIFFICULTY_SCALING` (domain `SCALING`)
- `XP_CONFIG` (domain `XP`)

### 유지 / 재정렬

- `GAME_CONFIG / LAYOUT / LANE_ORDER / LANE_HEIGHT / LANE_DIVIDER_Y / COLORS / SCORE_CONFIG / AUGMENT_PROBABILITIES`
- `MILESTONE_LEVELS` — domain 에서 re-export 하여 기존 `from '../config/Constants'` 경로를 깨지 않음 (UIScene 2곳).

grep:
```
$ rg "HERO_STATS|KNIGHT_STATS|ARCHER_STATS|GATE_STATS|ENEMY_STATS|SKILL_DATA|PROJECTILE_CONFIG|WAVE_CONFIG|DIFFICULTY_SCALING|XP_CONFIG" src/ --glob '!config/Constants.ts' --glob '!__tests__/**' → 0
```

## LOC 변화 요약

| 파일 | Before | After | Delta |
|------|------:|------:|------:|
| `src/ui/SkillPanel.ts` | 179 | 3 | −176 |
| `src/ui/StatsPanel.ts` | 129 | 3 | −126 |
| `src/ui/index.ts` | 10 | 2 | −8 |
| `src/types/GameTypes.ts` | 193 | 5 | −188 |
| `src/types/Events.ts` | 69 | 24 | −45 |
| `src/services/CollisionService.ts` | 173 | 3 | −170 |
| `src/services/interfaces.ts` | 166 | 3 | −163 |
| `src/config/Constants.ts` | 189 | 74 | −115 |
| **합계 (스텁/축소)** | **1,108** | **117** | **−991** |

domain `types.ts` 는 +72 LOC (192 → 264). net 코드 감소 약 −919 LOC.
