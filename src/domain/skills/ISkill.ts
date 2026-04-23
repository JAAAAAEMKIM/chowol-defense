import type { Lane } from '../interfaces/types';
import type { GameEvent } from '../services/GameController';
import type { HeroModel } from '../models/HeroModel';
import type { EnemyModel } from '../models/EnemyModel';

export interface SkillContext {
  heroAtk: number;
  heroLane: Lane;
  heroX: number;
  hero: HeroModel;
  enemies: ReadonlyMap<string, { model: EnemyModel }>;
  damage: number;
  elapsedMs: number;
  heroRange: number;
  onKill: (model: EnemyModel, events: GameEvent[]) => void;
}

export interface SkillResult {
  events: GameEvent[];
  totalDamage: number;
}

export interface ISkill {
  readonly skillType: string;
  readonly effectKey: string;

  execute(context: SkillContext): SkillResult;
}
