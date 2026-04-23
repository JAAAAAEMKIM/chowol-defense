import type { HeroModel } from '../../models/HeroModel';
import type { GateModel } from '../../models/GateModel';
import type { LaneManager } from '../LaneManager';
import type { GameEvent } from '../GameController';
import type { AugmentEffectProcessor } from '../AugmentEffectProcessor';
import type { CombatCalculator } from '../CombatCalculator';
import type { EnemyFactory } from '../EnemyFactory';
import type { SpawnScheduler } from '../SpawnScheduler';
import type { GameClock } from '../GameClock';
import type { ScoreService } from '../ScoreService';
import type { XPLevelService } from '../XPLevelService';
import type { AugmentTier } from '../../interfaces/types';

/**
 * Shared context passed to each subsystem's tick method.
 *
 * All subsystems read state from SystemContext and push events to the
 * shared `events` queue. This guarantees tick-order event visibility:
 * events pushed by an earlier subsystem are observable by a later one.
 *
 * Note: `killEnemy` is the atomic pair of `processKill` + `beginDyingFor`.
 * Direct `laneManager.removeEnemy` is reserved for despawn (dying timer
 * elapsed) — NEVER for killing a live enemy. See CLAUDE.md unchanged:
 * Kill path is ALWAYS `processKill() → beginDyingFor(id, events)`.
 */
export interface SystemContext {
  readonly hero: HeroModel;
  readonly gate: GateModel;
  readonly laneManager: LaneManager;
  readonly elapsedMs: number;
  readonly deltaMs: number;
  readonly events: GameEvent[];
  readonly augment: AugmentEffectProcessor;
  readonly combat: CombatCalculator;
  readonly factory: EnemyFactory;
  readonly spawner: SpawnScheduler;
  readonly clock: GameClock;
  readonly score: ScoreService;
  readonly xp: XPLevelService;
  readonly practiceMode: boolean;
  /** Current kill score total (for game-over final score calculation). */
  readonly totalScore: number;
  /** Current augment tiers (for game-over final score calculation). */
  readonly augmentTiers: AugmentTier[];
  /** Atomic: processKill + beginDyingFor. Never call laneManager.removeEnemy for a living/dying kill. */
  readonly killEnemy: (id: string) => void;
}
