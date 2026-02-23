// DataManager - 게임 데이터 접근 통합 관리자
// DataSource를 주입받아 느슨한 결합 유지
// 현재: MemoryDataSource (Constants.ts 기반)
// 미래: JsonDataSource, ServerDataSource 등 교체 가능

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
} from '../data/IGameDataSource';
import { MemoryDataSource } from '../data/MemoryDataSource';

class DataManager {
  private static instance: DataManager;
  private dataSource: IGameDataSource;

  private constructor() {
    // 기본 데이터 소스: MemoryDataSource (Constants.ts 기반)
    this.dataSource = new MemoryDataSource();
  }

  static getInstance(): DataManager {
    if (!DataManager.instance) {
      DataManager.instance = new DataManager();
    }
    return DataManager.instance;
  }

  /**
   * 데이터 소스 교체 (테스트, 서버 연동 등)
   */
  setDataSource(dataSource: IGameDataSource): void {
    this.dataSource = dataSource;
    console.log('[DataManager] DataSource changed');
  }

  /**
   * 데이터 소스 초기화 (비동기 로드가 필요한 경우)
   */
  async initialize(): Promise<void> {
    await this.dataSource.initialize();
    console.log('[DataManager] Initialized');
  }

  isReady(): boolean {
    return this.dataSource.isReady();
  }

  // ========== Hero Data ==========

  getHeroData(type: 'knight' | 'archer'): HeroData {
    return this.dataSource.getHeroData(type);
  }

  getHeroStats(type: 'knight' | 'archer'): HeroStats {
    return this.dataSource.getHeroStats(type);
  }

  // ========== Enemy Data ==========

  getEnemyStats(type: EnemyType): EnemyStats {
    return this.dataSource.getEnemyStats(type);
  }

  // ========== Skill Data ==========

  getSkillData(heroType: 'knight' | 'archer', key: 'q' | 'w' | 'e' | 'r'): SkillData {
    return this.dataSource.getSkillData(heroType, key);
  }

  // ========== Gate Data ==========

  getGateStats(): GateStats {
    return this.dataSource.getGateStats();
  }

  // ========== Config Data ==========

  getDifficultyConfig(): DifficultyConfig {
    return this.dataSource.getDifficultyConfig();
  }

  getGameConfig(): GameConfig {
    return this.dataSource.getGameConfig();
  }

  getXPConfig(): XPConfig {
    return this.dataSource.getXPConfig();
  }

  getWaveConfig(): WaveConfig {
    return this.dataSource.getWaveConfig();
  }

  getProjectileConfig(): ProjectileConfig {
    return this.dataSource.getProjectileConfig();
  }
}

export const dataManager = DataManager.getInstance();

// 타입 re-export
export type {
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
};
