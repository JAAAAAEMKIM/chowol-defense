// MemoryDataSource - Constants.ts 기반 메모리 데이터 소스
// 빌드 타임에 확정되는 상수 기반, 타입 안전성 보장

import type { EnemyType } from '../types/GameTypes';
import type {
  IGameDataSource,
  HeroData,
  HeroStats,
  EnemyStats,
  SkillData,
  GateStats,
  DifficultyConfig,
  GameConfig,
  XPConfig,
  WaveConfig,
  ProjectileConfig,
} from './IGameDataSource';

import {
  KNIGHT_STATS,
  ARCHER_STATS,
  ENEMY_STATS,
  GATE_STATS,
  DIFFICULTY_SCALING,
  GAME_CONFIG,
  XP_CONFIG,
  WAVE_CONFIG,
  PROJECTILE_CONFIG,
} from '../config/Constants';

import { getSkillsForHero } from '../domain/data/SkillData';

export class MemoryDataSource implements IGameDataSource {
  private ready = true;

  async initialize(): Promise<void> {
    // 메모리 기반이므로 즉시 준비 완료
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  getHeroData(type: 'knight' | 'archer'): HeroData {
    const stats = type === 'knight' ? KNIGHT_STATS : ARCHER_STATS;
    return {
      id: type,
      name: type === 'knight' ? '초월의 기사' : '차원의 궁수',
      description: type === 'knight' ? '근접 범위 공격' : '원거리 단일 공격',
      attackType: type === 'knight' ? 'melee_aoe' : 'ranged_single',
      baseStats: {
        hp: stats.HP,
        atk: stats.ATK,
        atkSpeed: stats.ATK_SPEED,
        critChance: stats.CRIT_CHANCE,
        critDamage: stats.CRIT_DAMAGE,
        def: stats.DEF,
        range: stats.RANGE,
      },
      sprites: {
        idle: type === 'knight' ? 'hero_idle' : 'archer_idle',
        attack: type === 'knight' ? 'hero_attack' : 'archer_shoot',
      },
    };
  }

  getHeroStats(type: 'knight' | 'archer'): HeroStats {
    return this.getHeroData(type).baseStats;
  }

  getEnemyStats(type: EnemyType): EnemyStats {
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];
    return {
      hp: stats.HP,
      speed: stats.SPEED,
      atk: stats.ATK,
      attackRange: stats.ATTACK_RANGE,
      xp: stats.XP,
      score: stats.SCORE,
      children: 'CHILDREN' in stats ? stats.CHILDREN : undefined,
    };
  }

  getSkillData(heroType: 'knight' | 'archer', key: 'q' | 'w' | 'e' | 'r'): SkillData {
    const skills = getSkillsForHero(heroType);
    const skillKey = key.toUpperCase() as 'Q' | 'W' | 'E' | 'R';
    const skill = skills[skillKey];
    return {
      id: skill.id,
      name: skill.name,
      damageMult: skill.damageMult,
      cooldown: skill.cooldown,
      type: skill.skillType,
      duration: skill.duration,
      tickInterval: skill.tickInterval,
      slow: skill.slow,
      slowDuration: skill.slowDuration,
      freezeDuration: skill.freezeDuration,
      gateRange: skill.gateRange,
    };
  }

  getGateStats(): GateStats {
    return {
      hp: GATE_STATS.HP,
    };
  }

  getDifficultyConfig(): DifficultyConfig {
    return {
      phase1: {
        duration: DIFFICULTY_SCALING.PHASE_1.DURATION,
        hpScalePerMinute: DIFFICULTY_SCALING.PHASE_1.HP_SCALE_PER_MINUTE,
        spawnRateScale: DIFFICULTY_SCALING.PHASE_1.SPAWN_RATE_SCALE,
        eliteChance: DIFFICULTY_SCALING.PHASE_1.ELITE_CHANCE,
      },
      phase2: {
        hpScalePerMinute: DIFFICULTY_SCALING.PHASE_2.HP_SCALE_PER_MINUTE,
        spawnRateScale: DIFFICULTY_SCALING.PHASE_2.SPAWN_RATE_SCALE,
        eliteChanceMin: DIFFICULTY_SCALING.PHASE_2.ELITE_CHANCE_MIN,
        eliteChanceMax: DIFFICULTY_SCALING.PHASE_2.ELITE_CHANCE_MAX,
      },
    };
  }

  getGameConfig(): GameConfig {
    return {
      width: GAME_CONFIG.WIDTH,
      height: GAME_CONFIG.HEIGHT,
      heroXPosition: GAME_CONFIG.HERO_X_POSITION,
      gateXPosition: GAME_CONFIG.GATE_X_POSITION,
      enemySpawnX: GAME_CONFIG.ENEMY_SPAWN_X,
    };
  }

  getXPConfig(): XPConfig {
    return {
      baseXpToLevel: XP_CONFIG.BASE_XP_TO_LEVEL,
      xpScalePerLevel: XP_CONFIG.XP_SCALE_PER_LEVEL,
    };
  }

  getWaveConfig(): WaveConfig {
    return {
      duration: WAVE_CONFIG.DURATION,
    };
  }

  getProjectileConfig(): ProjectileConfig {
    return {
      speed: PROJECTILE_CONFIG.SPEED,
      trailLength: PROJECTILE_CONFIG.TRAIL_LENGTH,
    };
  }
}
