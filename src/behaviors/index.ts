// behaviors/index.ts - Hero Behavior Factory
export type { HeroBehavior, AttackContext, SkillContext, BehaviorCallbacks, AttackTarget } from './HeroBehavior';
export { KnightBehavior } from './KnightBehavior';
export { ArcherBehavior } from './ArcherBehavior';

import type { HeroBehavior } from './HeroBehavior';
import { KnightBehavior } from './KnightBehavior';
import { ArcherBehavior } from './ArcherBehavior';

/**
 * Factory function to create hero behavior based on hero type
 */
export function createHeroBehavior(heroType: 'knight' | 'archer'): HeroBehavior {
  switch (heroType) {
    case 'knight':
      return new KnightBehavior();
    case 'archer':
      return new ArcherBehavior();
    default:
      throw new Error(`Unknown hero type: ${heroType}`);
  }
}
