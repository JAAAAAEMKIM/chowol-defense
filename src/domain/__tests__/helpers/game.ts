import type { GameController, GameEvent } from '../../services/GameController';
import type { EnemyModel } from '../../models/EnemyModel';
import type { IEnemyBehavior } from '../../interfaces/IEnemyBehavior';

/**
 * Tick `gc` until the first `enemy_damaged` event is observed, or cap elapses.
 * Uses 16ms increments. Throws if no damage within 5000ms.
 */
export function triggerFirstHeroHit(gc: GameController, capMs = 5000): void {
  let elapsed = 0;
  while (elapsed < capMs) {
    const { events } = gc.tick(16);
    elapsed += 16;
    if (events.some((e: GameEvent) => e.type === 'enemy_damaged')) return;
  }
  throw new Error(`triggerFirstHeroHit: no enemy_damaged within ${capMs}ms`);
}

/**
 * Advance gc by (targetElapsedMs - current elapsed) in 16ms ticks.
 * No-op if already past target.
 */
export function advanceTo(gc: GameController, targetElapsedMs: number): void {
  while (gc.getElapsedMs() < targetElapsedMs) {
    const remaining = targetElapsedMs - gc.getElapsedMs();
    gc.tick(Math.min(16, remaining));
  }
}

/**
 * Spawn an enemy using injectEnemyForTest.
 * Use when you need a pre-placed enemy (e.g., for range tests).
 */
export function spawnEnemyAt(
  gc: GameController,
  id: string,
  model: EnemyModel,
  behavior: IEnemyBehavior
): EnemyModel {
  gc.injectEnemyForTest(id, model, behavior);
  return model;
}
