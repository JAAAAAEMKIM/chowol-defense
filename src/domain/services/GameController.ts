import { HeroModel } from '../models/HeroModel';
import { GateModel } from '../models/GateModel';
import { EnemyModel } from '../models/EnemyModel';
import { GameClock } from './GameClock';
import { SpawnScheduler } from './SpawnScheduler';
import { EnemyFactory } from './EnemyFactory';
import { CombatCalculator } from './CombatCalculator';
import { XPLevelService } from './XPLevelService';
import { ScoreService } from './ScoreService';
import { AugmentService } from './AugmentService';
import { AugmentEffectProcessor } from './AugmentEffectProcessor';
import { GATE, LAYOUT, HERO_ATTACK, HERO_CONFIGS, LANE_Y } from '../constants/BalanceConstants';
import type { AttackModifiers } from './AugmentEffectProcessor';
import { CombatPipeline } from '../combat/CombatPipeline';
import type { DamageContext } from '../combat/IDamageModifier';
import type { HeroType, Lane, EnemyType, Augment, Position } from '../interfaces/types';
import type { IEnemyBehavior, BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { getSkillsForHero } from '../data/SkillData';
import type { SkillKey } from '../data/SkillData';
import { getSkillStrategy } from '../skills/SkillRegistry';

// Behavior imports
import { BasicBehavior } from '../behaviors/BasicBehavior';
import { RushBehavior } from '../behaviors/RushBehavior';
import { TankBehavior } from '../behaviors/TankBehavior';
import { SplitBehavior } from '../behaviors/SplitBehavior';
import { ShifterBehavior } from '../behaviors/ShifterBehavior';
import { BerserkerBehavior } from '../behaviors/BerserkerBehavior';
import { PhantomBehavior } from '../behaviors/PhantomBehavior';
import { ReflectorBehavior } from '../behaviors/ReflectorBehavior';
import { TunnelerBehavior } from '../behaviors/TunnelerBehavior';
import { ArcherBehavior } from '../behaviors/ArcherBehavior';
import { ThrowerBehavior } from '../behaviors/ThrowerBehavior';

export type GameEvent =
  | { type: 'enemy_spawned'; enemyId: string; enemyType: EnemyType; lane: Lane; isElite: boolean; x: number; y: number }
  | { type: 'enemy_damaged'; enemyId: string; damage: number; isCrit: boolean; remainingHp: number }
  | { type: 'enemy_killed'; enemyId: string; enemyType: EnemyType; xp: number; score: number }
  | { type: 'gate_damaged'; damage: number; remainingHp: number }
  | { type: 'hero_attack'; targetId: string }
  | { type: 'level_up'; newLevel: number; isMilestone: boolean }
  | { type: 'game_over'; finalScore: number; timeSurvivedMs: number }
  | { type: 'enemy_split'; parentId: string; childIds: string[] }
  | { type: 'lane_shift'; enemyId: string; toLane: Lane }
  | { type: 'berserk'; enemyId: string }
  | { type: 'clone_spawned'; parentId: string; cloneId: string }
  | { type: 'reflect_start'; enemyId: string }
  | { type: 'reflect_end'; enemyId: string }
  | { type: 'portal_created'; enemyId: string; position: { x: number; y: number }; lane: Lane }
  | { type: 'turret_attack'; turretId: string; damage: number; targetPosition: { x: number; y: number } }
  | { type: 'enemy_projectile_spawned'; projectileId: string; fromEnemyId: string; x: number; y: number; speed: number; damage: number; lane: Lane }
  | { type: 'enemy_projectile_expired'; projectileId: string }
  | { type: 'enemy_projectile_hit_gate'; projectileId: string; damage: number }
  | { type: 'hero_projectile_spawned'; projectileId: string; targetId: string; x: number; y: number; speed: number; damage: number; lane: Lane }
  | { type: 'hero_projectile_hit'; projectileId: string; targetId: string; x: number; y: number }
  | { type: 'hero_attack_windup'; targetId: string; windupMs: number; kind: 'melee' | 'ranged' };

// §4.6: Lightweight enemy-side projectile. Flies toward the gate and applies damage
// on contact with wallX (or despawns offscreen).
interface EnemyProjectile {
  id: string;
  x: number;
  y: number;
  speed: number;  // px/s (moves in -X toward gate)
  damage: number;
  lane: Lane;
  fromEnemyId: string;
}

// Hero-side projectile (ranged basic attack). Flies in a straight line set at spawn;
// damages the first enemy in the same lane whose body bounding box it crosses.
interface HeroProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;          // px/s (straight-line velocity)
  vy: number;
  damage: number;
  isCrit: boolean;
  lane: Lane;
  traveledMs: number;  // for despawn if the projectile goes off-screen
}

// Half-size of the body hit-box used when a hero projectile checks collision.
const PROJECTILE_HIT_RADIUS = 42;
const PROJECTILE_MAX_LIFETIME_MS = 2500;

// Pending hero attack (windup state between "attack start" and "damage applied").
interface PendingHeroAttack {
  targetId: string;
  damage: number;
  isCrit: boolean;
  applyAtMs: number;         // elapsedMs when damage/projectile resolves
  kind: 'melee' | 'ranged';
  lane: Lane;
}

export interface TickResult {
  events: GameEvent[];
  elapsedMs: number;
}

export interface GameControllerConfig {
  heroType: HeroType;
  practiceMode?: boolean;
}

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

interface EnemyEntry {
  model: EnemyModel;
  behavior: IEnemyBehavior;
}

export class GameController {
  private hero: HeroModel;
  private gate: GateModel;
  private enemies: Map<string, EnemyEntry> = new Map();
  private enemiesByLane: Map<Lane, Map<string, EnemyEntry>> = new Map([
    ['top', new Map()], ['mid', new Map()], ['bottom', new Map()],
  ]);
  private clock: GameClock;
  private spawner: SpawnScheduler;
  private factory: EnemyFactory;
  private combat: CombatCalculator;
  private xpService: XPLevelService;
  private scoreService: ScoreService;
  private augmentService: AugmentService;
  private augmentProcessor: AugmentEffectProcessor;

  private enemyProjectiles: Map<string, EnemyProjectile> = new Map();
  private heroProjectiles: Map<string, HeroProjectile> = new Map();
  private nextProjectileId: number = 0;
  private pendingHeroAttack: PendingHeroAttack | null = null;

  private elapsedMs: number = 0;
  private lastSpawnMs: number = 0;
  private lastAttackMs: number = 0;
  private level: number = 1;
  private xp: number = 0;
  private totalScore: number = 0;
  private gameOver: boolean = false;
  private killCount: Record<string, number> = {};
  private gateDamageReduction: number = 0;
  private practiceMode: boolean = false;
  private totalDamageDealt: number = 0;

  constructor(config: GameControllerConfig) {
    this.hero = new HeroModel(config.heroType);
    this.practiceMode = config.practiceMode ?? false;
    this.gate = new GateModel({ hp: this.practiceMode ? 999999 : GATE.hp });
    this.clock = new GameClock();
    this.spawner = new SpawnScheduler();
    this.factory = new EnemyFactory();
    this.combat = new CombatCalculator();
    this.xpService = new XPLevelService();
    this.scoreService = new ScoreService();
    this.augmentService = new AugmentService();
    this.augmentProcessor = new AugmentEffectProcessor();
  }

  // === Lane Index Helpers ===

  private addEnemy(id: string, entry: EnemyEntry): void {
    this.enemies.set(id, entry);
    const lane = entry.model.getLane();
    this.enemiesByLane.get(lane)!.set(id, entry);
  }

  private removeEnemy(id: string): void {
    const entry = this.enemies.get(id);
    if (entry) {
      const lane = entry.model.getLane();
      this.enemiesByLane.get(lane)?.delete(id);
      this.enemies.delete(id);
    }
  }

  private getEnemiesInLane(lane: Lane): Map<string, EnemyEntry> {
    return this.enemiesByLane.get(lane)!;
  }

  private updateEnemyLane(id: string, oldLane: Lane, newLane: Lane): void {
    const entry = this.enemies.get(id);
    if (entry) {
      this.enemiesByLane.get(oldLane)?.delete(id);
      this.enemiesByLane.get(newLane)!.set(id, entry);
    }
  }

  private clearAllEnemies(): void {
    this.enemies.clear();
    for (const laneMap of this.enemiesByLane.values()) laneMap.clear();
  }

  // === Public API ===

  getLevel(): number { return this.level; }
  getGateHp(): number { return this.gate.getHp(); }
  getElapsedMs(): number { return this.elapsedMs; }
  getScore(): number { return this.totalScore; }
  getEnemyCount(): number { return this.enemies.size; }
  isGameOver(): boolean { return this.gameOver; }
  getHeroType(): HeroType { return this.hero.heroType; }
  getHeroLane(): Lane { return this.hero.getLane(); }
  getEnemies(): EnemyModel[] { return Array.from(this.enemies.values()).map(e => e.model); }
  getEnemyProjectiles(): ReadonlyArray<Readonly<EnemyProjectile>> { return Array.from(this.enemyProjectiles.values()); }
  getHeroProjectiles(): ReadonlyArray<Readonly<HeroProjectile>> { return Array.from(this.heroProjectiles.values()); }
  getHero(): HeroModel { return this.hero; }
  getGate(): GateModel { return this.gate; }
  getAugmentService(): AugmentService { return this.augmentService; }
  getXP(): number { return this.xp; }
  getXPToNext(): number { return this.xpService.xpToNextLevel(this.level); }
  getCooldownMultiplier(): number { return this.augmentProcessor.getCooldownMultiplier(); }
  getDamageDealt(): number { return this.totalDamageDealt; }
  resetDamageTracking(): void { this.totalDamageDealt = 0; }

  spawnDummy(lane: Lane): string {
    // Unique id (counter-based) — multiple calls within the same tick must not collide.
    const dummyId = `dummy_${lane}_${this.elapsedMs}_${this.nextProjectileId++}`;
    const dummyConfig = {
      id: dummyId,
      type: 'basic' as EnemyType,
      stats: { hp: 99999, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane,
      position: { x: 200, y: LANE_Y[lane] },  // Within hero range
      isElite: false,
    };
    const model = new EnemyModel(dummyConfig);
    const behavior = new BasicBehavior();
    this.addEnemy(dummyId, { model, behavior });
    return dummyId;
  }

  clearEnemies(): void {
    this.clearAllEnemies();
  }

  resetDummies(): void {
    const lanes = Array.from(this.enemies.values()).map(e => e.model.getLane());
    this.clearAllEnemies();
    for (const lane of lanes) {
      this.spawnDummy(lane);
    }
  }

  /**
   * Test-only: inject a fully-constructed enemy with a specific behavior.
   * Production spawn paths go through processSpawning; tests that need
   * deterministic placement of a particular EnemyModel+IEnemyBehavior
   * pair use this API instead of reaching into private addEnemy.
   */
  injectEnemyForTest(id: string, model: EnemyModel, behavior: IEnemyBehavior): void {
    this.addEnemy(id, { model, behavior });
  }

  /**
   * Test-only: expose the action context factory for unit testing.
   * Production behaviors receive the context via processEnemies internal loop.
   */
  createActionContextForTest(events: GameEvent[], toRemove: string[]): IEnemyActionContext {
    return this.createActionContext(events, toRemove);
  }

  removeAugment(id: string): void {
    this.augmentService.removeAugment?.(id);
  }

  addAugment(augment: Augment): boolean {
    if (!this.augmentService.canAddAugment()) return false;
    this.augmentService.addAugment(augment);

    const heroPos = { x: LAYOUT.wallX + LAYOUT.heroXOffset, y: 360 };
    const gatePos = { x: LAYOUT.wallX, y: 360 };
    this.augmentProcessor.addAugment(augment, heroPos, gatePos, this.hero.getEffectiveAtk(), this.hero, this.gate);

    // Sync gate damage reduction from processor
    if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
      this.gateDamageReduction = this.augmentProcessor.getGateDamageReduction();
    }

    return true;
  }

  moveHeroUp(): void {
    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    const idx = lanes.indexOf(this.hero.getLane());
    if (idx > 0) this.hero.setLane(lanes[idx - 1]);
  }

  moveHeroDown(): void {
    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    const idx = lanes.indexOf(this.hero.getLane());
    if (idx < lanes.length - 1) this.hero.setLane(lanes[idx + 1]);
  }

  tick(deltaMs: number): TickResult {
    if (this.gameOver) return { events: [], elapsedMs: this.elapsedMs };

    const events: GameEvent[] = [];
    this.elapsedMs += deltaMs;

    // 1. Tick hero cooldowns and buffs
    this.hero.tickCooldowns(deltaMs);
    this.hero.tickBuffs(deltaMs);

    // 2. Spawn enemies (skip in practice mode)
    if (!this.practiceMode) {
      this.processSpawning(events);
    }

    // 2.5 Build shared enemy snapshot for this tick
    const enemySnapshot = Array.from(this.enemies.values()).map(e => ({
      id: e.model.id,
      position: e.model.getPosition(),
      lane: e.model.getLane(),
    }));

    // 2.5 Augment processor tick
    this.processAugmentEffects(deltaMs, events, enemySnapshot);

    // 3. Tick enemies (movement + behaviors)
    this.processEnemies(deltaMs, events);

    // 3.5 Tick enemy projectiles (ranged attacks in flight)
    this.processEnemyProjectiles(deltaMs, events);

    // 3.6 Tick hero projectiles (bride freeze balls)
    this.processHeroProjectiles(deltaMs, events);

    // 4. Hero auto-attack (windup + resolve)
    this.processHeroAttack(events);

    // 5. Check game over (skip in practice mode)
    if (!this.practiceMode && this.gate.isDestroyed()) {
      this.gameOver = true;
      const finalScore = this.scoreService.calculateFinalScore(
        this.totalScore,
        this.elapsedMs,
        this.augmentService.getAugmentTiers(),
      );
      events.push({ type: 'game_over', finalScore, timeSurvivedMs: this.elapsedMs });
    }

    return { events, elapsedMs: this.elapsedMs };
  }

  private processAugmentEffects(deltaMs: number, events: GameEvent[], enemyList: Array<{ id: string; position: Position; lane: Lane }>): void {
    const tickResult = this.augmentProcessor.tick(
      deltaMs,
      this.elapsedMs,
      enemyList,
      this.hero.getEffectiveAtk(),
    );

    // Apply turret attacks
    for (const turretAtk of tickResult.turretAttacks) {
      events.push({
        type: 'turret_attack',
        turretId: turretAtk.turretId,
        damage: turretAtk.damage,
        targetPosition: turretAtk.targetPosition,
      });
      // Find and damage the nearest enemy at that position
      for (const [eid, entry] of this.enemies) {
        const ePos = entry.model.getPosition();
        const dx = ePos.x - turretAtk.targetPosition.x;
        const dy = ePos.y - turretAtk.targetPosition.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 5 && entry.model.isTargetable()) {
          entry.model.takeDamage(turretAtk.damage);
          events.push({
            type: 'enemy_damaged',
            enemyId: eid,
            damage: turretAtk.damage,
            isCrit: false,
            remainingHp: entry.model.getHp(),
          });
          if (!entry.model.isAlive()) {
            this.processKill(entry.model, events);
            this.beginDyingFor(eid, events);
          }
          break;
        }
      }
    }

    // Apply gate heal
    if (tickResult.gateHeal > 0) {
      this.gate.heal(tickResult.gateHeal);
    }

    // Apply ground effect damage
    for (const [enemyId, damage] of tickResult.groundEffectDamage) {
      const entry = this.enemies.get(enemyId);
      if (entry && entry.model.isTargetable()) {
        entry.model.takeDamage(damage);
        if (!entry.model.isAlive()) {
          this.processKill(entry.model, events);
          this.beginDyingFor(enemyId, events);
        }
      }
    }

    // Apply aura effects (slow/freeze)
    for (const auraEffect of tickResult.auraEffects) {
      const entry = this.enemies.get(auraEffect.enemyId);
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

  private processSpawning(events: GameEvent[]): void {
    if (this.spawner.shouldSpawn(this.elapsedMs, this.lastSpawnMs)) {
      const commands = this.spawner.generateSpawns(this.elapsedMs);
      const wave = this.clock.getConceptualWave(this.elapsedMs);

      for (const cmd of commands) {
        const enemy = this.factory.createEnemy(cmd.enemyType, wave, cmd.lane, cmd.isElite);

        const BehaviorClass = BEHAVIORS[cmd.enemyType];
        if (!BehaviorClass) {
          console.warn(`[GameController] Unknown enemy type "${cmd.enemyType}", using BasicBehavior`);
        }
        const behavior = new (BehaviorClass ?? BasicBehavior)();

        this.addEnemy(enemy.id, { model: enemy, behavior });

        const pos = enemy.getPosition();
        events.push({
          type: 'enemy_spawned',
          enemyId: enemy.id,
          enemyType: cmd.enemyType,
          lane: cmd.lane,
          isElite: cmd.isElite,
          x: pos.x,
          y: pos.y,
        });
      }

      this.lastSpawnMs = this.elapsedMs;
    }
  }

  private processEnemies(deltaMs: number, events: GameEvent[]): void {
    const toRemove: string[] = [];

    for (const [id, entry] of this.enemies) {
      const { model, behavior } = entry;

      // §4.7: Dying enemies — remove when despawn delay (2000ms) elapses; otherwise freeze.
      if (model.isDying()) {
        if (model.shouldDespawn(this.elapsedMs)) {
          toRemove.push(id);
        }
        continue;
      }

      // Safety: HP 0 without dying state — fall back via beginDyingFor so onDeath
      // callbacks (Split children, Phantom clones) still fire.
      if (!model.isAlive()) {
        this.beginDyingFor(id, events);
        continue;
      }

      // Tick status effects (DoT / freeze / slow). Burn can kill the enemy.
      const statusResult = model.tickStatusEffects(deltaMs);
      if (statusResult.burnDamage > 0) {
        model.takeDamage(statusResult.burnDamage);
        if (!model.isAlive()) {
          this.processKill(model, events);
          this.beginDyingFor(id, events);
          continue;
        }
      }

      // Advance knockback interpolation (only affects 'attacked' state) BEFORE AI tick.
      model.tickKnockback(this.elapsedMs);

      // Resolve state expiration — for 'attacking' this also fires the pending damage.
      if (model.hasStateExpired(this.elapsedMs)) {
        if (model.getAnimState() === 'attacking') {
          const pending = model.consumePendingAttack();
          if (pending?.kind === 'melee_gate') {
            this.applyGateDamage(id, pending.damage, events);
          } else if (pending?.kind === 'ranged_projectile') {
            this.spawnEnemyProjectile(id, pending.damage, pending.projectileSpeed, events);
          }
        }
        model.transitionToWalking();
      }

      // Only tick AI while in 'walking' state (attacking/attacked/dying pauses AI).
      if (model.getAnimState() !== 'walking') continue;

      // Build behavior state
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

      const context: EnemyTickContext = { deltaMs, gateX: LAYOUT.wallX };
      const actionContext = this.createActionContext(events, toRemove);
      behavior.onTick(state, context, actionContext);
    }

    for (const id of toRemove) {
      this.removeEnemy(id);
    }
  }

  /**
   * §4.6: Spawn an enemy projectile at the attacker's position heading toward the gate.
   */
  private spawnEnemyProjectile(enemyId: string, damage: number, speed: number, events: GameEvent[]): void {
    const entry = this.enemies.get(enemyId);
    if (!entry) return;
    const pos = entry.model.getPosition();
    const pid = `eproj_${this.nextProjectileId++}`;
    this.enemyProjectiles.set(pid, {
      id: pid, x: pos.x, y: pos.y, speed, damage,
      lane: entry.model.getLane(), fromEnemyId: enemyId,
    });
    events.push({
      type: 'enemy_projectile_spawned',
      projectileId: pid,
      fromEnemyId: enemyId,
      x: pos.x, y: pos.y, speed, damage,
      lane: entry.model.getLane(),
    });
  }

  /**
   * §4.6: Tick all enemy projectiles — move toward gate, damage gate on impact,
   * despawn when offscreen.
   */
  private processEnemyProjectiles(deltaMs: number, events: GameEvent[]): void {
    const toRemove: string[] = [];
    for (const [pid, p] of this.enemyProjectiles) {
      p.x -= (p.speed * deltaMs) / 1000;
      if (p.x <= LAYOUT.wallX) {
        // Hit gate.
        const dmg = this.gate.takeDamage(p.damage, this.gateDamageReduction);
        if (dmg > 0) {
          events.push({ type: 'gate_damaged', damage: dmg, remainingHp: this.gate.getHp() });
        }
        events.push({ type: 'enemy_projectile_hit_gate', projectileId: pid, damage: dmg });
        toRemove.push(pid);
      } else if (p.x > LAYOUT.width + 100) {
        // Safety: offscreen → despawn.
        events.push({ type: 'enemy_projectile_expired', projectileId: pid });
        toRemove.push(pid);
      }
    }
    for (const pid of toRemove) this.enemyProjectiles.delete(pid);
  }

  /**
   * Apply melee attack damage to the gate (fired at the last windup frame).
   * Extracted so the windup-resolution path and legacy attackGate share it.
   */
  private applyGateDamage(enemyId: string, damage: number, events: GameEvent[]): void {
    const dmg = this.gate.takeDamage(damage, this.gateDamageReduction);
    if (dmg <= 0) return;
    events.push({ type: 'gate_damaged', damage: dmg, remainingHp: this.gate.getHp() });
    const reflectDmg = this.augmentProcessor.processGateReflect(damage);
    if (reflectDmg <= 0) return;
    const entry = this.enemies.get(enemyId);
    if (!entry) return;
    entry.model.takeDamage(reflectDmg);
    if (!entry.model.isAlive()) {
      this.processKill(entry.model, events);
      this.beginDyingFor(enemyId, events);
    }
  }

  /**
   * Fire onDeath callback (for split/clone/etc.) then transition the enemy into
   * 'dying' state per GDD §4.7. Does NOT remove the enemy — removal happens
   * 2000ms later in processEnemies via shouldDespawn.
   */
  private beginDyingFor(id: string, events: GameEvent[]): void {
    const entry = this.enemies.get(id);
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
    const deathActions = this.createActionContext(events, []);
    entry.behavior.onDeath(deathState, deathActions);

    model.enterDying(this.elapsedMs);
  }

  private createActionContext(events: GameEvent[], _toRemove: string[]): IEnemyActionContext {
    return {
      moveEnemy: (id, deltaMs) => {
        const entry = this.enemies.get(id);
        if (entry) entry.model.move(deltaMs);
      },
      attackGate: (id, damage) => {
        // Legacy instant-attack path (still used by dummies/special triggers).
        this.applyGateDamage(id, damage, events);
      },
      beginMeleeAttack: (id, damage) => {
        const entry = this.enemies.get(id);
        if (!entry) return;
        entry.model.beginMeleeAttack(this.elapsedMs, damage);
      },
      beginRangedAttack: (id, damage, projectileSpeed) => {
        const entry = this.enemies.get(id);
        if (!entry) return;
        entry.model.beginRangedAttack(this.elapsedMs, damage, projectileSpeed);
      },
      shiftLane: (id, toLane) => {
        const entry = this.enemies.get(id);
        if (entry) {
          this.updateEnemyLane(id, entry.model.getLane(), toLane);
          entry.model.setLane(toLane);
          events.push({ type: 'lane_shift', enemyId: id, toLane });
        }
      },
      activateBerserk: (id, speedMult, atkMult) => {
        const entry = this.enemies.get(id);
        if (entry) {
          entry.model.applyBerserk(speedMult, atkMult);
          events.push({ type: 'berserk', enemyId: id });
        }
      },
      spawnClone: (id, config) => {
        const parent = this.enemies.get(id);
        if (!parent) return;
        const cloneId = `clone_${id}_${this.elapsedMs}`;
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
        this.addEnemy(cloneId, { model: cloneModel, behavior: cloneBehavior });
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
        const childIds: string[] = [];
        for (const child of children) {
          const wave = this.clock.getConceptualWave(this.elapsedMs);
          const childEnemy = this.factory.createEnemy(child.type as EnemyType, wave, child.lane, false);
          const childBehavior = new BasicBehavior();
          this.addEnemy(childEnemy.id, { model: childEnemy, behavior: childBehavior });
          childIds.push(childEnemy.id);
        }
        events.push({ type: 'enemy_split', parentId, childIds });
      },
    };
  }

  private processHeroAttack(events: GameEvent[]): void {
    // 1) Resolve any pending windup whose delay has elapsed.
    if (this.pendingHeroAttack && this.elapsedMs >= this.pendingHeroAttack.applyAtMs) {
      this.resolvePendingHeroAttack(events);
    }

    // 2) Start a new windup if the basic-attack cooldown is ready and no pending attack.
    const attackInterval = this.hero.getAttackInterval();
    if (this.elapsedMs - this.lastAttackMs < attackInterval) return;
    if (this.pendingHeroAttack) return;

    const heroLane = this.hero.getLane();
    const heroStats = this.hero.getStats();
    const heroX = LAYOUT.wallX + LAYOUT.heroXOffset;

    const nearest = this.findNearestTarget(heroLane, heroX, heroStats.range);
    if (!nearest) return;

    this.lastAttackMs = this.elapsedMs;

    const momentumBonus = this.augmentProcessor.getMomentumAtkBonus();
    const effectiveAtk = this.hero.getEffectiveAtk() + Math.floor(this.hero.getEffectiveAtk() * momentumBonus);

    const result = this.combat.calculate({
      atk: effectiveAtk,
      critChance: heroStats.critChance,
      critDamage: heroStats.critDamage,
      targetHpPercent: nearest.model.getHpPercent(),
      momentumStacks: this.augmentProcessor.getBaseMomentumStacks(),
    });

    const attackType = HERO_CONFIGS[this.hero.heroType].attackType;
    const kind: 'melee' | 'ranged' = attackType === 'ranged_single' ? 'ranged' : 'melee';

    // Dynamic windup: scales with current attack interval so faster atkSpeed = faster anim.
    const windupMs = Math.max(
      HERO_ATTACK.windupMinMs,
      Math.min(HERO_ATTACK.windupMaxMs, Math.floor(attackInterval * HERO_ATTACK.windupRatio)),
    );

    this.pendingHeroAttack = {
      targetId: nearest.id,
      damage: result.damage,
      isCrit: result.isCrit,
      applyAtMs: this.elapsedMs + windupMs,
      kind,
      lane: heroLane,
    };
    // Emit windup event (dynamic anim timing) AND legacy hero_attack (backward-compat trigger).
    events.push({ type: 'hero_attack_windup', targetId: nearest.id, windupMs, kind });
    events.push({ type: 'hero_attack', targetId: nearest.id });
  }

  private resolvePendingHeroAttack(events: GameEvent[]): void {
    const p = this.pendingHeroAttack;
    if (!p) return;
    this.pendingHeroAttack = null;

    // Target may have died or been despawned during windup — abort gracefully.
    const entry = this.enemies.get(p.targetId);
    if (!entry || !entry.model.isTargetable()) return;

    if (p.kind === 'ranged') {
      // Spawn a STRAIGHT-LINE projectile from hero's hand toward the target's body at
      // this moment. Projectile doesn't home after spawn — whoever its trajectory
      // crosses first gets hit. If target moves out of the way, projectile may miss.
      const heroX = LAYOUT.wallX + LAYOUT.heroXOffset;
      const spawnY = LANE_Y[p.lane] + HERO_ATTACK.handOffsetY;
      const targetPos = entry.model.getPosition();
      const targetBodyY = targetPos.y + HERO_ATTACK.enemyBodyOffsetY;
      const dx = targetPos.x - heroX;
      const dy = targetBodyY - spawnY;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const vx = (dx / dist) * HERO_ATTACK.rangedProjectileSpeed;
      const vy = (dy / dist) * HERO_ATTACK.rangedProjectileSpeed;
      const pid = `hproj_${this.nextProjectileId++}`;
      this.heroProjectiles.set(pid, {
        id: pid, x: heroX, y: spawnY, vx, vy,
        damage: p.damage, isCrit: p.isCrit, lane: p.lane, traveledMs: 0,
      });
      events.push({
        type: 'hero_projectile_spawned', projectileId: pid, targetId: p.targetId,
        x: heroX, y: spawnY, speed: HERO_ATTACK.rangedProjectileSpeed,
        damage: p.damage, lane: p.lane,
      });
      return;
    }

    // Melee: apply damage + AoE immediately at windup end.
    const nearest = { id: p.targetId, model: entry.model };
    const attackMods = this.augmentProcessor.getAttackModifiers();
    const reflected = this.applyDamageToTarget(nearest, p.damage, p.isCrit, events);
    if (reflected) return;

    this.applyAttackAugmentEffects(nearest, attackMods, p.damage, p.lane, events);
    this.processTargetReactions(nearest, p.damage, events);

    // AoE same-lane splash.
    const aoeRadius = this.hero.getAoeRadius();
    if (aoeRadius > 0) {
      const primaryX = nearest.model.getPosition().x;
      for (const [otherId, otherEntry] of this.getEnemiesInLane(p.lane)) {
        if (otherId === nearest.id) continue;
        if (!otherEntry.model.isTargetable()) continue;
        if (Math.abs(otherEntry.model.getPosition().x - primaryX) > aoeRadius) continue;
        otherEntry.model.takeDamage(p.damage);
        this.totalDamageDealt += p.damage;
        events.push({
          type: 'enemy_damaged', enemyId: otherId, damage: p.damage, isCrit: p.isCrit,
          remainingHp: otherEntry.model.getHp(),
        });
        if (!otherEntry.model.isAlive()) {
          this.processKill(otherEntry.model, events);
          this.beginDyingFor(otherId, events);
        }
      }
    }

    if (!nearest.model.isAlive()) {
      this.processKill(nearest.model, events);
      this.beginDyingFor(nearest.id, events);
    }
  }

  /** Tick hero projectiles — straight-line movement; collide with any enemy body box in the lane. */
  private processHeroProjectiles(deltaMs: number, events: GameEvent[]): void {
    const toRemove: string[] = [];
    for (const [pid, proj] of this.heroProjectiles) {
      proj.x += (proj.vx * deltaMs) / 1000;
      proj.y += (proj.vy * deltaMs) / 1000;
      proj.traveledMs += deltaMs;

      // Check bounding-box collision with any targetable enemy in the same lane.
      let hitEnemy: { id: string; model: EnemyModel } | null = null;
      for (const [eid, entry] of this.getEnemiesInLane(proj.lane)) {
        if (!entry.model.isTargetable()) continue;
        const ePos = entry.model.getPosition();
        const bodyY = ePos.y + HERO_ATTACK.enemyBodyOffsetY;
        const dx = ePos.x - proj.x;
        const dy = bodyY - proj.y;
        if (dx * dx + dy * dy <= PROJECTILE_HIT_RADIUS * PROJECTILE_HIT_RADIUS) {
          hitEnemy = { id: eid, model: entry.model };
          break;
        }
      }

      if (hitEnemy) {
        const reflected = this.applyDamageToTarget(hitEnemy, proj.damage, proj.isCrit, events);
        if (!reflected) {
          this.applyAttackAugmentEffects(hitEnemy, this.augmentProcessor.getAttackModifiers(), proj.damage, proj.lane, events);
          this.processTargetReactions(hitEnemy, proj.damage, events);
          if (!hitEnemy.model.isAlive()) {
            this.processKill(hitEnemy.model, events);
            this.beginDyingFor(hitEnemy.id, events);
          }
        }
        // Impact at the projectile's current position (where it actually collided).
        events.push({ type: 'hero_projectile_hit', projectileId: pid, targetId: hitEnemy.id, x: proj.x, y: proj.y });
        toRemove.push(pid);
        continue;
      }

      // Despawn if off-screen or exceeded max lifetime.
      if (proj.traveledMs > PROJECTILE_MAX_LIFETIME_MS || proj.x < -50 || proj.x > LAYOUT.width + 50) {
        toRemove.push(pid);
      }
    }
    for (const pid of toRemove) this.heroProjectiles.delete(pid);
  }

  private findNearestTarget(heroLane: Lane, heroX: number, range: number): { id: string; model: EnemyModel } | null {
    let nearest: { id: string; model: EnemyModel } | null = null;
    let nearestDist = Infinity;

    for (const [id, entry] of this.getEnemiesInLane(heroLane)) {
      const { model } = entry;
      if (!model.isTargetable()) continue;

      const dist = Math.abs(model.getPosition().x - heroX);
      if (dist <= range && dist < nearestDist) {
        nearestDist = dist;
        nearest = { id, model };
      }
    }

    return nearest;
  }

  private applyDamageToTarget(
    nearest: { id: string; model: EnemyModel },
    damage: number,
    isCrit: boolean,
    events: GameEvent[],
  ): boolean {
    const entry = this.enemies.get(nearest.id);
    if (entry && entry.behavior.isReflecting?.() === true) {
      // Forward damage to gate instead
      const gateDmg = this.gate.takeDamage(damage);
      events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: this.gate.getHp() });
      events.push({ type: 'enemy_damaged', enemyId: nearest.id, damage: 0, isCrit: false, remainingHp: nearest.model.getHp() });
      events.push({ type: 'hero_attack', targetId: nearest.id });
      return true;
    }

    nearest.model.takeDamage(damage);
    this.totalDamageDealt += damage;
    events.push({
      type: 'enemy_damaged',
      enemyId: nearest.id,
      damage,
      isCrit,
      remainingHp: nearest.model.getHp(),
    });
    events.push({ type: 'hero_attack', targetId: nearest.id });
    return false;
  }

  private applyAttackAugmentEffects(
    nearest: { id: string; model: EnemyModel },
    attackMods: AttackModifiers,
    baseDamage: number,
    heroLane: Lane,
    events: GameEvent[],
  ): void {
    const pipeline = CombatPipeline.fromAttackModifiers(attackMods);
    const context: DamageContext = {
      primaryTarget: nearest,
      baseDamage,
      heroLane,
      getEnemiesInLane: (lane) => this.getEnemiesInLane(lane),
      getAllEnemies: () => this.enemies,
      onKill: (model) => {
        this.processKill(model, events);
        this.beginDyingFor(model.id, events);
      },
      events: events as DamageContext['events'],
    };
    pipeline.execute(context);
  }

  private processTargetReactions(
    nearest: { id: string; model: EnemyModel },
    damage: number,
    events: GameEvent[],
  ): void {
    const entry = this.enemies.get(nearest.id);
    if (!entry) return;

    const dmgState: BehaviorState = {
      enemyId: nearest.id,
      hp: nearest.model.getHp(),
      maxHp: nearest.model.getMaxHp(),
      speed: nearest.model.getSpeed(),
      baseSpeed: nearest.model.getBaseSpeed(),
      atk: nearest.model.getAtk(),
      atkRange: nearest.model.getAtkRange(),
      position: { ...nearest.model.getPosition() },
      lane: nearest.model.getLane(),
      isFrozen: nearest.model.isFrozen(),
      animState: nearest.model.getAnimState(),
      isDying: nearest.model.isDying(),
    };
    const actionContext = this.createActionContext(events, []);
    entry.behavior.onDamaged(dmgState, damage, actionContext);

    // §4.7: Enter attacked state AFTER onDamaged callback (so Shifter/Phantom
    // react first). Skip if enemy just entered dying (HP hit 0 elsewhere).
    if (nearest.model.isAlive() && !nearest.model.isDying()) {
      nearest.model.enterAttacked(this.elapsedMs);
    }
  }

  useSkill(key: SkillKey): GameEvent[] {
    if (!this.hero.isSkillReady(key)) return [];

    const heroStats = this.hero.getStats();
    const heroAtk = this.hero.getEffectiveAtk();
    const heroLane = this.hero.getLane();
    const cdMult = this.augmentProcessor.getCooldownMultiplier();

    const skills = getSkillsForHero(this.hero.heroType);
    const skill = skills[key];
    if (!skill) return [];

    this.hero.startCooldown(key, Math.floor(skill.cooldown * cdMult));

    const damage = Math.floor(heroAtk * skill.damageMult);

    const strategy = getSkillStrategy(this.hero.heroType, key);
    const result = strategy.execute({
      heroAtk,
      heroLane,
      heroX: LAYOUT.wallX + LAYOUT.heroXOffset,
      hero: this.hero,
      enemies: this.enemies,
      damage,
      elapsedMs: this.elapsedMs,
      heroRange: heroStats.range,
      onKill: (model, events) => {
        this.processKill(model, events);
        this.beginDyingFor(model.id, events);
      },
    });

    this.totalDamageDealt += result.totalDamage;
    return result.events;
  }

  private processKill(enemy: EnemyModel, events: GameEvent[]): void {
    const xpReward = enemy.getXpReward();
    const scoreReward = enemy.getScoreReward();

    const killScore = this.scoreService.calculateKillScore(scoreReward, enemy.isElite);
    this.totalScore += killScore;

    this.augmentProcessor.onKill();

    const xpMult = this.augmentProcessor.getXPMultiplier();
    const xpResult = this.xpService.addXP(this.level, this.xp, xpReward, xpMult);
    this.xp = xpResult.remainingXP;

    if (xpResult.levelsGained > 0) {
      this.level = xpResult.newLevel;
      events.push({ type: 'level_up', newLevel: this.level, isMilestone: xpResult.milestoneReached });
    }

    const type = enemy.type;
    this.killCount[type] = (this.killCount[type] || 0) + 1;

    events.push({
      type: 'enemy_killed',
      enemyId: enemy.id,
      enemyType: enemy.type,
      xp: xpReward,
      score: killScore,
    });
  }
}
