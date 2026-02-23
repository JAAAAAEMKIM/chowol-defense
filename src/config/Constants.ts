// Game Constants - All balance values in one place

export const HERO_STATS = {
  HP: 500,
  ATK: 20,
  ATK_SPEED: 1.0, // attacks per second
  CRIT_CHANCE: 0.05,
  CRIT_DAMAGE: 1.5,
  DEF: 0,
  RANGE: 200, // pixels
} as const;

export const KNIGHT_STATS = {
  HP: 600,
  ATK: 40, // 근접이므로 공격력 높음 (Archer: 30)
  ATK_SPEED: 0.8,
  CRIT_CHANCE: 0.1,
  CRIT_DAMAGE: 1.5,
  DEF: 10,
  RANGE: 200, // 근접 범위 공격 사거리 (기존 100 → 200)
} as const;

export const ARCHER_STATS = {
  HP: 400,
  ATK: 30,
  ATK_SPEED: 1.2,
  CRIT_CHANCE: 0.15,
  CRIT_DAMAGE: 2.0,
  DEF: 0,
  RANGE: 300,
} as const;

// HERO DEATH CONDITION:
// - Hero is INVINCIBLE in MVP (cannot die)
// - Enemies that pass hero damage the GATE only
// - Game ends ONLY when Gate HP reaches 0
// - Hero HP bar is for visual feedback only (no actual HP loss in MVP)

export const GATE_STATS = {
  HP: 2000,
} as const;

export const ENEMY_STATS = {
  BASIC: { HP: 60, SPEED: 80, ATK: 8, ATTACK_RANGE: 80, XP: 10, SCORE: 10 },
  RUSH: { HP: 40, SPEED: 160, ATK: 6, ATTACK_RANGE: 60, XP: 8, SCORE: 8 },
  TANK: { HP: 300, SPEED: 40, ATK: 20, ATTACK_RANGE: 100, XP: 25, SCORE: 30 },
  SPLIT: { HP: 100, SPEED: 70, ATK: 10, ATTACK_RANGE: 70, CHILDREN: 2, XP: 15, SCORE: 15 },
} as const;

export const SKILL_DATA = {
  SKILL_1: {
    NAME: '초월의 일격',
    DAMAGE_MULT: 2.0, // 단일 대상 2배 데미지
    COOLDOWN: 5000,
    TYPE: 'single', // 단일 타격
  },
  SKILL_2: {
    NAME: '균열 폭발',
    DAMAGE_MULT: 1.2, // 범위 1.2배 데미지
    COOLDOWN: 10000,
    SLOW: 0.5,
    SLOW_DURATION: 2000,
    TYPE: 'gate_area', // 게이트 앞 세로 범위 (3레인)
    GATE_RANGE: 300, // 게이트로부터 300px 이내
  },
  SKILL_3: {
    NAME: '차원 붕괴',
    DAMAGE_MULT: 1.5, // 레인 전체 1.5배 데미지
    COOLDOWN: 20000,
    FREEZE_DURATION: 2000,
    TYPE: 'lane_wide', // 현재 레인 전체
  },
  SKILL_4: {
    NAME: '초월의 분노',
    DAMAGE_MULT: 0.5, // 필드 전체 틱당 0.5배 데미지
    COOLDOWN: 30000,
    DURATION: 3000, // 3초간 지속
    TICK_INTERVAL: 500, // 0.5초마다 틱
    TYPE: 'field_dot', // 필드 전체 지속 피해
  },
} as const;

export const PROJECTILE_CONFIG = {
  SPEED: 400, // pixels per second (느리게)
  TRAIL_LENGTH: 5, // 잔상 개수
} as const;

export const WAVE_CONFIG = {
  DURATION: 15000, // 15 seconds per wave
} as const;

export const MILESTONE_LEVELS = [5, 10, 15, 20, 25] as const;

export const AUGMENT_PROBABILITIES = {
  1: { silver: 0.7, gold: 0.25, platinum: 0.05 }, // Initial augment selection
  5: { silver: 0.5, gold: 0.3, platinum: 0.2 },
  10: { silver: 0.4, gold: 0.4, platinum: 0.2 },
  15: { silver: 0.3, gold: 0.4, platinum: 0.3 },
  20: { silver: 0.2, gold: 0.4, platinum: 0.4 },
  25: { silver: 0.2, gold: 0.4, platinum: 0.4 },
} as const;

export const DIFFICULTY_SCALING = {
  // 0-10 minutes
  PHASE_1: {
    HP_SCALE_PER_MINUTE: 0.1, // +10% per minute
    SPAWN_RATE_SCALE: 0.05, // +5% per minute
    ELITE_CHANCE: 0.1,
    DURATION: 600000, // 10 minutes in ms
  },
  // 10+ minutes (breakthrough)
  PHASE_2: {
    HP_SCALE_PER_MINUTE: 0.25, // +25% per minute
    SPAWN_RATE_SCALE: 0.15, // +15% per minute
    ELITE_CHANCE_MIN: 0.35,
    ELITE_CHANCE_MAX: 0.6,
  },
} as const;

export const SCORE_CONFIG = {
  ELITE_MULTIPLIER: 2.5,
  TIME_WEIGHT_PHASE_1: 1,
  TIME_WEIGHT_PHASE_2: 5,
  AUGMENT_BONUS: {
    silver: 0.05,
    gold: 0.10,
    platinum: 0.20,
  },
  BREAKTHROUGH_BONUS: 10000,
} as const;

export const XP_CONFIG = {
  BASE_XP_TO_LEVEL: 100,
  XP_SCALE_PER_LEVEL: 1.15, // Each level requires 15% more XP
} as const;

export const GAME_CONFIG = {
  WIDTH: 1280,
  HEIGHT: 720,
  ASPECT_RATIO: 16 / 9,
  HERO_X_POSITION: 0.15, // 15% from left
  GATE_X_POSITION: 0.03, // 3% from left (wall spans full height)
  ENEMY_SPAWN_X: 1.05, // 5% off right edge
  MIN_TOUCH_TARGET: 44, // pixels
} as const;

// Layout: 30% UI area (top), 70% game area (bottom), 80px bottom UI bar
export const LAYOUT = {
  UI_AREA_HEIGHT: 0.30, // 30% for UI/background at top
  GAME_AREA_HEIGHT: 0.70, // 70% for game (lanes, hero, enemies)
  UI_AREA_PX: Math.floor(720 * 0.30), // 216px
  GAME_AREA_PX: Math.floor(720 * 0.70) - 80, // 424px (504 - 80 for bottom bar)
  GAME_AREA_START_Y: Math.floor(720 * 0.30), // 216px - where game area starts
  BOTTOM_UI_HEIGHT: 80, // Bottom UI bar height
  BOTTOM_UI_START_Y: 720 - 80, // 640px - where bottom UI starts
} as const;

// Lane System (within game area - bottom 70%)
export type Lane = 'top' | 'mid' | 'bottom';

// Game area: 216-720px (504px total), 3 lanes = 168px each
const LANE_HEIGHT_PX = Math.floor(LAYOUT.GAME_AREA_PX / 3); // 168px per lane
const GAME_START = LAYOUT.GAME_AREA_START_Y;

export const LANES: Record<Lane, { y: number; index: number }> = {
  top: { y: GAME_START + LANE_HEIGHT_PX * 0.5, index: 0 },      // 216 + 84 = 300
  mid: { y: GAME_START + LANE_HEIGHT_PX * 1.5, index: 1 },      // 216 + 252 = 468
  bottom: { y: GAME_START + LANE_HEIGHT_PX * 2.5, index: 2 },   // 216 + 420 = 636
} as const;

export const LANE_ORDER: Lane[] = ['top', 'mid', 'bottom'];

// Lane heights for visual separation
export const LANE_HEIGHT = LANE_HEIGHT_PX; // 168px per lane
export const LANE_DIVIDER_Y = [
  GAME_START + LANE_HEIGHT_PX,     // 216 + 168 = 384
  GAME_START + LANE_HEIGHT_PX * 2, // 216 + 336 = 552
]; // Y positions of lane dividers

export const COLORS = {
  HERO: 0x4a90d9,
  GATE: 0x9b59b6,
  ENEMY_BASIC: 0xe74c3c,
  ENEMY_RUSH: 0xf39c12,
  ENEMY_TANK: 0x8b4513,
  ENEMY_SPLIT: 0x2ecc71,
  ELITE_TINT: 0xffd700,
  DAMAGE_NORMAL: 0xffffff,
  DAMAGE_CRIT: 0xffff00,
  HEALTH_BAR_BG: 0x333333,
  HEALTH_BAR_HERO: 0x2ecc71,
  HEALTH_BAR_GATE: 0x9b59b6,
  HEALTH_BAR_ENEMY: 0xe74c3c,
} as const;
