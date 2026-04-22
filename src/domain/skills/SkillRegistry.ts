import type { ISkill } from './ISkill';
import type { HeroType, SkillKey } from '../interfaces/types';
import type { SkillConfig } from '../../types/GameTypes';
import { getSkillsForHero } from '../../data/SkillData';
import { KnightQSkill } from './KnightQSkill';
import { KnightWSkill } from './KnightWSkill';
import { KnightESkill } from './KnightESkill';
import { KnightRSkill } from './KnightRSkill';
import { ArcherQSkill } from './ArcherQSkill';
import { ArcherWSkill } from './ArcherWSkill';
import { ArcherESkill } from './ArcherESkill';
import { ArcherRSkill } from './ArcherRSkill';

// =============================================
// Data-driven skill registry
// Adding a new hero: register skill classes + add data
// No switch statements, no hardcoded hero blocks
// =============================================

type SkillFactory = (config: SkillConfig) => ISkill;

const SKILL_FACTORIES: Record<string, Record<string, SkillFactory>> = {
  knight: {
    Q: (config) => new KnightQSkill(config.range),
    W: (config) => new KnightWSkill(config),
    E: () => new KnightESkill(),
    R: () => new KnightRSkill(),
  },
  archer: {
    Q: (config) => new ArcherQSkill(config.projectileCount),
    W: (config) => new ArcherWSkill(config),
    E: () => new ArcherESkill(),
    R: () => new ArcherRSkill(),
  },
};

// Cached skill instances (built lazily)
const SKILL_CACHE: Record<string, Record<string, ISkill>> = {};

/**
 * Register skill factories for a new hero type.
 * Call this to add a new hero without modifying this file.
 */
export function registerHeroSkills(heroType: string, factories: Record<string, SkillFactory>): void {
  SKILL_FACTORIES[heroType] = factories;
  // Invalidate cache for this hero
  delete SKILL_CACHE[heroType];
}

function buildSkillsForHero(heroType: HeroType): Record<SkillKey, ISkill> {
  const factories = SKILL_FACTORIES[heroType];
  if (!factories) {
    throw new Error(`No skill factories registered for hero type: ${heroType}`);
  }

  const data = getSkillsForHero(heroType);
  const skills: Partial<Record<SkillKey, ISkill>> = {};

  for (const key of Object.keys(factories) as SkillKey[]) {
    const factory = factories[key];
    const config = data[key];
    if (factory && config) {
      skills[key] = factory(config);
    }
  }

  return skills as Record<SkillKey, ISkill>;
}

export function getSkillStrategy(heroType: HeroType, key: SkillKey): ISkill {
  if (!SKILL_CACHE[heroType]) {
    SKILL_CACHE[heroType] = buildSkillsForHero(heroType);
  }
  return SKILL_CACHE[heroType][key];
}
