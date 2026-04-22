import type { ISkill } from './ISkill';
import type { HeroType, SkillKey } from '../interfaces/types';
import { getSkillsForHero } from '../../data/SkillData';
import { KnightQSkill } from './KnightQSkill';
import { KnightWSkill } from './KnightWSkill';
import { KnightESkill } from './KnightESkill';
import { KnightRSkill } from './KnightRSkill';
import { ArcherQSkill } from './ArcherQSkill';
import { ArcherWSkill } from './ArcherWSkill';
import { ArcherESkill } from './ArcherESkill';
import { ArcherRSkill } from './ArcherRSkill';

function buildSkills(): Record<HeroType, Record<SkillKey, ISkill>> {
  const knightData = getSkillsForHero('knight');
  const archerData = getSkillsForHero('archer');

  return {
    knight: {
      Q: new KnightQSkill(knightData.Q.range),
      W: new KnightWSkill(knightData.W),
      E: new KnightESkill(),
      R: new KnightRSkill(),
    },
    archer: {
      Q: new ArcherQSkill(archerData.Q.projectileCount),
      W: new ArcherWSkill(archerData.W),
      E: new ArcherESkill(),
      R: new ArcherRSkill(),
    },
  };
}

const SKILLS = buildSkills();

export function getSkillStrategy(heroType: HeroType, key: SkillKey): ISkill {
  return SKILLS[heroType][key];
}
