// Game Types - TypeScript interfaces & discriminated unions

export type EnemyType = 'basic' | 'rush' | 'tank' | 'split';

// Hero types
export type HeroType = 'knight' | 'archer';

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

export type SkillType =
  | 'single'
  | 'gate_area'
  | 'lane_wide'
  | 'all_lanes_melee'  // Knight Q
  | 'self_buff'        // Knight W, Archer W
  | 'lane_pierce'      // Knight E
  | 'field_dot'        // Knight R
  | 'multi_shot'       // Archer Q
  | 'all_lanes_pierce' // Archer E
  | 'all_lanes_instant'; // Archer R

export interface SkillConfig {
  id: number;
  name: string;
  description?: string;
  damageMult: number;
  cooldown: number;
  skillType: SkillType;

  // Legacy properties
  slow?: number;
  slowDuration?: number;
  freezeDuration?: number;
  gateRange?: number; // For gate_area type

  // New skill properties
  range?: number;              // Knight Q melee range
  duration?: number;           // Buff/DoT duration
  atkSpeedBonus?: number;      // Attack speed buff
  atkBonus?: number;           // Attack damage buff
  healPercent?: number;        // Heal percentage
  tickInterval?: number;       // DoT tick interval
  projectileCount?: number;    // Multi-shot count
}

export interface HeroSkillConfig {
  Q: {
    name: string;
    description: string;
    damageMult: number;
    cooldown: number;
    type: string;
    count?: number;
    duration?: number;
    tickRate?: number;
  };
  W: {
    name: string;
    description: string;
    cooldown: number;
    type: string;
    duration: number;
    atkSpeedMult?: number;
  };
  E: {
    name: string;
    description: string;
    damageMult: number;
    cooldown: number;
    type: string;
  };
  R: {
    name: string;
    description: string;
    damageMult: number;
    cooldown: number;
    type: string;
    duration?: number;
    tickRate?: number;
  };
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
  // 기본 효과
  | { type: 'stat_boost'; stat: keyof HeroStats; value: number; isPercent: boolean; cooldownReduction?: number }
  | { type: 'gate_boost'; value: number; damageReduction?: number }
  | { type: 'xp_boost'; value: number }
  | { type: 'cooldown_reduction'; value: number }
  | { type: 'lifesteal'; value: number }
  | { type: 'conditional'; condition: string; effect: AugmentEffect }
  | { type: 'on_kill'; effect: string; value: number; maxStack?: number }
  | { type: 'aura'; effect: string; value: number; atkSpeedReduction?: number }

  // 투사체 변형
  | { type: 'projectile_multi'; count: number; damageRatio: number; spread?: number }
  | { type: 'projectile_pierce'; pierceCount: number; damageDecay: number }
  | { type: 'projectile_explosive'; radius: number; splashRatio: number }
  | { type: 'projectile_split'; splitCount: number; splitRatio: number }
  | { type: 'projectile_homing' }

  // 마법 효과
  | { type: 'magic_chain'; chainCount: number; chainRatio: number; chance?: number }
  | { type: 'magic_burn'; duration: number; dps: number; spreadable?: boolean }
  | { type: 'magic_periodic'; interval: number; effect: string; damage: number }

  // 보조무기
  | { type: 'secondary_orbital'; count: number; damage: number; radius: number }
  | { type: 'secondary_drone'; count: number; damage: number; interval: number }
  | { type: 'secondary_mirror'; damageRatio: number; atkSpeedRatio: number }
  | { type: 'secondary_melee'; count: number; damage: number; range: number; interval?: number }

  // 문 방어
  | { type: 'gate_reflect'; damage: number }
  | { type: 'gate_aura'; range: number; effect: string; value: number; interval?: number }
  | { type: 'gate_turret'; damage: number; interval: number; knockback?: boolean }
  | { type: 'gate_regen'; hpPerSec: number; shield?: number };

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
  selectedHeroType: HeroType; // Selected hero type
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
  skillCooldowns: Record<'Q' | 'W' | 'E' | 'R', number>; // Cooldown remaining in ms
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
