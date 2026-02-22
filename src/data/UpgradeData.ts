// Stat Upgrade Data - Options shown on level up

import type { StatUpgrade } from '../types/GameTypes';

export const STAT_UPGRADES: StatUpgrade[] = [
  {
    id: 'atk_flat',
    name: '공격력 증가',
    description: '공격력 +5',
    stat: 'atk',
    value: 5,
    isPercent: false,
  },
  {
    id: 'atk_percent',
    name: '공격력 강화',
    description: '공격력 +10%',
    stat: 'atk',
    value: 0.10,
    isPercent: true,
  },
  {
    id: 'atk_speed',
    name: '공격 속도',
    description: '공격 속도 +0.1',
    stat: 'atkSpeed',
    value: 0.1,
    isPercent: false,
  },
  {
    id: 'crit_chance',
    name: '치명타 확률',
    description: '치명타 확률 +3%',
    stat: 'critChance',
    value: 0.03,
    isPercent: false,
  },
  {
    id: 'crit_damage',
    name: '치명타 피해',
    description: '치명타 피해 +15%',
    stat: 'critDamage',
    value: 0.15,
    isPercent: false,
  },
  {
    id: 'max_hp',
    name: '체력 증가',
    description: '최대 HP +50',
    stat: 'maxHp',
    value: 50,
    isPercent: false,
  },
  {
    id: 'def',
    name: '방어력',
    description: '방어력 +3',
    stat: 'def',
    value: 3,
    isPercent: false,
  },
  {
    id: 'gate_hp',
    name: '문 강화',
    description: '초월의 문 HP +100',
    stat: 'gateHp',
    value: 100,
    isPercent: false,
  },
  {
    id: 'xp_gain',
    name: '경험치 증가',
    description: '경험치 획득 +10%',
    stat: 'xpGain',
    value: 0.10,
    isPercent: true,
  },
];

// Get random stat upgrades for level up selection
export function getRandomStatUpgrades(count: number = 3): StatUpgrade[] {
  const shuffled = [...STAT_UPGRADES].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
