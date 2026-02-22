// Augmentation Data - All 27 augmentations (9 per tier)

import type { Augment, AugmentTier } from '../types/GameTypes';

// Silver Tier - Available at levels 5, 10
export const SILVER_AUGMENTS: Augment[] = [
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
    id: 'iron_will',
    name: '강철 의지',
    description: '최대 HP +100',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'maxHp', value: 100, isPercent: false },
  },
  {
    id: 'quick_learner',
    name: '빠른 학습',
    description: '경험치 획득 +20%',
    tier: 'silver',
    effect: { type: 'xp_boost', value: 0.20 },
  },
  {
    id: 'gate_guardian',
    name: '문지기',
    description: '초월의 문 HP +200',
    tier: 'silver',
    effect: { type: 'gate_boost', value: 200 },
  },
  {
    id: 'heavy_blow',
    name: '강타',
    description: '공격력 +15%',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'atk', value: 0.15, isPercent: true },
  },
  {
    id: 'thick_skin',
    name: '두꺼운 피부',
    description: '방어력 +5',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'def', value: 5, isPercent: false },
  },
  {
    id: 'fast_cooldown',
    name: '빠른 회복',
    description: '스킬 쿨타임 -10%',
    tier: 'silver',
    effect: { type: 'cooldown_reduction', value: 0.10 },
  },
  {
    id: 'lucky_strike',
    name: '행운의 일격',
    description: '치명타 피해 +20%',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'critDamage', value: 0.20, isPercent: false },
  },
];

// Gold Tier - Available at levels 15, 20
export const GOLD_AUGMENTS: Augment[] = [
  {
    id: 'berserker',
    name: '광전사',
    description: 'HP 50% 이하 시 공격력 +30%',
    tier: 'gold',
    effect: { type: 'conditional', condition: 'hp_below_50', effect: { type: 'stat_boost', stat: 'atk', value: 0.30, isPercent: true } },
  },
  {
    id: 'executioner',
    name: '처형자',
    description: 'HP 30% 이하 적에게 피해 +50%',
    tier: 'gold',
    effect: { type: 'conditional', condition: 'target_hp_below_30', effect: { type: 'stat_boost', stat: 'atk', value: 0.50, isPercent: true } },
  },
  {
    id: 'chain_lightning',
    name: '연쇄 번개',
    description: '공격이 근처 적 1명에게 50% 피해로 튕김',
    tier: 'gold',
    effect: { type: 'on_kill', effect: 'chain_attack', value: 0.50 },
  },
  {
    id: 'life_steal',
    name: '흡혈',
    description: '가한 피해의 5%만큼 HP 회복',
    tier: 'gold',
    effect: { type: 'lifesteal', value: 0.05 },
  },
  {
    id: 'fortress',
    name: '요새',
    description: '초월의 문이 받는 피해 -20%',
    tier: 'gold',
    effect: { type: 'gate_boost', value: -0.20 },
  },
  {
    id: 'momentum',
    name: '기세',
    description: '처치마다 공격력 +2% (최대 50%)',
    tier: 'gold',
    effect: { type: 'on_kill', effect: 'atk_stack', value: 0.02 },
  },
  {
    id: 'frost_aura',
    name: '서리 오라',
    description: '사거리 내 적 이동속도 -15%',
    tier: 'gold',
    effect: { type: 'aura', effect: 'slow', value: 0.15 },
  },
  {
    id: 'critical_surge',
    name: '치명적 쇄도',
    description: '치명타 시 스킬1 쿨타임 0.5초 감소',
    tier: 'gold',
    effect: { type: 'on_kill', effect: 'crit_cooldown', value: 500 },
  },
  {
    id: 'second_wind',
    name: '재기',
    description: 'HP 25% 이하로 떨어지면 HP 20% 회복 (1회)',
    tier: 'gold',
    effect: { type: 'conditional', condition: 'hp_below_25_once', effect: { type: 'stat_boost', stat: 'hp', value: 0.20, isPercent: true } },
  },
];

// Platinum Tier - Available at level 25
export const PLATINUM_AUGMENTS: Augment[] = [
  {
    id: 'transcendence',
    name: '초월',
    description: '모든 스킬 피해 +50%',
    tier: 'platinum',
    effect: { type: 'stat_boost', stat: 'atk', value: 0.50, isPercent: true },
  },
  {
    id: 'immortal_gate',
    name: '불멸의 문',
    description: '초월의 문이 초당 10 HP 재생',
    tier: 'platinum',
    effect: { type: 'gate_boost', value: 10 },
  },
  {
    id: 'deaths_touch',
    name: '죽음의 손길',
    description: '비엘리트 적 5% 확률로 즉사',
    tier: 'platinum',
    effect: { type: 'on_kill', effect: 'instant_kill', value: 0.05 },
  },
  {
    id: 'time_dilation',
    name: '시간 왜곡',
    description: '스킬3 쿨타임 -50%',
    tier: 'platinum',
    effect: { type: 'cooldown_reduction', value: 0.50 },
  },
  {
    id: 'overwhelming_force',
    name: '압도적 힘',
    description: '공격력 +100%, 공격속도 -30%',
    tier: 'platinum',
    effect: { type: 'stat_boost', stat: 'atk', value: 1.00, isPercent: true },
  },
  {
    id: 'mirror_shield',
    name: '거울 방패',
    description: '받은 피해의 30% 반사',
    tier: 'platinum',
    effect: { type: 'on_kill', effect: 'reflect', value: 0.30 },
  },
  {
    id: 'endless_fury',
    name: '끝없는 분노',
    description: '공격속도 제한 해제',
    tier: 'platinum',
    effect: { type: 'stat_boost', stat: 'atkSpeed', value: 999, isPercent: false },
  },
  {
    id: 'soul_harvest',
    name: '영혼 수확',
    description: '처치마다 최대 HP +2',
    tier: 'platinum',
    effect: { type: 'on_kill', effect: 'max_hp', value: 2 },
  },
  {
    id: 'final_stand',
    name: '최후의 저항',
    description: '초월의 문 HP 25% 이하 시 공격력 +100%',
    tier: 'platinum',
    effect: { type: 'conditional', condition: 'gate_hp_below_25', effect: { type: 'stat_boost', stat: 'atk', value: 1.00, isPercent: true } },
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
