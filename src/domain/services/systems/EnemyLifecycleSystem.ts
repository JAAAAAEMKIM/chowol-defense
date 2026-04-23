import { EnemyModel } from '../../models/EnemyModel';
import { LAYOUT } from '../../constants/BalanceConstants';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import { RushBehavior } from '../../behaviors/RushBehavior';
import { TankBehavior } from '../../behaviors/TankBehavior';
import { SplitBehavior } from '../../behaviors/SplitBehavior';
import { ShifterBehavior } from '../../behaviors/ShifterBehavior';
import { BerserkerBehavior } from '../../behaviors/BerserkerBehavior';
import { PhantomBehavior } from '../../behaviors/PhantomBehavior';
import { ReflectorBehavior } from '../../behaviors/ReflectorBehavior';
import { TunnelerBehavior } from '../../behaviors/TunnelerBehavior';
import { ArcherBehavior } from '../../behaviors/ArcherBehavior';
import { ThrowerBehavior } from '../../behaviors/ThrowerBehavior';
import type { GameEvent } from '../GameController';
import type { SystemContext } from './SystemContext';
import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../../interfaces/IEnemyActionContext';
import type { EnemyType } from '../../interfaces/types';
import type { LaneManager } from '../LaneManager';
import type { EnemyFactory } from '../EnemyFactory';
import type { GameClock } from '../GameClock';
import type { SpawnScheduler } from '../SpawnScheduler';

const BEHAVIORS: Record<string, new () => IEnemyBehavior> = {
  basic: BasicBehavior,
  rush: RushBehavior,
  tank: TankBehavior,
  split: SplitBehavior,
  split_child: BasicBehavior,
  shifter: ShifterBehavior,
  berserker: BerserkerBehavior,
  phantom: PhantomBehavior,
  reflector: ReflectorBehavior,
  tunneler: TunnelerBehavior,
  archer: ArcherBehavior,
  thrower: ThrowerBehavior,
};

/**
 * EnemyLifecycleSystem owns:
 *  - tickSpawn: generate spawn wave and add enemies to LaneManager
 *  - tickAI: per-enemy state machine (status effects, knockback, state expiry, AI)
 *  - tickGameOver: gate-destroyed check → push game_over event
 *
 * processKill is called via this._processKillFn (wired by GameController).
 * killEnemy (processKill + beginDyingFor) is provided as ctx.killEnemy.
 */
export class EnemyLifecycleSystem {
  private lastSpawnMs: number = 0;

  private readonly laneManager: LaneManager;
  private readonly factory: EnemyFactory;
  private readonly clock: GameClock;
  private readonly spawner: SpawnScheduler;

  private _processKillFn!: (enemy: EnemyModel, events: GameEvent[]) => void;
  private _spawnEnemyProjectileFn?: (enemyId: string, damage: number, speed: number, events: GameEvent[]) => void;

  constructor(
    laneManager: LaneManager,
    factory: EnemyFactory,
    clock: GameClock,
    spawner: SpawnScheduler,
  ) {
    this.laneManager = laneManager;
    this.factory = factory;
    this.clock = clock;
    this.spawner = spawner;
  }

  /** Wire up processKill callback from GameController. */
  wireProcessKill(fn: (enemy: EnemyModel, events: GameEvent[]) => void): void {
    this._processKillFn = fn;
  }

  /** Wire up enemy projectile spawn callback from ProjectileSystem (R2.3). */
  wireSpawnEnemyProjectile(fn: (enemyId: string, damage: number, speed: number, events: GameEvent[]) => void): void {
    this._spawnEnemyProjectileFn = fn;
  }

  // ─── Public tick methods ───────────────────────────────────────────────────

  tickSpawn(ctx: SystemContext): void {
    if (!this.spawner.shouldSpawn(ctx.elapsedMs, this.lastSpawnMs)) return;
    const commands = this.spawner.generateSpawns(ctx.elapsedMs);
    const wave = this.clock.getConceptualWave(ctx.elapsedMs);

    for (const cmd of commands) {
      const spawnY = this.laneManager.pickSpawnY(cmd.lane);
      const enemy = this.factory.createEnemy(cmd.enemyType, wave, cmd.lane, cmd.isElite, spawnY);
      const BehaviorClass = BEHAVIORS[cmd.enemyType];
      if (!BehaviorClass) {
        console.warn(`[EnemyLifecycleSystem] Unknown enemy type "${cmd.enemyType}", using BasicBehavior`);
      }
      const behavior = new (BehaviorClass ?? BasicBehavior)();
      this.laneManager.addEnemy({ id: enemy.id, model: enemy, behavior });
      const pos = enemy.getPosition();
      ctx.events.push({
        type: 'enemy_spawned',
        enemyId: enemy.id,
        enemyType: cmd.enemyType,
        lane: cmd.lane,
        isElite: cmd.isElite,
        x: pos.x,
        y: pos.y,
      });
    }

    this.lastSpawnMs = ctx.elapsedMs;
  }

  tickAI(ctx: SystemContext): void {
    const toRemove: string[] = [];

    for (const [id, entry] of this.laneManager.getAllEnemies()) {
      const { model, behavior } = entry;

      // §4.7: Dying enemies — remove when despawn delay (2000ms) elapses; otherwise freeze.
      if (model.isDying()) {
        if (model.shouldDespawn(ctx.elapsedMs)) {
          toRemove.push(id);
        }
        continue;
      }

      // Safety: HP 0 without dying state.
      if (!model.isAlive()) {
        this.beginDyingFor(id, ctx.events, ctx.elapsedMs);
        continue;
      }

      // Tick status effects (DoT / freeze / slow). Burn can kill.
      const statusResult = model.tickStatusEffects(ctx.deltaMs);
      if (statusResult.burnDamage > 0) {
        model.takeDamage(statusResult.burnDamage);
        if (!model.isAlive()) {
          this._processKillFn(model, ctx.events);
          this.beginDyingFor(id, ctx.events, ctx.elapsedMs);
          continue;
        }
      }

      // Advance knockback interpolation BEFORE AI tick.
      model.tickKnockback(ctx.elapsedMs);

      // Resolve state expiration — for 'attacking' this fires pending damage.
      if (model.hasStateExpired(ctx.elapsedMs)) {
        if (model.getAnimState() === 'attacking') {
          const pending = model.consumePendingAttack();
          if (pending?.kind === 'melee_gate') {
            this._applyGateDamage(id, pending.damage, ctx);
          } else if (pending?.kind === 'ranged_projectile') {
            if (this._spawnEnemyProjectileFn) {
              this._spawnEnemyProjectileFn(id, pending.damage, pending.projectileSpeed, ctx.events);
            }
          }
        }
        model.transitionToWalking();
      }

      // Only tick AI while in 'walking' state.
      if (model.getAnimState() !== 'walking') continue;

      const state: BehaviorState = {
        enemyId: id,
        hp: model.getHp(),
        maxHp: model.getMaxHp(),
        speed: model.getSpeed(),
        baseSpeed: model.getBaseSpeed(),
        atk: model.getAtk(),
        atkRange: model.getAtkRange(),
        position: { ...model.getPosition() },
        lane: model.getLane(),
        isFrozen: model.isFrozen(),
        animState: model.getAnimState(),
        isDying: model.isDying(),
      };

      const tickCtx: EnemyTickContext = { deltaMs: ctx.deltaMs, gateX: LAYOUT.wallX };
      const actionContext = this._buildActionContext(ctx.events, toRemove, ctx.elapsedMs, ctx);
      behavior.onTick(state, tickCtx, actionContext);
    }

    for (const id of toRemove) {
      this.laneManager.removeEnemy(id);
    }
  }

  tickGameOver(ctx: SystemContext): void {
    if (ctx.practiceMode) return;
    if (!ctx.gate.isDestroyed()) return;
    const finalScore = ctx.score.calculateFinalScore(
      ctx.totalScore,
      ctx.elapsedMs,
      ctx.augmentTiers,
    );
    ctx.events.push({ type: 'game_over', finalScore, timeSurvivedMs: ctx.elapsedMs });
  }

  // ─── beginDyingFor ────────────────────────────────────────────────────────

  beginDyingFor(id: string, events: GameEvent[], elapsedMs: number): void {
    const entry = this.laneManager.getAllEnemies().get(id);
    if (!entry) return;
    const model = entry.model;
    if (model.isDying()) return;

    const deathState: BehaviorState = {
      enemyId: id,
      hp: 0,
      maxHp: model.getMaxHp(),
      speed: 0,
      baseSpeed: 0,
      atk: 0,
      atkRange: 0,
      position: { ...model.getPosition() },
      lane: model.getLane(),
      isFrozen: false,
      animState: model.getAnimState(),
      isDying: false,
    };
    const deathActions = this._buildActionContext(events, [], elapsedMs, null);
    entry.behavior.onDeath(deathState, deathActions);
    model.enterDying(elapsedMs);
  }

  /** processKill — delegates to wired callback. Used by GameController.buildContext. */
  processKill(enemy: EnemyModel, events: GameEvent[]): void {
    this._processKillFn(enemy, events);
  }

  // ─── createActionContext (exposed for test compatibility) ──────────────────

  createActionContext(events: GameEvent[], toRemove: string[], ctx: SystemContext): IEnemyActionContext {
    return this._buildActionContext(events, toRemove, ctx.elapsedMs, ctx);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private _buildActionContext(
    events: GameEvent[],
    _toRemove: string[],
    elapsedMs: number,
    ctx: SystemContext | null,
  ): IEnemyActionContext {
    const lm = this.laneManager;

    return {
      moveEnemy: (id, deltaMs) => {
        const entry = lm.getAllEnemies().get(id);
        if (entry) entry.model.move(deltaMs);
      },
      attackGate: (id, damage) => {
        if (ctx) this._applyGateDamage(id, damage, ctx);
      },
      beginMeleeAttack: (id, damage) => {
        const entry = lm.getAllEnemies().get(id);
        if (!entry) return;
        entry.model.beginMeleeAttack(elapsedMs, damage);
      },
      beginRangedAttack: (id, damage, projectileSpeed) => {
        const entry = lm.getAllEnemies().get(id);
        if (!entry) return;
        entry.model.beginRangedAttack(elapsedMs, damage, projectileSpeed);
      },
      shiftLane: (id, toLane) => {
        if (lm.getLaneOfEnemy(id) === null) return;
        lm.moveEnemyToLane(id, toLane);
        events.push({ type: 'lane_shift', enemyId: id, toLane });
      },
      activateBerserk: (id, speedMult, atkMult) => {
        const entry = lm.getAllEnemies().get(id);
        if (entry) {
          entry.model.applyBerserk(speedMult, atkMult);
          events.push({ type: 'berserk', enemyId: id });
        }
      },
      spawnClone: (id, config) => {
        const parent = lm.getAllEnemies().get(id);
        if (!parent) return;
        const cloneId = `clone_${id}_${elapsedMs}`;
        const cloneConfig = {
          id: cloneId,
          type: 'basic' as EnemyType,
          stats: { hp: 1, speed: parent.model.getSpeed(), atk: 0, atkRange: 0, xp: 0, score: 0 },
          lane: config.lane,
          position: config.position,
          isElite: false,
        };
        const cloneModel = new EnemyModel(cloneConfig);
        const cloneBehavior = new BasicBehavior();
        lm.addEnemy({ id: cloneId, model: cloneModel, behavior: cloneBehavior });
        events.push({ type: 'clone_spawned', parentId: id, cloneId });
      },
      emitReflectStart: (id) => {
        events.push({ type: 'reflect_start', enemyId: id });
      },
      emitReflectEnd: (id) => {
        events.push({ type: 'reflect_end', enemyId: id });
      },
      createPortal: (id, position, lane) => {
        events.push({ type: 'portal_created', enemyId: id, position, lane });
      },
      splitEnemy: (parentId, children) => {
        const wave = this.clock.getConceptualWave(elapsedMs);
        const childIds: string[] = [];
        for (const child of children) {
          const spawnY = lm.pickSpawnY(child.lane);
          const childEnemy = this.factory.createEnemy(child.type as EnemyType, wave, child.lane, false, spawnY);
          const childBehavior = new BasicBehavior();
          lm.addEnemy({ id: childEnemy.id, model: childEnemy, behavior: childBehavior });
          childIds.push(childEnemy.id);
        }
        events.push({ type: 'enemy_split', parentId, childIds });
      },
    };
  }

  private _applyGateDamage(enemyId: string, damage: number, ctx: SystemContext): void {
    const dmg = ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction());
    if (dmg <= 0) return;
    ctx.events.push({ type: 'gate_damaged', damage: dmg, remainingHp: ctx.gate.getHp() });
    const reflectDmg = ctx.augment.processGateReflect(damage);
    if (reflectDmg <= 0) return;
    const entry = this.laneManager.getAllEnemies().get(enemyId);
    if (!entry) return;
    entry.model.takeDamage(reflectDmg);
    if (!entry.model.isAlive()) {
      this._processKillFn(entry.model, ctx.events);
      this.beginDyingFor(enemyId, ctx.events, ctx.elapsedMs);
    }
  }
}
