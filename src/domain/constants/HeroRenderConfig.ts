// Hero and Enemy rendering configuration - data-driven, no ternaries needed
// Adding a new hero: add an entry here, no presentation code changes required

export interface HeroRenderConfig {
  idleTexture: string;
  attackTexture: string;
  isRanged: boolean;
  projectileTexture?: string;
  scale: number;
  displayName: string;
}

export const HERO_RENDER_CONFIGS: Record<string, HeroRenderConfig> = {
  knight: {
    idleTexture: 'hero_idle',
    attackTexture: 'hero_attack',
    isRanged: false,
    scale: 0.75,
    displayName: 'Knight',
  },
  archer: {
    idleTexture: 'archer_idle',
    attackTexture: 'archer_shoot',
    isRanged: true,
    projectileTexture: 'arrow',
    scale: 0.75,
    displayName: 'Archer',
  },
};

export interface EnemyRenderConfig {
  runTexture: string;
  idleTexture: string;
  scale: number;
}

export const ENEMY_RENDER_CONFIGS: Record<string, EnemyRenderConfig> = {
  basic:      { runTexture: 'enemy_basic_run',  idleTexture: 'enemy_basic_idle',  scale: 1.575 },
  rush:       { runTexture: 'enemy_rush_run',   idleTexture: 'enemy_rush_idle',   scale: 1.575 },
  tank:       { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575 },
  split:      { runTexture: 'enemy_split_run',  idleTexture: 'enemy_split_idle',  scale: 1.575 },
  split_child: { runTexture: 'enemy_basic_run', idleTexture: 'enemy_basic_idle',  scale: 1.575 },
  shifter:    { runTexture: 'enemy_basic_run',  idleTexture: 'enemy_basic_idle',  scale: 1.575 },
  berserker:  { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575 },
  phantom:    { runTexture: 'enemy_split_run',  idleTexture: 'enemy_split_idle',  scale: 1.575 },
  reflector:  { runTexture: 'enemy_rush_run',   idleTexture: 'enemy_rush_idle',   scale: 1.575 },
  tunneler:   { runTexture: 'enemy_tank_run',   idleTexture: 'enemy_tank_idle',   scale: 1.575 },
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
