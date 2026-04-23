import type { EnemyModel } from '../../models/EnemyModel';
import type { GameEvent } from '../GameController';
import type { SystemContext } from './SystemContext';

/**
 * AugmentApplierSystem owns:
 *  - tick(ctx): processAugmentEffects — turret attacks, gate heal, ground effect damage, aura effects
 *
 * addAugment remains in GameController.
 * Enemy snapshot is built from ctx.laneManager.getAllEnemies() each tick.
 */
export class AugmentApplierSystem {
  // Callbacks wired by GameController
  private _processKillFn!: (enemy: EnemyModel, events: GameEvent[]) => void;
  private _beginDyingForFn!: (id: string, events: GameEvent[], elapsedMs: number) => void;

  wireProcessKill(fn: (enemy: EnemyModel, events: GameEvent[]) => void): void {
    this._processKillFn = fn;
  }

  wireBeginDyingFor(fn: (id: string, events: GameEvent[], elapsedMs: number) => void): void {
    this._beginDyingForFn = fn;
  }

  tick(ctx: SystemContext): void {
    const enemySnapshot = Array.from(ctx.laneManager.getAllEnemies().values()).map(e => ({
      id: e.model.id,
      position: e.model.getPosition(),
      lane: e.model.getLane(),
    }));

    const tickResult = ctx.augment.tick(
      ctx.deltaMs,
      ctx.elapsedMs,
      enemySnapshot,
      ctx.hero.getEffectiveAtk(),
    );

    // Apply turret attacks
    for (const turretAtk of tickResult.turretAttacks) {
      ctx.events.push({
        type: 'turret_attack',
        turretId: turretAtk.turretId,
        damage: turretAtk.damage,
        targetPosition: turretAtk.targetPosition,
      });
      for (const [eid, entry] of ctx.laneManager.getAllEnemies()) {
        const ePos = entry.model.getPosition();
        const dx = ePos.x - turretAtk.targetPosition.x;
        const dy = ePos.y - turretAtk.targetPosition.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 5 && entry.model.isTargetable()) {
          entry.model.takeDamage(turretAtk.damage);
          ctx.events.push({
            type: 'enemy_damaged',
            enemyId: eid,
            damage: turretAtk.damage,
            isCrit: false,
            remainingHp: entry.model.getHp(),
          });
          if (!entry.model.isAlive()) {
            this._processKillFn(entry.model, ctx.events);
            this._beginDyingForFn(eid, ctx.events, ctx.elapsedMs);
          }
          break;
        }
      }
    }

    // Apply gate heal
    if (tickResult.gateHeal > 0) {
      ctx.gate.heal(tickResult.gateHeal);
    }

    // Apply ground effect damage
    for (const [enemyId, damage] of tickResult.groundEffectDamage) {
      const entry = ctx.laneManager.getAllEnemies().get(enemyId);
      if (entry && entry.model.isTargetable()) {
        entry.model.takeDamage(damage);
        if (!entry.model.isAlive()) {
          this._processKillFn(entry.model, ctx.events);
          this._beginDyingForFn(enemyId, ctx.events, ctx.elapsedMs);
        }
      }
    }

    // Apply aura effects (slow/freeze)
    for (const auraEffect of tickResult.auraEffects) {
      const entry = ctx.laneManager.getAllEnemies().get(auraEffect.enemyId);
      if (entry && entry.model.isTargetable()) {
        if (auraEffect.slow) {
          entry.model.applySlow(1 - auraEffect.slow, 500);
        }
        if (auraEffect.freeze) {
          entry.model.applyFreeze(1000);
        }
      }
    }
  }
}
