# 증강 시스템 V2 - 구현 완료 (2024-02-23)

## 개요
기존 27개 증강에서 39개로 확장, 새로운 카테고리 추가 완료.

## 구현된 증강 목록

### Silver Tier (12종)
| ID | 이름 | 효과 타입 | 설명 |
|----|------|----------|------|
| swift_strike | 신속의 일격 | stat_boost | 공격 속도 +15% |
| keen_eye | 날카로운 눈 | stat_boost | 치명타 확률 +10% |
| heavy_blow | 강타 | stat_boost | 공격력 +15% |
| quick_learner | 빠른 학습 | xp_boost | 경험치 획득 +25% |
| fast_cooldown | 빠른 회복 | cooldown_reduction | 스킬 쿨타임 -10% |
| **double_shot** | 이중 사격 | projectile_multi | 투사체 2발 (개당 70% 피해) |
| **piercing_arrow** | 관통 화살 | projectile_pierce | 적 1명 관통 (50% 피해 감소) |
| **spark** | 전기 불꽃 | magic_chain | 20% 확률 추가 적 2명 50% 피해 |
| **burning_strike** | 화염 타격 | magic_burn | 3초간 초당 5 화상 피해 |
| gate_guardian | 문지기 | gate_boost | 문 HP +300 |
| **gate_thorns** | 가시 성벽 | gate_reflect | 문 공격 시 30 반사 피해 |
| **gate_slow** | 결계 | gate_aura | 문 근처 200px 이동속도 -20% |

### Gold Tier (15종)
| ID | 이름 | 효과 타입 | 설명 |
|----|------|----------|------|
| **triple_shot** | 삼중 사격 | projectile_multi | 3발 부채꼴 (개당 60% 피해) |
| **explosive_arrow** | 폭발 화살 | projectile_explosive | 80px 범위 50% 폭발 피해 |
| rapid_fire | 속사 | stat_boost | 공격 속도 +30% |
| **piercing_lance** | 관통창 | projectile_pierce | 3명 관통 (관통마다 -20%) |
| **chain_lightning** | 연쇄 번개 | magic_chain | 추가 적 3명 40% 번개 피해 |
| **inferno** | 지옥불 | magic_burn | 5초 초당 10 피해, 전염 |
| frost_aura | 서리 오라 | aura | 이동속도 -25%, 공격속도 -15% |
| **lightning_brand** | 번개 낙인 | magic_periodic | 3타마다 ATK×2 번개 피해 |
| **gate_blade** | 수호검 | secondary_melee | 성문 앞 근접 공격 (ATK×0.5, 200px) |
| **attack_drone** | 공격 드론 | secondary_drone | 드론 1기 (ATK×0.3, 1.5초) |
| **gate_cannon** | 성벽 포탑 | gate_turret | 자동 포격 (ATK×1.5, 2초) |
| fortress | 요새 | gate_boost | HP +500, 피해 -30% |
| **gate_lightning** | 번개 성벽 | gate_aura | 300px, 3초마다 번개 50 |
| momentum | 기세 | on_kill | 처치마다 +3% (최대 60%) |
| executioner | 처형자 | conditional | HP 30% 이하 +100% 피해 |

### Platinum Tier (12종)
| ID | 이름 | 효과 타입 | 설명 |
|----|------|----------|------|
| **bullet_hell** | 탄막 지옥 | projectile_multi | 5발 (개당 40%, 공속 +50%) |
| **railgun** | 레일건 | projectile_pierce | 무한 관통, 100% 피해 유지 |
| **split_shot** | 분열탄 | projectile_split | 적중 시 4방향 분열 (각 50%) |
| **thunder_god** | 뇌신 | magic_chain | 추가 적 5명 60% 연쇄 번개 |
| **meteor_shower** | 유성우 | magic_periodic | 10초마다 유성 5개 (ATK×3) |
| **absolute_zero** | 절대 영도 | aura | 범위 2배, 50% 동결 |
| **blade_storm** | 검의 폭풍 | secondary_melee | 성문 앞 강력 근접 공격 (ATK×1.0, 300px) |
| **turret_army** | 포탑 군단 | secondary_drone | 드론 3기 (레인별) |
| **mirror_image** | 분신 | secondary_mirror | 분신 (50% 피해/공속) |
| **immortal_gate** | 불멸의 문 | gate_regen | 초당 20 재생, 보호막 200 |
| **gate_devastation** | 멸망의 성벽 | gate_turret | ATK×5 포탑, 넉백 |
| transcendence | 초월 | stat_boost | 피해 +50%, 쿨타임 -30% |

## 수정된 파일

| 파일 | 변경 내용 |
|------|----------|
| `src/types/GameTypes.ts` | AugmentEffect 타입 확장 (투사체/마법/보조무기/문방어) |
| `src/data/AugmentData.ts` | 39개 증강 재정의 |
| `src/scenes/GameScene.ts` | 증강 로직 구현 (1600줄 → 2500줄+) |
| `src/managers/GameStateManager.ts` | 새 효과 타입 처리, 피해 감소 적용 |

## 새로운 효과 타입

### 투사체 변형
- `projectile_multi`: 다중 발사 (count, damageRatio, spread)
- `projectile_pierce`: 관통 (pierceCount, damageDecay)
- `projectile_explosive`: 폭발 (radius, splashRatio)
- `projectile_split`: 분열 (splitCount, splitRatio)
- `projectile_homing`: 유도 (추적)

### 마법 효과
- `magic_chain`: 연쇄 번개 (chainCount, chainRatio, chance)
- `magic_burn`: 화상 (duration, dps, spreadable)
- `magic_periodic`: 주기적 효과 (interval, effect, damage)

### 보조무기
- `secondary_melee`: 성문 앞 근접무기 (count, damage, range, interval?)
- `secondary_drone`: 드론 (count, damage, interval)
- `secondary_mirror`: 분신 (damageRatio, atkSpeedRatio)

### 문 방어
- `gate_reflect`: 반사 피해 (damage)
- `gate_aura`: 문 오라 (range, effect, value, interval)
- `gate_turret`: 포탑 (damage, interval, knockback)
- `gate_regen`: 재생 (hpPerSec, shield)

## 검증 결과
- ✅ TypeScript 타입체크 통과
- ✅ Vite 빌드 성공
