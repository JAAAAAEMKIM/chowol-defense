// IGameDataSource - 게임 데이터 소스 인터페이스
// 구현체: MemoryDataSource, JsonDataSource, ServerDataSource 등

import type { EnemyType } from '../types/GameTypes';

export interface HeroStats {
  hp: number;
  atk: number;
  atkSpeed: number;
  critChance: number;
  critDamage: number;
  def: number;
  range: number;
}

export interface HeroData {
  id: string;
  name: string;
  description: string;
  attackType: 'melee_aoe' | 'ranged_single';
  baseStats: HeroStats;
  sprites: {
    idle: string;
    attack: string;
  };
}

export interface EnemyStats {
  hp: number;
  speed: number;
  atk: number;
  attackRange: number;
  xp: number;
  score: number;
  children?: number;
}

export interface SkillData {
  id: number;
  name: string;
  damageMult: number;
  cooldown: number;
  type: string;
  duration?: number;
  tickInterval?: number;
  slow?: number;
  slowDuration?: number;
  freezeDuration?: number;
  gateRange?: number;
}

export interface GateStats {
  hp: number;
}

export interface DifficultyConfig {
  phase1: {
    duration: number;
    hpScalePerMinute: number;
    spawnRateScale: number;
    eliteChance: number;
  };
  phase2: {
    hpScalePerMinute: number;
    spawnRateScale: number;
    eliteChanceMin: number;
    eliteChanceMax: number;
  };
}

export interface GameConfig {
  width: number;
  height: number;
  heroXPosition: number;
  gateXPosition: number;
  enemySpawnX: number;
}

export interface XPConfig {
  baseXpToLevel: number;
  xpScalePerLevel: number;
}

export interface WaveConfig {
  duration: number;
}

export interface ProjectileConfig {
  speed: number;
  trailLength: number;
}

/**
 * 게임 데이터 소스 인터페이스
 * 모든 밸런스/설정 데이터 접근은 이 인터페이스를 통해 이루어짐
 */
export interface IGameDataSource {
  // 초기화 (비동기 로드가 필요한 경우)
  initialize(): Promise<void>;
  isReady(): boolean;

  // 영웅 데이터
  getHeroData(type: 'knight' | 'archer'): HeroData;
  getHeroStats(type: 'knight' | 'archer'): HeroStats;

  // 적 데이터
  getEnemyStats(type: EnemyType): EnemyStats;

  // 스킬 데이터
  getSkillData(heroType: 'knight' | 'archer', key: 'q' | 'w' | 'e' | 'r'): SkillData;

  // 게이트 데이터
  getGateStats(): GateStats;

  // 설정 데이터
  getDifficultyConfig(): DifficultyConfig;
  getGameConfig(): GameConfig;
  getXPConfig(): XPConfig;
  getWaveConfig(): WaveConfig;
  getProjectileConfig(): ProjectileConfig;
}
