import type { Lane } from '../interfaces/types';
import type { EnemyModel } from '../models/EnemyModel';
import type { IEnemyBehavior } from '../interfaces/IEnemyBehavior';
import { LANE_Y, LANE_SUBLANES_Y } from '../constants/BalanceConstants';

/**
 * Entry representing a live enemy + its behavior strategy.
 *
 * Combat/skill/chain code only reads `model`, so this is structurally
 * assignable to `{ model: EnemyModel }` and preserves the existing
 * CombatPipeline / ChainLightningModifier / ISkill contracts.
 */
export interface EnemyEntry {
  readonly id: string;
  readonly model: EnemyModel;
  readonly behavior: IEnemyBehavior;
}

/**
 * LaneManager — single-source-of-truth for lane-indexed enemy queries and
 * lane y-coordinate lookup.
 *
 * Responsibilities (PRD §R1 / §2.2):
 *  - Own the per-lane enemy Maps (`enemiesByLane` moved off GameController).
 *  - Own the round-robin sub-lane spawn-Y pointer (`subLanePointer` moved off EnemyFactory).
 *  - Provide `findBodyCollision` for straight-line hero projectile hit-testing.
 *
 * Non-responsibilities:
 *  - Does NOT own enemy lifecycle (spawn/kill). GameController creates the
 *    EnemyModel+IEnemyBehavior pair and calls addEnemy.
 *  - Does NOT own status/combat logic.
 *  - Does NOT import Phaser (domain-pure).
 */
export class LaneManager {
  private readonly enemies: Map<string, EnemyEntry> = new Map();
  private readonly enemiesByLane: Map<Lane, Map<string, EnemyEntry>> = new Map([
    ['top', new Map()],
    ['mid', new Map()],
    ['bottom', new Map()],
  ]);
  // Round-robin pointer into LANE_SUBLANES_Y so spawns spread across 3
  // virtual positions per lane. Purely visual; independent of game logic.
  private subLanePointer: Record<Lane, number> = { top: 0, mid: 0, bottom: 0 };

  // === Structural queries ===

  getLaneOfEnemy(id: string): Lane | null {
    const entry = this.enemies.get(id);
    return entry ? entry.model.getLane() : null;
  }

  getEnemiesInLane(lane: Lane): ReadonlyMap<string, EnemyEntry> {
    return this.enemiesByLane.get(lane)!;
  }

  getAllEnemies(): ReadonlyMap<string, EnemyEntry> {
    return this.enemies;
  }

  countInLane(lane: Lane): number {
    return this.enemiesByLane.get(lane)!.size;
  }

  // === Mutation (Kill is NOT done here — GameController processKill+beginDyingFor) ===

  addEnemy(entry: EnemyEntry): void {
    this.enemies.set(entry.id, entry);
    const lane = entry.model.getLane();
    this.enemiesByLane.get(lane)!.set(entry.id, entry);
  }

  removeEnemy(id: string): void {
    const entry = this.enemies.get(id);
    if (!entry) return;
    const lane = entry.model.getLane();
    this.enemiesByLane.get(lane)?.delete(id);
    this.enemies.delete(id);
  }

  /**
   * Atomically: (1) update model.setLane, (2) re-index into the new lane map.
   * No-op if id is unknown or the lane is unchanged.
   */
  moveEnemyToLane(id: string, toLane: Lane): void {
    const entry = this.enemies.get(id);
    if (!entry) return;
    const fromLane = entry.model.getLane();
    if (fromLane === toLane) return;
    this.enemiesByLane.get(fromLane)?.delete(id);
    this.enemiesByLane.get(toLane)!.set(id, entry);
    entry.model.setLane(toLane);
  }

  clearAll(): void {
    this.enemies.clear();
    for (const laneMap of this.enemiesByLane.values()) laneMap.clear();
  }

  // === Y coordinates ===

  laneY(lane: Lane): number {
    return LANE_Y[lane];
  }

  /**
   * Pick the next spawn-Y for a lane (side-effectful: advances the
   * round-robin pointer). Used by EnemyFactory callers so that three
   * consecutive spawns in a lane hit the three virtual sub-lanes.
   */
  pickSpawnY(lane: Lane): number {
    const idx = this.subLanePointer[lane];
    this.subLanePointer[lane] = (idx + 1) % 3;
    return LANE_SUBLANES_Y[lane][idx];
  }

  /** Pure accessor — does not advance the pointer. */
  virtualSublanes(lane: Lane): readonly [number, number, number] {
    return LANE_SUBLANES_Y[lane];
  }

  // === Collision ===

  /**
   * Find the first enemy in `lane` whose body center is within `radius` of (x, y).
   *
   * - Iteration order = insertion order (Map semantics). Returns the first hit,
   *   not the nearest.
   * - `ignoreDying` (default true): skip enemies where !isTargetable().
   *   When false, only enemies where !isAlive() are skipped (i.e. dying enemies
   *   stay eligible as long as hp > 0).
   * - The caller is responsible for body offset (e.g. enemyBodyOffsetY).
   *   LaneManager does not read BalanceConstants for offsets.
   */
  findBodyCollision(
    lane: Lane,
    x: number,
    y: number,
    radius: number,
    ignoreDying: boolean = true,
  ): EnemyEntry | null {
    const r2 = radius * radius;
    const laneMap = this.enemiesByLane.get(lane);
    if (!laneMap) return null;
    for (const entry of laneMap.values()) {
      const model = entry.model;
      if (ignoreDying) {
        if (!model.isTargetable()) continue;
      } else {
        if (!model.isAlive()) continue;
      }
      const pos = model.getPosition();
      const dx = pos.x - x;
      const dy = pos.y - y;
      if (dx * dx + dy * dy <= r2) return entry;
    }
    return null;
  }
}
