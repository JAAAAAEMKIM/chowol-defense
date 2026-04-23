// Balance Constants - GDD Section 10 (Single Source of Truth)
// 이 파일의 모든 수치는 docs/GDD.md와 일치해야 합니다.

import type { HeroBaseStats, EnemyBaseStats, AttackType, StatUpgrade, AugmentTier } from '../interfaces/types';

// === 영웅 ===

export const HERO_CONFIGS: Record<string, { baseStats: HeroBaseStats; attackType: AttackType; aoeRadius?: number }> = {
  knight: {
    baseStats: {
      hp: 600, atk: 35, atkSpeed: 0.8,
      critChance: 0.10, critDamage: 1.5,
      def: 8, range: 180,
    },
    attackType: 'melee_aoe',
    aoeRadius: 50,
  },
  archer: {
    baseStats: {
      hp: 350, atk: 28, atkSpeed: 1.2,
      critChance: 0.15, critDamage: 2.0,
      def: 0, range: 550,  // 맵 중간까지 도달 (hero x=110, mid=640)
    },
    attackType: 'ranged_single',
  },
};

// === 적 (기본 4종) ===

export const ENEMY_BASE_STATS: Record<string, EnemyBaseStats> = {
  basic:  { hp: 50,  speed: 120, atk: 8,  atkRange: 80,  xp: 10, score: 10 },
  rush:   { hp: 30,  speed: 200, atk: 5,  atkRange: 60,  xp: 8,  score: 8  },
  tank:   { hp: 250, speed: 60,  atk: 18, atkRange: 100, xp: 25, score: 30 },
  split:  { hp: 80,  speed: 90,  atk: 10, atkRange: 70,  xp: 15, score: 15 },
  split_child: { hp: 25, speed: 100, atk: 4, atkRange: 60, xp: 5, score: 5 },
};

// === 적 (특수 5종) ===

export const SPECIAL_ENEMY_BASE_STATS: Record<string, EnemyBaseStats> = {
  shifter:   { hp: 70,  speed: 70, atk: 7,  atkRange: 75, xp: 15, score: 15 },
  berserker: { hp: 200, speed: 50, atk: 15, atkRange: 90, xp: 25, score: 25 },
  phantom:   { hp: 90,  speed: 60, atk: 8,  atkRange: 70, xp: 20, score: 20 },
  reflector: { hp: 60,  speed: 75, atk: 6,  atkRange: 70, xp: 20, score: 25 },
  tunneler:  { hp: 100, speed: 55, atk: 5,  atkRange: 60, xp: 30, score: 35 },
};

// === 적 (원거리 2종) — GDD §4.6 ===

export const RANGED_ENEMY_BASE_STATS: Record<string, EnemyBaseStats> = {
  archer:  { hp: 40, speed: 80, atk: 10, atkRange: 300, xp: 12, score: 12 },
  thrower: { hp: 60, speed: 70, atk: 18, atkRange: 350, xp: 20, score: 20 },
};

export const RANGED_ENEMY_MECHANICS = {
  archer:  { attackCooldown: 1500, projectileSpeed: 400 },
  thrower: { attackCooldown: 2000, projectileSpeed: 350 },
} as const;

export const RANGED_ENEMY_SCHEDULE: Record<string, { startCycle: number; startPhase: number }> = {
  archer:  { startCycle: 2, startPhase: 6 },
  thrower: { startCycle: 4, startPhase: 4 },
};

// === 특수 적 메카닉 상수 ===

export const SPECIAL_MECHANICS = {
  shifter: {
    laneShiftCooldown: 2000,    // ms
  },
  berserker: {
    berserkThreshold: 0.5,      // HP 50% 이하
    berserkSpeedMult: 2.0,
    berserkAtkMult: 1.5,
  },
  phantom: {
    cloneCooldown: 5000,        // ms
    cloneDuration: 3000,        // ms
    cloneHp: 1,
  },
  reflector: {
    reflectRatio: 1.0,          // 100% 반사
    reflectDuration: 3000,      // ms (1회성)
  },
  tunneler: {
    portalDistance: 300,         // px 이동 후 출구 생성
    portalHp: 50,
    portalDuration: Infinity,   // 영구 (직접 파괴 필요)
    portalTriggerRange: 50,     // px
    maxPortalPairs: 2,
  },
} as const;

// === 적 스케일링 ===

export const SCALING = {
  hpPerWave: 1.08,              // 8%/웨이브 복리
  atkPerWave: 1.04,             // 4%/웨이브 복리
  speedPerWave: 1.01,           // 1%/웨이브 복리
  speedCapMult: 1.3,            // 최대 130%
  xpPerWave: 0.03,              // 3%/웨이브 선형
} as const;

// === 엘리트 ===

export const ELITE = {
  hpMult: 2.0,
  atkMult: 1.5,
  speedMult: 1.1,
  xpMult: 2.0,
  scoreMult: 2.5,
  scale: 1.2,
  chanceBase: 0.05,
  chancePerWave: 0.015,
  chanceCap: 0.35,
  startWave: 4,                 // 개념적 웨이브 4부터
} as const;

// === 연속 스폰 (사이클/페이즈) ===

export const CYCLE = {
  phaseCount: 6,
  phaseDuration: 20000,         // ms (20초)
  cycleDuration: 120000,        // ms (2분)
  spawnIntervalBase: 1500,      // ms
  spawnIntervalDecay: 200,      // ms per cycle
  spawnIntervalMin: 500,        // ms
  phaseSpawnModifier: {
    1: 1.0, 2: 1.0, 3: 1.0,    // 기본/속도/내구
    4: 0.8,                      // 혼합
    5: 0.4,                      // 물량
    6: 0.25,                     // 폭발
  } as Record<number, number>,
  multiLaneChance: {
    5: { double: 0.2, triple: 0.0 },
    6: { double: 0.3, triple: 0.1 },
  } as Record<number, { double: number; triple: number }>,
} as const;

// 특수 적 등장 사이클
export const SPECIAL_ENEMY_SCHEDULE: Record<string, { startCycle: number; startPhase: number }> = {
  shifter:   { startCycle: 2, startPhase: 6 },
  berserker: { startCycle: 2, startPhase: 6 },
  phantom:   { startCycle: 3, startPhase: 5 },
  reflector: { startCycle: 4, startPhase: 4 },
  tunneler:  { startCycle: 5, startPhase: 4 },
};

// === 경험치 ===

export const XP = {
  base: 50,
  growth: 1.12,                 // xpToNext = floor(50 * 1.12^level)
} as const;

// === 레벨업 보상 ===

export const STAT_UPGRADES: StatUpgrade[] = [
  { id: 'atk_flat',     name: '공격력 증가',   description: 'ATK +8',           stat: 'atk',       value: 8,    isPercent: false },
  { id: 'atk_percent',  name: '공격력 강화',   description: 'ATK +12%',         stat: 'atk',       value: 0.12, isPercent: true  },
  { id: 'atk_speed',    name: '공격 속도',     description: 'AtkSpeed +0.15',   stat: 'atkSpeed',  value: 0.15, isPercent: false },
  { id: 'crit_chance',  name: '치명타 확률',   description: 'CritChance +5%',   stat: 'critChance', value: 0.05, isPercent: false },
  { id: 'crit_damage',  name: '치명타 피해',   description: 'CritDamage +25%',  stat: 'critDamage', value: 0.25, isPercent: false },
  { id: 'max_hp',       name: '체력 증가',     description: 'MaxHP +80',        stat: 'maxHp',     value: 80,   isPercent: false },
  { id: 'def',          name: '방어력',        description: 'DEF +5',           stat: 'def',       value: 5,    isPercent: false },
  { id: 'gate_hp',      name: '문 강화',       description: 'GateHP +200',      stat: 'gateHp',    value: 200,  isPercent: false },
  { id: 'xp_gain',      name: '경험치 증가',   description: 'XP 획득 +15%',     stat: 'xpGain',    value: 0.15, isPercent: true  },
  { id: 'range',        name: '사거리 증가',   description: 'Range +30px',      stat: 'range',     value: 30,   isPercent: false },
];

// === 증강 마일스톤 ===

export const AUGMENT_CONFIG = {
  maxSlots: 5,
  probabilities: {
    1:  { silver: 0.70, gold: 0.25, platinum: 0.05 },  // Initial augment selection
    5:  { silver: 0.80, gold: 0.20, platinum: 0.00 },
    10: { silver: 0.40, gold: 0.50, platinum: 0.10 },
    15: { silver: 0.10, gold: 0.50, platinum: 0.40 },
    20: { silver: 0.00, gold: 0.30, platinum: 0.70 },
    25: { silver: 0.00, gold: 0.00, platinum: 1.00 },
  } as Record<number, Record<AugmentTier, number>>,
} as const;

// === 게이트 ===

export const GATE = {
  hp: 2000,
  enemyAttackInterval: 1000,    // ms
  naturalRegen: 0,
} as const;

// === 점수 ===

export const SCORE = {
  eliteMultiplier: 2.5,
  timeWeightPhase1: 1,          // 0~10분
  timeWeightPhase2: 5,          // 10분+
  augmentBonus: { silver: 0.05, gold: 0.10, platinum: 0.20 } as Record<AugmentTier, number>,
  breakthroughBonus: 10000,
  breakthroughTime: 600000,     // 10분 (ms)
} as const;

// === 게임 레이아웃 ===

export const LAYOUT = {
  width: 1280,
  height: 720,
  heroXOffset: 60,
  wallX: 50,
  enemySpawnX: 1350,
  projectileSpeed: 400,
} as const;

// === 애니메이션 전역 — GDD §4.7 ===

export const ANIM = {
  fps: 10,
  msPerFrame: 100,                  // 1000 / fps
  defaultAnimFrames: 4,
} as const;

// === 영웅 공격 windup — 공속이 빨라지면 windup도 비례해서 짧아짐 ===

export const HERO_ATTACK = {
  windupRatio: 0.35,              // windup = 공격 간격 × 이 비율. 애니가 공속 따라 스케일.
  windupMinMs: 120,
  windupMaxMs: 500,
  rangedProjectileSpeed: 700,     // 신부 투사체 속도 (px/s)
  handOffsetY: -40,               // 영웅 발(lane center)에서 위로 — 손 높이 근사 (스폰)
  enemyBodyOffsetY: -40,          // 적 발(lane center)에서 위로 — 몸통 중앙 근사 (타겟/피격)
} as const;

// === 레인 Y (단일 진실 공급원) ===
// 레인 중앙(발이 놓이는) y. 실제 게임 로직(레인 이동 등)에서 사용한다.
export const LANE_Y = {
  top: 287,
  mid: 428,
  bottom: 569,
} as const;

// === 가상 서브라인 (시각 위치 분산용) ===
// 각 실 레인 내부에서 몹들이 시각적으로 뭉치지 않게 3개의 가상 라인에 분산 배치한다.
// 하단 기준 35% / 50% / 65% 위치. 게임 로직과 무관하게 오직 몹 bounding box 하단이
// 여기에 맞물리게 배치만 한다.
export const LANE_SUBLANES_Y: Record<'top' | 'mid' | 'bottom', readonly [number, number, number]> = {
  top:    [308, 287, 265],  // 35% / 50% / 65% from lane bottom
  mid:    [449, 428, 406],
  bottom: [590, 569, 547],
} as const;

// === 적 상태 시스템 — GDD §4.7 ===

export const ENEMY_STATE = {
  // attacked (피격 경직)
  staggerFrames: 4,                 // 기본 4f = 400ms
  staggerDurationMs: 400,           // staggerFrames × msPerFrame (cached)
  knockbackDistance: 20,            // px (게이트 반대방향)
  knockbackDurationMs: 100,         // ms (첫 1프레임, 선형 보간)

  // attacking (공격)
  attackAnimFrames: 4,              // 4f = 400ms windup (기본)
  attackWindupMs: 400,              // attackAnimFrames × msPerFrame (cached)
  meleeAttackCooldownMs: 1000,      // 전역 근접 쿨다운 (attack-to-attack)

  // dying (사망)
  dyingTotalDurationMs: 2000,       // despawn 까지 총 시간
  dyingAnimPhaseMs: 1000,           // 0~1000ms 애니 + 마지막 프레임 hold
  dyingBlinkPhaseMs: 1000,          // 1000~2000ms alpha flicker
  dyingBlinkFreqHz: 8,              // Hz, alpha toggle 주기
} as const;
