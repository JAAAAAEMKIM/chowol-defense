// Hero Data - Knight and Archer configurations

import { HeroSkillConfig } from '../types/GameTypes';

export interface HeroData {
  id: string;
  name: string;
  description: string;
  baseStats: {
    hp: number;
    atk: number;
    atkSpeed: number;
    critChance: number;
    critDamage: number;
    def: number;
    range: number;
  };
  skills: HeroSkillConfig;
  attackType: string;
}

// 근접 기사
export const KNIGHT_DATA: HeroData = {
  id: 'knight',
  name: '초월의 기사',
  description: '근접 범위 공격 전문가',
  baseStats: {
    hp: 600,
    atk: 25,
    atkSpeed: 0.8,
    critChance: 0.1,
    critDamage: 1.5,
    def: 10,
    range: 100,
  },
  skills: {
    Q: {
      name: '대지 가르기',
      description: '세 레인 광역기',
      damageMult: 1.5,
      cooldown: 6000,
      type: 'all_lane_aoe',
    },
    W: {
      name: '폭주',
      description: '3초간 공속+50%, 공격력+30%, 체력 회복 15%',
      cooldown: 12000,
      type: 'self_buff',
      duration: 3000,
    },
    E: {
      name: '검기',
      description: '관통형 원거리 한 레인 전체 타격',
      damageMult: 2.0,
      cooldown: 8000,
      type: 'lane_pierce',
    },
    R: {
      name: '초월의 분노',
      description: '필드 전체 적에게 3초간 폭발 데미지',
      damageMult: 0.5,
      cooldown: 30000,
      type: 'field_dot',
      duration: 3000,
      tickRate: 500,
    },
  },
  attackType: 'melee_aoe', // 현재 레인 근접 범위 공격
};

// 원거리 궁수
export const ARCHER_DATA: HeroData = {
  id: 'archer',
  name: '차원의 궁수',
  description: '원거리 단일 타겟 공격 전문가',
  baseStats: {
    hp: 400,
    atk: 30,
    atkSpeed: 1.2,
    critChance: 0.15,
    critDamage: 2.0,
    def: 0,
    range: 300,
  },
  skills: {
    Q: {
      name: '멀티샷',
      description: '단일 타겟 5발 연속 타격',
      damageMult: 0.6,
      cooldown: 5000,
      type: 'multi_shot',
      count: 5,
    },
    W: {
      name: '속사',
      description: '3초간 공격속도 2.5배',
      cooldown: 10000,
      type: 'self_buff',
      duration: 3000,
      atkSpeedMult: 2.5,
    },
    E: {
      name: '관통 사격',
      description: '모든 레인에서 관통형 투사체 발사',
      damageMult: 1.0,
      cooldown: 8000,
      type: 'all_lane_pierce',
    },
    R: {
      name: '레이저 바주카',
      description: '모든 레인을 쓸어버림',
      damageMult: 4.0,
      cooldown: 30000,
      type: 'laser_sweep',
    },
  },
  attackType: 'ranged_single', // 원거리 단일 타겟
};
