// Hero and Enemy rendering configuration - data-driven, no ternaries needed
// Adding a new hero: add an entry here, no presentation code changes required

export interface HeroRenderConfig {
  idleTexture: string;
  attackTexture: string;
  isRanged: boolean;
  projectileTexture?: string;
  scale: number;
  displayName: string;
  feetOriginY?: number;
}

export const HERO_RENDER_CONFIGS: Record<string, HeroRenderConfig> = {
  knight: {
    idleTexture: 'hero_idle',
    attackTexture: 'hero_attack',
    isRanged: false,
    scale: 0.75,
    displayName: 'Knight',
    feetOriginY: 0.75,
  },
  archer: {
    idleTexture: 'archer_idle',
    attackTexture: 'archer_shoot',
    isRanged: true,
    projectileTexture: 'arrow',
    scale: 0.75,
    displayName: 'Archer',
    feetOriginY: 0.75,
  },
};

export interface EnemyRenderConfig {
  runTexture: string;
  idleTexture: string;
  scale: number;
  feetOriginY?: number;
  /** Optional: animation keys for GDD §4.7 state machine (attack/attacked/death).
   *  When present the renderer switches animation per model.animState. */
  stateMachine?: {
    idleKey: string;
    walkKey: string;
    attackKey: string;
    attackedKey: string;
    deathKey: string;
  };
}

export const ENEMY_RENDER_CONFIGS: Record<string, EnemyRenderConfig> = {
  // LF2 Bandit sprites replace the old Red Pawn — exercises state machine (idle/walk/attack/attacked/death).
  basic: {
    runTexture: 'bandit_walk',
    idleTexture: 'bandit_idle',
    scale: 1.25,
    feetOriginY: 1.0,
    stateMachine: {
      idleKey: 'bandit_idle',
      walkKey: 'bandit_walk',
      attackKey: 'bandit_attack',
      attackedKey: 'bandit_attacked',
      deathKey: 'bandit_death',
    },
  },
  rush:       { runTexture: 'enemy_rush_run',   idleTexture: 'enemy_rush_idle',   scale: 1.575, feetOriginY: 0.75 },
  tank:       { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575, feetOriginY: 0.75 },
  split:      { runTexture: 'enemy_split_run',  idleTexture: 'enemy_split_idle',  scale: 1.575, feetOriginY: 0.75 },
  split_child: { runTexture: 'enemy_basic_run', idleTexture: 'enemy_basic_idle',  scale: 1.575, feetOriginY: 0.75 },
  shifter:    { runTexture: 'enemy_basic_run',  idleTexture: 'enemy_basic_idle',  scale: 1.575, feetOriginY: 0.75 },
  berserker:  { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575, feetOriginY: 0.75 },
  phantom:    { runTexture: 'enemy_split_run',  idleTexture: 'enemy_split_idle',  scale: 1.575, feetOriginY: 0.75 },
  reflector:  { runTexture: 'enemy_rush_run',   idleTexture: 'enemy_rush_idle',   scale: 1.575, feetOriginY: 0.75 },
  tunneler:   { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575, feetOriginY: 0.75 },
  archer:     { runTexture: 'enemy_rush_run',   idleTexture: 'enemy_rush_idle',   scale: 1.575, feetOriginY: 0.75 },
  thrower:    { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575, feetOriginY: 0.75 },
};

/**
 * Get hero render config with fallback to knight defaults.
 */
export function getHeroRenderConfig(heroType: string): HeroRenderConfig {
  return HERO_RENDER_CONFIGS[heroType] ?? HERO_RENDER_CONFIGS['knight'];
}

/**
 * Get enemy render config with fallback to basic defaults.
 */
export function getEnemyRenderConfig(enemyType: string): EnemyRenderConfig {
  return ENEMY_RENDER_CONFIGS[enemyType] ?? ENEMY_RENDER_CONFIGS['basic'];
}
