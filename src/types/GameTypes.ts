// Game Types - TypeScript interfaces & discriminated unions

export type EnemyType = 'basic' | 'rush' | 'tank' | 'split';

// Lane system
export type Lane = 'top' | 'mid' | 'bottom';

export interface EnemyStats {
  hp: number;
  speed: number;
  atk: number;
  attackRange?: number; // Distance from wall to start attacking
  children?: number; // For split enemy
}

export interface HeroStats {
  hp: number;
  maxHp: number;
  atk: number;
  atkSpeed: number;
  critChance: number;
  critDamage: number;
  def: number;
  range: number;
}

export interface GateStats {
  hp: number;
  maxHp: number;
}

export type SkillType = 'single' | 'gate_area' | 'lane_wide';

export interface SkillConfig {
  id: number;
  name: string;
  damageMult: number;
  cooldown: number;
  skillType: SkillType;
  slow?: number;
  slowDuration?: number;
  freezeDuration?: number;
  gateRange?: number; // For gate_area type
}

export type AugmentTier = 'silver' | 'gold' | 'platinum';

export interface Augment {
  id: string;
  name: string;
  description: string;
  tier: AugmentTier;
  effect: AugmentEffect;
}

export type AugmentEffect =
  | { type: 'stat_boost'; stat: keyof HeroStats; value: number; isPercent: boolean }
  | { type: 'gate_boost'; value: number }
  | { type: 'xp_boost'; value: number }
  | { type: 'cooldown_reduction'; value: number }
  | { type: 'lifesteal'; value: number }
  | { type: 'conditional'; condition: string; effect: AugmentEffect }
  | { type: 'on_kill'; effect: string; value: number }
  | { type: 'aura'; effect: string; value: number };

export interface StatUpgrade {
  id: string;
  name: string;
  description: string;
  stat: keyof HeroStats | 'gateHp' | 'xpGain';
  value: number;
  isPercent: boolean;
}

export interface GameState {
  hero: HeroStats;
  heroLane: Lane; // Current lane of hero
  gate: GateStats;
  score: number;
  time: number; // milliseconds
  level: number;
  xp: number;
  xpToNextLevel: number;
  augments: Augment[];
  difficulty: DifficultyState;
  isPaused: boolean;
  isGameOver: boolean;
  killCount: Record<EnemyType, number>;
  wave: number; // Current wave number
}

export interface DifficultyState {
  hpMultiplier: number;
  spawnRateMultiplier: number;
  eliteChance: number;
  isBreakthroughReached: boolean; // 10-minute mark
}

export interface SessionStats {
  killsByType: Record<EnemyType, number>;
  timeSurvived: number;
  augmentsChosen: string[];
  causeOfDeath: 'gate_destroyed';
  finalScore: number;
  finalLevel: number;
}
