// Augmentation Data - All 39 augmentations (12 Silver, 15 Gold, 12 Platinum)

import type { Augment, AugmentTier } from '../interfaces/types';

// Silver Tier (12종) - Available at levels 5, 10
export const SILVER_AUGMENTS: Augment[] = [
  // 기본 스탯
  {
    id: 'swift_strike',
    name: '신속의 일격',
    description: '공격 속도 +15%',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'atkSpeed', value: 0.15, isPercent: true },
  },
  {
    id: 'keen_eye',
    name: '날카로운 눈',
    description: '치명타 확률 +10%',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'critChance', value: 0.10, isPercent: false },
  },
  {
    id: 'heavy_blow',
    name: '강타',
    description: '공격력 +15%',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'atk', value: 0.15, isPercent: true },
  },
  {
    id: 'quick_learner',
    name: '빠른 학습',
    description: '경험치 획득 +25%',
    tier: 'silver',
    effect: { type: 'xp_boost', value: 0.25 },
  },
  {
    id: 'fast_cooldown',
    name: '빠른 회복',
    description: '스킬 쿨타임 -10%',
    tier: 'silver',
    effect: { type: 'cooldown_reduction', value: 0.10 },
  },
  // 투사체 변형
  {
    id: 'double_shot',
    name: '이중 사격',
    description: '투사체 2발 발사 (개당 70% 피해)',
    tier: 'silver',
    effect: { type: 'projectile_multi', count: 2, damageRatio: 0.7 },
  },
  {
    id: 'piercing_arrow',
    name: '관통 화살',
    description: '투사체가 적 1명 관통 (50% 피해 감소)',
    tier: 'silver',
    effect: { type: 'projectile_pierce', pierceCount: 1, damageDecay: 0.5 },
  },
  // 마법 효과
  {
    id: 'spark',
    name: '전기 불꽃',
    description: '공격 시 20% 확률로 추가 적 2명에게 50% 피해',
    tier: 'silver',
    effect: { type: 'magic_chain', chainCount: 2, chainRatio: 0.5, chance: 0.2 },
  },
  {
    id: 'burning_strike',
    name: '화염 타격',
    description: '공격 시 3초간 초당 5 화상 피해',
    tier: 'silver',
    effect: { type: 'magic_burn', duration: 3000, dps: 5 },
  },
  // 문 방어
  {
    id: 'gate_guardian',
    name: '문지기',
    description: '초월의 문 HP +300',
    tier: 'silver',
    effect: { type: 'gate_boost', value: 300 },
  },
  {
    id: 'gate_thorns',
    name: '가시 성벽',
    description: '문 공격 시 적에게 30 반사 피해',
    tier: 'silver',
    effect: { type: 'gate_reflect', damage: 30 },
  },
  {
    id: 'gate_slow',
    name: '결계',
    description: '문 근처 200px 적 이동속도 -20%',
    tier: 'silver',
    effect: { type: 'gate_aura', range: 200, effect: 'slow', value: 0.2 },
  },
];

// Gold Tier (15종) - Available at levels 15, 20
export const GOLD_AUGMENTS: Augment[] = [
  // 투사체 변형
  {
    id: 'triple_shot',
    name: '삼중 사격',
    description: '투사체 3발 부채꼴 발사 (개당 60% 피해)',
    tier: 'gold',
    effect: { type: 'projectile_multi', count: 3, damageRatio: 0.6, spread: 15 },
  },
  {
    id: 'explosive_arrow',
    name: '폭발 화살',
    description: '투사체 적중 시 80px 범위 50% 폭발 피해',
    tier: 'gold',
    effect: { type: 'projectile_explosive', radius: 80, splashRatio: 0.5 },
  },
  {
    id: 'rapid_fire',
    name: '속사',
    description: '공격 속도 +30%',
    tier: 'gold',
    effect: { type: 'stat_boost', stat: 'atkSpeed', value: 0.30, isPercent: true },
  },
  {
    id: 'piercing_lance',
    name: '관통창',
    description: '투사체가 적 3명 관통 (관통마다 -20% 피해)',
    tier: 'gold',
    effect: { type: 'projectile_pierce', pierceCount: 3, damageDecay: 0.2 },
  },
  // 마법 효과
  {
    id: 'chain_lightning',
    name: '연쇄 번개',
    description: '공격 시 추가 적 3명에게 40% 번개 피해',
    tier: 'gold',
    effect: { type: 'magic_chain', chainCount: 3, chainRatio: 0.4, chance: 1.0 },
  },
  {
    id: 'inferno',
    name: '지옥불',
    description: '강화된 화상: 5초간 초당 10 피해, 근처 적 전염',
    tier: 'gold',
    effect: { type: 'magic_burn', duration: 5000, dps: 10, spreadable: true },
  },
  {
    id: 'frost_aura',
    name: '서리 오라',
    description: '사거리 내 적 이동속도 -25%, 공격속도 -15%',
    tier: 'gold',
    effect: { type: 'aura', effect: 'slow', value: 0.25, atkSpeedReduction: 0.15 },
  },
  {
    id: 'lightning_brand',
    name: '번개 낙인',
    description: '3번째 공격마다 ATK×2 추가 번개 피해',
    tier: 'gold',
    effect: { type: 'magic_periodic', interval: 3, effect: 'lightning', damage: 2.0 },
  },
  // 보조무기
  {
    id: 'gate_blade',
    name: '수호검',
    description: '성문 앞 근접 공격 (ATK×0.5, 문 200px 범위)',
    tier: 'gold',
    effect: { type: 'secondary_melee', count: 1, damage: 0.5, range: 200 },
  },
  {
    id: 'attack_drone',
    name: '공격 드론',
    description: '자동 공격 드론 1기 (ATK×0.3, 1.5초 간격)',
    tier: 'gold',
    effect: { type: 'secondary_drone', count: 1, damage: 0.3, interval: 1500 },
  },
  // 문 방어
  {
    id: 'gate_cannon',
    name: '성벽 포탑',
    description: '문에서 자동 포격 (ATK×1.5, 2초 간격)',
    tier: 'gold',
    effect: { type: 'gate_turret', damage: 1.5, interval: 2000 },
  },
  {
    id: 'fortress',
    name: '요새',
    description: '초월의 문 HP +500, 받는 피해 -30%',
    tier: 'gold',
    effect: { type: 'gate_boost', value: 500, damageReduction: 0.3 },
  },
  {
    id: 'gate_lightning',
    name: '번개 성벽',
    description: '문 주변 300px 적에게 3초마다 번개 피해',
    tier: 'gold',
    effect: { type: 'gate_aura', range: 300, effect: 'lightning', value: 50, interval: 3000 },
  },
  // 조건부/스택
  {
    id: 'momentum',
    name: '기세',
    description: '처치마다 공격력 +3% (최대 60%)',
    tier: 'gold',
    effect: { type: 'on_kill', effect: 'atk_stack', value: 0.03, maxStack: 20 },
  },
  {
    id: 'executioner',
    name: '처형자',
    description: 'HP 30% 이하 적에게 피해 +100%',
    tier: 'gold',
    effect: { type: 'conditional', condition: 'target_hp_below_30', effect: { type: 'stat_boost', stat: 'atk', value: 1.0, isPercent: true } },
  },
];

// Platinum Tier (12종) - Available at level 25
export const PLATINUM_AUGMENTS: Augment[] = [
  // 투사체 변형 (극대화)
  {
    id: 'bullet_hell',
    name: '탄막 지옥',
    description: '투사체 5발 + 공격속도 +50% (개당 40% 피해)',
    tier: 'platinum',
    effect: { type: 'projectile_multi', count: 5, damageRatio: 0.4, spread: 30 },
  },
  {
    id: 'railgun',
    name: '레일건',
    description: '무한 관통, 100% 피해 유지',
    tier: 'platinum',
    effect: { type: 'projectile_pierce', pierceCount: 999, damageDecay: 0 },
  },
  {
    id: 'split_shot',
    name: '분열탄',
    description: '적중 시 4방향 분열 (각 50% 피해)',
    tier: 'platinum',
    effect: { type: 'projectile_split', splitCount: 4, splitRatio: 0.5 },
  },
  // 마법 효과 (극대화)
  {
    id: 'thunder_god',
    name: '뇌신',
    description: '공격 시 추가 적 5명에게 60% 연쇄 번개',
    tier: 'platinum',
    effect: { type: 'magic_chain', chainCount: 5, chainRatio: 0.6, chance: 1.0 },
  },
  {
    id: 'meteor_shower',
    name: '유성우',
    description: '10초마다 유성 5개 낙하 (각 ATK×3)',
    tier: 'platinum',
    effect: { type: 'magic_periodic', interval: 10000, effect: 'meteor', damage: 3.0 },
  },
  {
    id: 'absolute_zero',
    name: '절대 영도',
    description: '오라 범위 2배, 50% 확률 1초 동결',
    tier: 'platinum',
    effect: { type: 'aura', effect: 'freeze', value: 0.5, atkSpeedReduction: 0.5 },
  },
  // 보조무기 (극대화)
  {
    id: 'blade_storm',
    name: '검의 폭풍',
    description: '성문 앞 강력한 근접 공격 (ATK×1.0, 300px 범위, 0.5초)',
    tier: 'platinum',
    effect: { type: 'secondary_melee', count: 3, damage: 1.0, range: 300, interval: 500 },
  },
  {
    id: 'turret_army',
    name: '포탑 군단',
    description: '공격 드론 3기 (레인별 배치)',
    tier: 'platinum',
    effect: { type: 'secondary_drone', count: 3, damage: 0.5, interval: 1000 },
  },
  {
    id: 'mirror_image',
    name: '분신',
    description: '영웅 분신 생성 (50% 피해/공속)',
    tier: 'platinum',
    effect: { type: 'secondary_mirror', damageRatio: 0.5, atkSpeedRatio: 0.5 },
  },
  // 문 방어 (극대화)
  {
    id: 'immortal_gate',
    name: '불멸의 문',
    description: '초당 20 HP 재생, 보호막 200',
    tier: 'platinum',
    effect: { type: 'gate_regen', hpPerSec: 20, shield: 200 },
  },
  {
    id: 'gate_devastation',
    name: '멸망의 성벽',
    description: '강력한 포탑 (ATK×5, 넉백)',
    tier: 'platinum',
    effect: { type: 'gate_turret', damage: 5.0, interval: 2500, knockback: true },
  },
  // 궁극
  {
    id: 'transcendence',
    name: '초월',
    description: '모든 피해 +50%, 쿨타임 -30%',
    tier: 'platinum',
    effect: { type: 'stat_boost', stat: 'atk', value: 0.50, isPercent: true, cooldownReduction: 0.30 },
  },
];

// All augments combined
export const ALL_AUGMENTS: Augment[] = [
  ...SILVER_AUGMENTS,
  ...GOLD_AUGMENTS,
  ...PLATINUM_AUGMENTS,
];

// Helper function to get augments by tier
export function getAugmentsByTier(tier: AugmentTier): Augment[] {
  switch (tier) {
    case 'silver':
      return SILVER_AUGMENTS;
    case 'gold':
      return GOLD_AUGMENTS;
    case 'platinum':
      return PLATINUM_AUGMENTS;
  }
}

// Helper function to get random augments for selection
export function getRandomAugments(
  tier: AugmentTier,
  count: number,
  excludeIds: string[] = []
): Augment[] {
  const pool = getAugmentsByTier(tier).filter((a) => !excludeIds.includes(a.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
