// DataManager - JSON 기반 밸런스 데이터 로더
// 기본값은 Constants.ts에서 가져오고, JSON 로드 후 덮어씀

import {
  KNIGHT_STATS,
  ARCHER_STATS,
  ENEMY_STATS,
  GAME_CONFIG,
  GATE_STATS,
  DIFFICULTY_SCALING,
  SCORE_CONFIG,
  XP_CONFIG,
  PROJECTILE_CONFIG,
  WAVE_CONFIG,
} from '../config/Constants';

// 타입 정의
export interface HeroBaseStats {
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
  baseStats: HeroBaseStats;
  sprites: {
    idle: string;
    attack: string;
  };
}

export interface EnemyBaseStats {
  hp: number;
  speed: number;
  atk: number;
  attackRange: number;
}

export interface EnemyData {
  id: string;
  name: string;
  baseStats: EnemyBaseStats;
  rewards: {
    xp: number;
    score: number;
  };
  special?: {
    childrenCount?: number;
  };
}

export interface SkillData {
  id: number;
  key: string;
  name: string;
  description: string;
  baseDamageMultiplier: number;
  baseCooldown: number;
  type: string;
  duration?: number;
  tickInterval?: number;
  projectileCount?: number;
  shotCount?: number;
  shotInterval?: number;
  maxTargets?: number;
}

export interface WaveTemplate {
  composition: Record<string, number>;
  countRange: {
    min: number;
    max: number;
  };
}

export interface GameData {
  heroes: Record<string, HeroData>;
  enemies: Record<string, EnemyData>;
  skills: Record<string, Record<string, SkillData>>;
  waves: {
    settings: {
      waveDuration: number;
      spawnInterval: { min: number; max: number };
    };
    templates: Record<string, WaveTemplate>;
  };
  game: {
    screen: { width: number; height: number };
    gate: { baseHp: number };
    difficulty: {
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
    };
    scoring: Record<string, number>;
    leveling: { baseXpToLevel: number; xpScalePerLevel: number };
    projectile: { speed: number; trailLength: number };
  };
}

class DataManager {
  private static instance: DataManager;
  private loaded = false;
  private data: GameData;

  private constructor() {
    // 기본값으로 초기화 (Constants.ts에서)
    this.data = this.getDefaultData();
  }

  static getInstance(): DataManager {
    if (!DataManager.instance) {
      DataManager.instance = new DataManager();
    }
    return DataManager.instance;
  }

  /**
   * JSON 파일들 로드 (BootScene에서 호출)
   */
  async loadAll(): Promise<void> {
    if (this.loaded) return;

    try {
      const [heroes, enemies, skills, waves, game] = await Promise.all([
        this.loadJson<Record<string, HeroData>>('/data/heroes.json'),
        this.loadJson<Record<string, EnemyData>>('/data/enemies.json'),
        this.loadJson<Record<string, Record<string, SkillData>>>('/data/skills.json'),
        this.loadJson('/data/waves.json'),
        this.loadJson('/data/game.json'),
      ]);

      // _comment 필드 제거
      delete (heroes as Record<string, unknown>)['_comment'];
      delete (enemies as Record<string, unknown>)['_comment'];
      delete (skills as Record<string, unknown>)['_comment'];

      this.data.heroes = heroes;
      this.data.enemies = enemies;
      this.data.skills = skills;
      this.data.waves = waves as GameData['waves'];
      this.data.game = game as GameData['game'];

      this.loaded = true;
      console.log('[DataManager] All balance data loaded from JSON');
    } catch (error) {
      console.warn('[DataManager] Failed to load JSON, using defaults:', error);
    }
  }

  private async loadJson<T>(path: string): Promise<T> {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Failed to load ${path}`);
    }
    return response.json();
  }

  private getDefaultData(): GameData {
    return {
      heroes: {
        knight: {
          id: 'knight',
          name: '초월의 기사',
          description: '근접 범위 공격',
          attackType: 'melee_aoe',
          baseStats: {
            hp: KNIGHT_STATS.HP,
            atk: KNIGHT_STATS.ATK,
            atkSpeed: KNIGHT_STATS.ATK_SPEED,
            critChance: KNIGHT_STATS.CRIT_CHANCE,
            critDamage: KNIGHT_STATS.CRIT_DAMAGE,
            def: KNIGHT_STATS.DEF,
            range: KNIGHT_STATS.RANGE,
          },
          sprites: { idle: 'hero_idle', attack: 'hero_attack' },
        },
        archer: {
          id: 'archer',
          name: '차원의 궁수',
          description: '원거리 단일 공격',
          attackType: 'ranged_single',
          baseStats: {
            hp: ARCHER_STATS.HP,
            atk: ARCHER_STATS.ATK,
            atkSpeed: ARCHER_STATS.ATK_SPEED,
            critChance: ARCHER_STATS.CRIT_CHANCE,
            critDamage: ARCHER_STATS.CRIT_DAMAGE,
            def: ARCHER_STATS.DEF,
            range: ARCHER_STATS.RANGE,
          },
          sprites: { idle: 'archer_idle', attack: 'archer_shoot' },
        },
      },
      enemies: {
        basic: {
          id: 'basic',
          name: '기본 몹',
          baseStats: {
            hp: ENEMY_STATS.BASIC.HP,
            speed: ENEMY_STATS.BASIC.SPEED,
            atk: ENEMY_STATS.BASIC.ATK,
            attackRange: ENEMY_STATS.BASIC.ATTACK_RANGE,
          },
          rewards: { xp: ENEMY_STATS.BASIC.XP, score: ENEMY_STATS.BASIC.SCORE },
        },
        rush: {
          id: 'rush',
          name: '돌격 몹',
          baseStats: {
            hp: ENEMY_STATS.RUSH.HP,
            speed: ENEMY_STATS.RUSH.SPEED,
            atk: ENEMY_STATS.RUSH.ATK,
            attackRange: ENEMY_STATS.RUSH.ATTACK_RANGE,
          },
          rewards: { xp: ENEMY_STATS.RUSH.XP, score: ENEMY_STATS.RUSH.SCORE },
        },
        tank: {
          id: 'tank',
          name: '탱크 몹',
          baseStats: {
            hp: ENEMY_STATS.TANK.HP,
            speed: ENEMY_STATS.TANK.SPEED,
            atk: ENEMY_STATS.TANK.ATK,
            attackRange: ENEMY_STATS.TANK.ATTACK_RANGE,
          },
          rewards: { xp: ENEMY_STATS.TANK.XP, score: ENEMY_STATS.TANK.SCORE },
        },
        split: {
          id: 'split',
          name: '분열 몹',
          baseStats: {
            hp: ENEMY_STATS.SPLIT.HP,
            speed: ENEMY_STATS.SPLIT.SPEED,
            atk: ENEMY_STATS.SPLIT.ATK,
            attackRange: ENEMY_STATS.SPLIT.ATTACK_RANGE,
          },
          rewards: { xp: ENEMY_STATS.SPLIT.XP, score: ENEMY_STATS.SPLIT.SCORE },
          special: { childrenCount: ENEMY_STATS.SPLIT.CHILDREN },
        },
      },
      skills: {}, // 스킬은 기존 SkillData.ts 사용
      waves: {
        settings: {
          waveDuration: WAVE_CONFIG.DURATION,
          spawnInterval: { min: 800, max: 1500 },
        },
        templates: {},
      },
      game: {
        screen: { width: GAME_CONFIG.WIDTH, height: GAME_CONFIG.HEIGHT },
        gate: { baseHp: GATE_STATS.HP },
        difficulty: {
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
        },
        scoring: {
          eliteMultiplier: SCORE_CONFIG.ELITE_MULTIPLIER,
          breakthroughBonus: SCORE_CONFIG.BREAKTHROUGH_BONUS,
        },
        leveling: {
          baseXpToLevel: XP_CONFIG.BASE_XP_TO_LEVEL,
          xpScalePerLevel: XP_CONFIG.XP_SCALE_PER_LEVEL,
        },
        projectile: {
          speed: PROJECTILE_CONFIG.SPEED,
          trailLength: PROJECTILE_CONFIG.TRAIL_LENGTH,
        },
      },
    };
  }

  // ========== Getters ==========

  getHero(id: 'knight' | 'archer'): HeroData {
    return this.data.heroes[id];
  }

  getHeroStats(id: 'knight' | 'archer'): HeroBaseStats {
    return this.data.heroes[id].baseStats;
  }

  getEnemy(id: string): EnemyData | undefined {
    return this.data.enemies[id];
  }

  getEnemyStats(id: string): EnemyBaseStats | undefined {
    return this.data.enemies[id]?.baseStats;
  }

  getSkill(heroType: 'knight' | 'archer', key: string): SkillData | undefined {
    return this.data.skills[heroType]?.[key];
  }

  getWaveSettings() {
    return this.data.waves.settings;
  }

  getWaveTemplate(wave: number): WaveTemplate | undefined {
    if (wave <= 5) return this.data.waves.templates['early'];
    if (wave <= 10) return this.data.waves.templates['mid'];
    return this.data.waves.templates['late'];
  }

  getGameConfig() {
    return this.data.game;
  }

  getDifficulty() {
    return this.data.game.difficulty;
  }

  getGateHp(): number {
    return this.data.game.gate.baseHp;
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  // 개발용: 런타임에 JSON 리로드
  async reload(): Promise<void> {
    this.loaded = false;
    await this.loadAll();
  }
}

export const dataManager = DataManager.getInstance();
