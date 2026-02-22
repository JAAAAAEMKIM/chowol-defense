// Enemy Data - Enemy type definitions

import { ENEMY_STATS } from '../config/Constants';
import type { EnemyType, EnemyStats } from '../types/GameTypes';

export interface EnemyTypeConfig {
  type: EnemyType;
  stats: EnemyStats & { xp: number; score: number };
  spawnWeight: number; // Relative probability
  texture: string;
}

// Map constant uppercase keys to lowercase interface keys
function mapStats(raw: typeof ENEMY_STATS.BASIC | typeof ENEMY_STATS.RUSH | typeof ENEMY_STATS.TANK | typeof ENEMY_STATS.SPLIT): EnemyStats & { xp: number; score: number } {
  return {
    hp: raw.HP,
    speed: raw.SPEED,
    atk: raw.ATK,
    children: 'CHILDREN' in raw ? raw.CHILDREN : undefined,
    xp: raw.XP,
    score: raw.SCORE,
  };
}

export const ENEMY_TYPES: EnemyTypeConfig[] = [
  {
    type: 'basic',
    stats: mapStats(ENEMY_STATS.BASIC),
    spawnWeight: 50, // Most common
    texture: 'enemy_basic',
  },
  {
    type: 'rush',
    stats: mapStats(ENEMY_STATS.RUSH),
    spawnWeight: 25,
    texture: 'enemy_rush',
  },
  {
    type: 'tank',
    stats: mapStats(ENEMY_STATS.TANK),
    spawnWeight: 15,
    texture: 'enemy_tank',
  },
  {
    type: 'split',
    stats: mapStats(ENEMY_STATS.SPLIT),
    spawnWeight: 10, // Rarest
    texture: 'enemy_split',
  },
];

// Get weighted random enemy type
export function getRandomEnemyType(): EnemyType {
  const totalWeight = ENEMY_TYPES.reduce((sum, e) => sum + e.spawnWeight, 0);
  let roll = Math.random() * totalWeight;

  for (const enemyType of ENEMY_TYPES) {
    roll -= enemyType.spawnWeight;
    if (roll <= 0) {
      return enemyType.type;
    }
  }

  return 'basic'; // Fallback
}

// Get enemy config by type
export function getEnemyConfig(type: EnemyType): EnemyTypeConfig | undefined {
  return ENEMY_TYPES.find((e) => e.type === type);
}
