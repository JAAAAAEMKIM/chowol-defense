// Presentation/layout 상수.
// task-008 P3-d: domain SSoT 와 중복이거나 dead 였던 export 들 전량 제거.
//   - HERO_STATS / KNIGHT_STATS / ARCHER_STATS → `domain/constants/BalanceConstants.ts` HERO_CONFIGS
//   - GATE_STATS → `GATE`
//   - ENEMY_STATS → `ENEMY_BASE_STATS` 등
//   - SKILL_DATA → `domain/data/SkillData.ts`
//   - PROJECTILE_CONFIG → `HERO_ATTACK.rangedProjectileSpeed`
//   - WAVE_CONFIG → `CYCLE` (phase/cycle 단위)
//   - DIFFICULTY_SCALING → `SCALING`
//   - XP_CONFIG → `XP`
//   - MILESTONE_LEVELS → `domain/interfaces/types` 단일화
// 유지: GAME_CONFIG / LAYOUT / LANE_ORDER / LANE_HEIGHT / LANE_DIVIDER_Y / COLORS / SCORE_CONFIG / AUGMENT_PROBABILITIES.

export const AUGMENT_PROBABILITIES = {
  1: { silver: 0.7, gold: 0.25, platinum: 0.05 }, // Initial augment selection
  5: { silver: 0.5, gold: 0.3, platinum: 0.2 },
  10: { silver: 0.4, gold: 0.4, platinum: 0.2 },
  15: { silver: 0.3, gold: 0.4, platinum: 0.3 },
  20: { silver: 0.2, gold: 0.4, platinum: 0.4 },
  25: { silver: 0.2, gold: 0.4, platinum: 0.4 },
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

// LANES 는 domain BalanceConstants.LANE_Y 로 일원화됨 (2026-04-23 task-003)
const LANE_HEIGHT_PX = Math.floor(LAYOUT.GAME_AREA_PX / 3);   // ~141px per lane
const GAME_START = LAYOUT.GAME_AREA_START_Y;

export const LANE_ORDER: Lane[] = ['top', 'mid', 'bottom'];

// Lane heights for visual separation
export const LANE_HEIGHT = LANE_HEIGHT_PX; // 168px per lane
export const LANE_DIVIDER_Y = [
  GAME_START + LANE_HEIGHT_PX,     // 216 + 168 = 384
  GAME_START + LANE_HEIGHT_PX * 2, // 216 + 336 = 552
]; // Y positions of lane dividers

// task-008 P3-d: MILESTONE_LEVELS 는 `src/domain/interfaces/types.ts` 가 canonical.
//   여기서는 호환용 re-export 로 남겨 scene 쪽 import 가 일시적으로 깨지지 않게 한다.
export { MILESTONE_LEVELS } from '../domain/interfaces/types';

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
