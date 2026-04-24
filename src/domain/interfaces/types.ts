// Domain Types - Phaser 의존성 없는 순수 타입 정의

// === 기본 타입 ===

export type Lane = 'top' | 'mid' | 'bottom';
export type HeroType = 'knight' | 'archer';
export type SkillKey = 'Q' | 'W' | 'E' | 'R';
export type AugmentTier = 'silver' | 'gold' | 'platinum';

export type BasicEnemyType = 'basic' | 'rush' | 'tank' | 'split' | 'split_child';
export type SpecialEnemyType = 'shifter' | 'berserker' | 'phantom' | 'reflector' | 'tunneler';
export type RangedEnemyType = 'archer' | 'thrower';
export type EnemyType = BasicEnemyType | SpecialEnemyType | RangedEnemyType;

// GDD §4.7: Enemy animation/behavior state machine
export type EnemyAnimState = 'walking' | 'attacking' | 'attacked' | 'dying';

export const LANES: readonly Lane[] = ['top', 'mid', 'bottom'] as const;
export const MILESTONE_LEVELS = [5, 10, 15, 20, 25] as const;

// === 위치/좌표 ===

export interface Position {
  x: number;
  y: number;
}

// === 영웅 스탯 ===

export interface HeroBaseStats {
  hp: number;
  atk: number;
  atkSpeed: number;
  critChance: number;
  critDamage: number;
  def: number;
  range: number;
}

export type AttackType = 'melee_aoe' | 'ranged_single';

export interface HeroConfig {
  heroType: HeroType;
  baseStats: HeroBaseStats;
  attackType: AttackType;
}

// === 적 스탯 ===

export interface EnemyBaseStats {
  hp: number;
  speed: number;
  atk: number;
  atkRange: number;
  xp: number;
  score: number;
}

// === 전투 결과 ===

export interface DamageResult {
  damage: number;
  isCrit: boolean;
  isExecute: boolean;
}

// === 스탯 업그레이드 ===

export interface StatUpgrade {
  id: string;
  name: string;
  description: string;
  stat: string;
  value: number;
  isPercent: boolean;
}

// === 상태 효과 ===

export type StatusEffectType = 'slow' | 'freeze' | 'burn' | 'berserk';

export interface StatusEffect {
  type: StatusEffectType;
  remainingMs: number;
  value: number; // slow ratio, burn dps, etc.
}

// === 버프 ===

export interface ActiveBuff {
  id: string;
  remainingMs: number;
  effects: BuffEffect[];
}

export interface BuffEffect {
  stat: string;
  value: number;
  isMultiplier: boolean; // true: multiply, false: add
}

// === 스킬 ===

export interface SkillConfig {
  id: number;
  name: string;
  description: string;
  damageMult: number;
  cooldown: number;
  skillType: string;
  // Optional fields
  duration?: number;
  atkSpeedBonus?: number;
  atkBonus?: number;
  healPercent?: number;
  projectileCount?: number;
  tickInterval?: number;
  range?: number;
}

// === 증강 ===

export interface Augment {
  id: string;
  name: string;
  description: string;
  tier: AugmentTier;
  effect: AugmentEffect;
}

// 증강 효과 discriminated union
export type AugmentEffect =
  | { type: 'stat_boost'; stat: string; value: number; isPercent: boolean; cooldownReduction?: number }
  | { type: 'xp_boost'; value: number }
  | { type: 'cooldown_reduction'; value: number }
  | { type: 'gate_boost'; value: number; damageReduction?: number }
  | { type: 'gate_reflect'; damage: number }
  | { type: 'gate_aura'; range: number; effect: string; value: number; interval?: number }
  | { type: 'gate_turret'; damage: number; interval: number; knockback?: boolean }
  | { type: 'gate_regen'; hpPerSec: number; shield?: number }
  | { type: 'projectile_multi'; count: number; damageRatio: number; spread?: number }
  | { type: 'projectile_pierce'; pierceCount: number; damageDecay: number }
  | { type: 'projectile_explosive'; radius: number; splashRatio: number }
  | { type: 'projectile_split'; splitCount: number; splitRatio: number }
  | { type: 'magic_chain'; chainCount: number; chainRatio: number; chance: number }
  | { type: 'magic_burn'; duration: number; dps: number; spreadable?: boolean }
  | { type: 'magic_periodic'; interval: number; effect: string; damage: number }
  | { type: 'aura'; effect: string; value: number; atkSpeedReduction?: number }
  | { type: 'secondary_melee'; count: number; damage: number; range: number; interval?: number }
  | { type: 'secondary_drone'; count: number; damage: number; interval: number }
  | { type: 'secondary_mirror'; damageRatio: number; atkSpeedRatio: number }
  | { type: 'on_kill'; effect: string; value: number; maxStack: number }
  | { type: 'conditional'; condition: string; effect: AugmentEffect };

// === 스폰 관련 ===

export interface SpawnCommand {
  lane: Lane;
  enemyType: EnemyType;
  isElite: boolean;
}

export type SeedEventType =
  | 'rush_swarm'
  | 'elite_squad'
  | 'tank_wall'
  | 'rush_berserker_combo'
  | 'berserker_pack'
  | 'elite_swarm'
  | 'portal_chaos'
  | 'all_elite'
  | 'elite_explosion';

// === 게임 상태 ===

export interface GameOverResult {
  finalScore: number;
  timeSurvivedMs: number;
  level: number;
  killCount: Record<EnemyType, number>;
  augments: Augment[];
  cause: 'gate_destroyed';
}

// === World snapshot 타입 (task-006 ADR-013) ===
// IWorld 가 UI 로 노출하는 읽기전용 스냅샷. UI 는 이 스냅샷만 읽고 절대 변이하지 않는다.

export interface HeroSnapshot {
  readonly heroType: HeroType;
  readonly hp: number;
  readonly maxHp: number;
  readonly atk: number;
  readonly atkSpeed: number;
  readonly critChance: number;
  readonly critDamage: number;
  readonly def: number;
  readonly range: number;
  readonly lane: Lane;
  readonly cooldowns: Readonly<Record<SkillKey, number>>;
}

export interface GateSnapshot {
  readonly hp: number;
  readonly maxHp: number;
  readonly isDestroyed: boolean;
}

export interface SessionSnapshot {
  readonly finalScore: number;
  readonly timeSurvivedMs: number;
  readonly finalLevel: number;
  readonly killsByType: Record<EnemyType, number>;
  readonly augmentsChosen: readonly string[];
  readonly causeOfDeath: 'gate_destroyed';
}
