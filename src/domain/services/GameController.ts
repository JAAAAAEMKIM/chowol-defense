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
import { GATE, LAYOUT } from '../constants/BalanceConstants';
import type { HeroType, Lane, EnemyType, Augment } from '../interfaces/types';
import type { BehaviorState, EnemyTickContext } from '../interfaces/IEnemyBehavior';
import { getSkillsForHero } from '../../data/SkillData';
import type { SkillKey } from '../../data/SkillData';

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
  | { type: 'turret_attack'; turretId: string; damage: number; targetPosition: { x: number; y: number } };

export interface TickResult {
  events: GameEvent[];
  elapsedMs: number;
}

export interface GameControllerConfig {
  heroType: HeroType;
  practiceMode?: boolean;
}

const BEHAVIORS: Record<string, new () => any> = {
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
};

interface EnemyEntry {
  model: EnemyModel;
  behavior: any;
  behaviorData: Record<string, unknown>;
}

export class GameController {
  private hero: HeroModel;
  private gate: GateModel;
  private enemies: Map<string, EnemyEntry> = new Map();
  private clock: GameClock;
  private spawner: SpawnScheduler;
  private factory: EnemyFactory;
  private combat: CombatCalculator;
  private xpService: XPLevelService;
  private scoreService: ScoreService;
  private augmentService: AugmentService;
  private augmentProcessor: AugmentEffectProcessor;

  private elapsedMs: number = 0;
  private lastSpawnMs: number = 0;
  private lastAttackMs: number = 0;
  private level: number = 1;
  private xp: number = 0;
  private totalScore: number = 0;
  private gameOver: boolean = false;
  private killCount: Record<string, number> = {};
  private momentumStacks: number = 0;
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
  getHero(): HeroModel { return this.hero; }
  getGate(): GateModel { return this.gate; }
  getAugmentService(): AugmentService { return this.augmentService; }
  getXP(): number { return this.xp; }
  getXPToNext(): number { return this.xpService.xpToNextLevel(this.level); }
  getCooldownMultiplier(): number { return this.augmentProcessor.getCooldownMultiplier(); }
  getDamageDealt(): number { return this.totalDamageDealt; }
  resetDamageTracking(): void { this.totalDamageDealt = 0; }

  spawnDummy(lane: Lane): string {
    const dummyId = `dummy_${lane}_${this.elapsedMs}`;
    const LANE_Y: Record<string, number> = { top: 300, mid: 468, bottom: 636 };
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
    this.enemies.set(dummyId, { model, behavior, behaviorData: {} });
    return dummyId;
  }

  clearEnemies(): void {
    this.enemies.clear();
  }

  resetDummies(): void {
    const lanes = Array.from(this.enemies.values()).map(e => e.model.getLane());
    this.enemies.clear();
    for (const lane of lanes) {
      this.spawnDummy(lane);
    }
  }

  removeAugment(id: string): void {
    this.augmentService.removeAugment?.(id);
  }

  addAugment(augment: Augment): boolean {
    if (!this.augmentService.canAddAugment()) return false;
    this.augmentService.addAugment(augment);

    const heroPos = { x: LAYOUT.wallX + LAYOUT.heroXOffset, y: 360 };
    const gatePos = { x: LAYOUT.wallX, y: 360 };
    this.augmentProcessor.addAugment(augment, heroPos, gatePos, this.hero.getEffectiveAtk());

    // Apply stat boosts to hero
    if (augment.effect.type === 'stat_boost') {
      this.hero.applyStat(augment.effect.stat, augment.effect.value, augment.effect.isPercent);
    }

    // Apply gate boosts
    if (augment.effect.type === 'gate_boost') {
      this.gate.addMaxHp(augment.effect.value);
      if (augment.effect.damageReduction) {
        this.gateDamageReduction = this.augmentProcessor.getGateDamageReduction();
      }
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

    // 2.5 Augment processor tick
    this.processAugmentEffects(deltaMs, events);

    // 3. Tick enemies (movement + behaviors)
    this.processEnemies(deltaMs, events);

    // 4. Hero auto-attack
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

  private processAugmentEffects(deltaMs: number, events: GameEvent[]): void {
    const enemyList = Array.from(this.enemies.values()).map(e => ({
      id: e.model.id,
      position: e.model.getPosition(),
      lane: e.model.getLane(),
    }));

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
        if (dist < 5 && entry.model.isAlive()) {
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
      if (entry && entry.model.isAlive()) {
        entry.model.takeDamage(damage);
        if (!entry.model.isAlive()) {
          this.processKill(entry.model, events);
        }
      }
    }

    // Apply aura effects (slow/freeze)
    for (const auraEffect of tickResult.auraEffects) {
      const entry = this.enemies.get(auraEffect.enemyId);
      if (entry && entry.model.isAlive()) {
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

        const BehaviorClass = BEHAVIORS[cmd.enemyType] ?? BasicBehavior;
        const behavior = new BehaviorClass();

        this.enemies.set(enemy.id, { model: enemy, behavior, behaviorData: {} });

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
      const { model, behavior, behaviorData } = entry;

      if (!model.isAlive()) {
        toRemove.push(id);
        continue;
      }

      // Tick status effects
      const statusResult = model.tickStatusEffects(deltaMs);
      if (statusResult.burnDamage > 0) {
        model.takeDamage(statusResult.burnDamage);
        if (!model.isAlive()) {
          this.processKill(model, events);
          toRemove.push(id);
          continue;
        }
      }

      // Build behavior state
      const state: BehaviorState = {
        hp: model.getHp(),
        maxHp: model.getMaxHp(),
        speed: model.getSpeed(),
        baseSpeed: model.getBaseSpeed(),
        atk: model.getAtk(),
        atkRange: model.getAtkRange(),
        position: { ...model.getPosition() },
        lane: model.getLane(),
        isFrozen: model.isFrozen(),
        behaviorData,
      };

      behaviorData.tickTime = ((behaviorData.tickTime as number) || 0) + deltaMs;

      const context: EnemyTickContext = { deltaMs, gateX: LAYOUT.wallX };
      const actions = behavior.onTick(state, context);

      // Process actions
      for (const action of actions) {
        switch (action.type) {
          case 'move':
            model.move(deltaMs);
            break;
          case 'attack_gate': {
            const dmg = this.gate.takeDamage(action.damage, this.gateDamageReduction);
            if (dmg > 0) {
              events.push({ type: 'gate_damaged', damage: dmg, remainingHp: this.gate.getHp() });
              // Gate reflect damage
              const reflectDmg = this.augmentProcessor.processGateReflect(action.damage);
              if (reflectDmg > 0) {
                model.takeDamage(reflectDmg);
                if (!model.isAlive()) {
                  this.processKill(model, events);
                  toRemove.push(id);
                }
              }
            }
            break;
          }
          case 'shift_lane': {
            model.setLane(action.toLane);
            events.push({ type: 'lane_shift', enemyId: id, toLane: action.toLane });
            break;
          }
          case 'berserk_activate': {
            model.applyBerserk(action.speedMult, action.atkMult);
            events.push({ type: 'berserk', enemyId: id });
            break;
          }
          case 'spawn_clone': {
            const cloneId = `clone_${id}_${this.elapsedMs}`;
            const cloneConfig = {
              id: cloneId,
              type: 'basic' as EnemyType,
              stats: { hp: 1, speed: model.getSpeed(), atk: 0, atkRange: 0, xp: 0, score: 0 },
              lane: model.getLane(),
              position: { ...model.getPosition() },
              isElite: false,
            };
            const cloneModel = new EnemyModel(cloneConfig);
            const cloneBehavior = new BasicBehavior();
            this.enemies.set(cloneId, { model: cloneModel, behavior: cloneBehavior, behaviorData: {} });
            events.push({ type: 'clone_spawned', parentId: id, cloneId });
            break;
          }
          case 'reflect_start':
            behaviorData.reflectActive = true;
            events.push({ type: 'reflect_start', enemyId: id });
            break;
          case 'reflect_end':
            behaviorData.reflectActive = false;
            events.push({ type: 'reflect_end', enemyId: id });
            break;
          case 'create_portal':
            events.push({ type: 'portal_created', enemyId: id, position: action.position, lane: action.lane });
            break;
          case 'split': {
            const childIds: string[] = [];
            for (const child of action.children) {
              const wave = this.clock.getConceptualWave(this.elapsedMs);
              const childEnemy = this.factory.createEnemy(child.type as EnemyType, wave, child.lane, false);
              const childBehavior = new BasicBehavior();
              this.enemies.set(childEnemy.id, { model: childEnemy, behavior: childBehavior, behaviorData: {} });
              childIds.push(childEnemy.id);
            }
            events.push({ type: 'enemy_split', parentId: id, childIds });
            break;
          }
        }
      }
    }

    for (const id of toRemove) {
      this.enemies.delete(id);
    }
  }

  private processHeroAttack(events: GameEvent[]): void {
    const attackInterval = this.hero.getAttackInterval();
    if (this.elapsedMs - this.lastAttackMs < attackInterval) return;

    const heroLane = this.hero.getLane();
    const heroStats = this.hero.getStats();
    const heroX = LAYOUT.wallX + LAYOUT.heroXOffset;

    let nearest: { id: string; model: EnemyModel } | null = null;
    let nearestDist = Infinity;

    for (const [id, entry] of this.enemies) {
      const { model } = entry;
      if (!model.isAlive() || model.getLane() !== heroLane) continue;

      const dist = Math.abs(model.getPosition().x - heroX);
      if (dist <= heroStats.range && dist < nearestDist) {
        nearestDist = dist;
        nearest = { id, model };
      }
    }

    if (!nearest) return;

    this.lastAttackMs = this.elapsedMs;

    const momentumBonus = this.augmentProcessor.getMomentumAtkBonus();
    const effectiveAtk = this.hero.getEffectiveAtk() + Math.floor(this.hero.getEffectiveAtk() * momentumBonus);

    const result = this.combat.calculate({
      atk: effectiveAtk,
      critChance: heroStats.critChance,
      critDamage: heroStats.critDamage,
      targetHpPercent: nearest.model.getHpPercent(),
      momentumStacks: this.momentumStacks,
    });

    const attackMods = this.augmentProcessor.getAttackModifiers();

    // Check for reflector reflect
    const reflectEntry = this.enemies.get(nearest.id);
    if (reflectEntry && reflectEntry.behaviorData.reflectActive === true) {
      // Forward damage to gate instead
      const gateDmg = this.gate.takeDamage(result.damage);
      events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: this.gate.getHp() });
      events.push({ type: 'enemy_damaged', enemyId: nearest.id, damage: 0, isCrit: false, remainingHp: nearest.model.getHp() });
      events.push({ type: 'hero_attack', targetId: nearest.id });
    } else {
      nearest.model.takeDamage(result.damage);
      this.totalDamageDealt += result.damage;
      events.push({
        type: 'enemy_damaged',
        enemyId: nearest.id,
        damage: result.damage,
        isCrit: result.isCrit,
        remainingHp: nearest.model.getHp(),
      });
      events.push({ type: 'hero_attack', targetId: nearest.id });

      // Apply burn effect from augments
      if (attackMods.burnEffect) {
        nearest.model.applyBurn(attackMods.burnEffect.dps, attackMods.burnEffect.duration);
      }

      // Apply chain lightning to nearby enemies
      if (attackMods.chainTargets) {
        const chainInfo = attackMods.chainTargets;
        if (Math.random() < chainInfo.chance) {
          let chainCount = 0;
          for (const [eid, entry] of this.enemies) {
            if (eid === nearest.id || !entry.model.isAlive()) continue;
            if (entry.model.getLane() !== heroLane) continue;
            if (chainCount >= chainInfo.maxTargets) break;
            const chainDmg = Math.floor(result.damage * chainInfo.damageRatio);
            entry.model.takeDamage(chainDmg);
            events.push({
              type: 'enemy_damaged',
              enemyId: eid,
              damage: chainDmg,
              isCrit: false,
              remainingHp: entry.model.getHp(),
            });
            if (!entry.model.isAlive()) {
              this.processKill(entry.model, events);
            }
            chainCount++;
          }
        }
      }

      // Apply explosive AoE damage around target
      if (attackMods.projectileExplosive) {
        const aoe = attackMods.projectileExplosive;
        const targetPos = nearest.model.getPosition();
        for (const [eid, entry] of this.enemies) {
          if (eid === nearest.id || !entry.model.isAlive()) continue;
          const ePos = entry.model.getPosition();
          const dx = ePos.x - targetPos.x;
          const dy = ePos.y - targetPos.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= aoe.radius) {
            const splashDmg = Math.floor(result.damage * aoe.splashRatio);
            entry.model.takeDamage(splashDmg);
            events.push({
              type: 'enemy_damaged',
              enemyId: eid,
              damage: splashDmg,
              isCrit: false,
              remainingHp: entry.model.getHp(),
            });
            if (!entry.model.isAlive()) {
              this.processKill(entry.model, events);
            }
          }
        }
      }

      // Behavior reaction to damage
      const entry = this.enemies.get(nearest.id);
      if (entry) {
        const dmgState: BehaviorState = {
          hp: nearest.model.getHp(),
          maxHp: nearest.model.getMaxHp(),
          speed: nearest.model.getSpeed(),
          baseSpeed: nearest.model.getBaseSpeed(),
          atk: nearest.model.getAtk(),
          atkRange: nearest.model.getAtkRange(),
          position: { ...nearest.model.getPosition() },
          lane: nearest.model.getLane(),
          isFrozen: nearest.model.isFrozen(),
          behaviorData: entry.behaviorData,
        };
        const dmgActions = entry.behavior.onDamaged(dmgState, result.damage);
        for (const action of dmgActions) {
          switch (action.type) {
            case 'shift_lane':
              nearest.model.setLane(action.toLane);
              events.push({ type: 'lane_shift', enemyId: nearest.id, toLane: action.toLane });
              break;
            case 'berserk_activate':
              nearest.model.applyBerserk(action.speedMult, action.atkMult);
              events.push({ type: 'berserk', enemyId: nearest.id });
              break;
            case 'spawn_clone': {
              const cloneId = `clone_${nearest.id}_${this.elapsedMs}`;
              const cloneConfig = {
                id: cloneId,
                type: 'basic' as EnemyType,
                stats: { hp: 1, speed: nearest.model.getSpeed(), atk: 0, atkRange: 0, xp: 0, score: 0 },
                lane: nearest.model.getLane(),
                position: { ...nearest.model.getPosition() },
                isElite: false,
              };
              const cloneModel = new EnemyModel(cloneConfig);
              const cloneBehavior = new BasicBehavior();
              this.enemies.set(cloneId, { model: cloneModel, behavior: cloneBehavior, behaviorData: {} });
              events.push({ type: 'clone_spawned', parentId: nearest.id, cloneId });
              break;
            }
          }
        }
      }

      // Knight AoE: hit enemies near the primary target in the same lane
      if (this.hero.heroType === 'knight') {
        const primaryX = nearest.model.getPosition().x;
        for (const [otherId, otherEntry] of this.enemies) {
          if (otherId === nearest.id) continue;
          if (!otherEntry.model.isAlive()) continue;
          if (otherEntry.model.getLane() !== heroLane) continue;
          const otherX = otherEntry.model.getPosition().x;
          if (Math.abs(otherX - primaryX) <= 50) {
            otherEntry.model.takeDamage(result.damage);
            this.totalDamageDealt += result.damage;
            events.push({
              type: 'enemy_damaged',
              enemyId: otherId,
              damage: result.damage,
              isCrit: result.isCrit,
              remainingHp: otherEntry.model.getHp(),
            });
            if (!otherEntry.model.isAlive()) {
              this.processKill(otherEntry.model, events);
            }
          }
        }
      }

      // Check kill
      if (!nearest.model.isAlive()) {
        this.processKill(nearest.model, events);

        // Check for split/death actions
        if (entry) {
          const deathState: BehaviorState = {
            hp: 0,
            maxHp: nearest.model.getMaxHp(),
            speed: 0,
            baseSpeed: 0,
            atk: 0,
            atkRange: 0,
            position: { ...nearest.model.getPosition() },
            lane: nearest.model.getLane(),
            isFrozen: false,
            behaviorData: entry.behaviorData,
          };
          const deathActions = entry.behavior.onDeath(deathState);
          for (const action of deathActions) {
            if (action.type === 'split') {
              const childIds: string[] = [];
              for (const child of action.children) {
                const wave = this.clock.getConceptualWave(this.elapsedMs);
                const childEnemy = this.factory.createEnemy(child.type as EnemyType, wave, child.lane, false);
                const childBehavior = new BasicBehavior();
                this.enemies.set(childEnemy.id, { model: childEnemy, behavior: childBehavior, behaviorData: {} });
                childIds.push(childEnemy.id);
              }
              events.push({ type: 'enemy_split', parentId: nearest.id, childIds });
            }
          }
        }

        this.enemies.delete(nearest.id);
      }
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
    const events: GameEvent[] = [];

    switch (skill.skillType) {
      case 'all_lanes_melee':
        for (const [eid, entry] of this.enemies) {
          const dist = Math.abs(entry.model.getPosition().x - (LAYOUT.wallX + LAYOUT.heroXOffset));
          if (dist <= (skill.range || heroStats.range)) {
            entry.model.takeDamage(damage);
            this.totalDamageDealt += damage;
            events.push({ type: 'enemy_damaged', enemyId: eid, damage, isCrit: false, remainingHp: entry.model.getHp() });
            if (!entry.model.isAlive()) this.processKill(entry.model, events);
          }
        }
        break;

      case 'self_buff':
        this.hero.addBuff({
          id: `skill_${key}_${this.elapsedMs}`,
          remainingMs: skill.duration || 3000,
          effects: [
            ...(skill.atkSpeedBonus ? [{ stat: 'atkSpeed', value: skill.atkSpeedBonus, isMultiplier: true }] : []),
            ...(skill.atkBonus ? [{ stat: 'atk', value: skill.atkBonus, isMultiplier: true }] : []),
          ],
        });
        break;

      case 'lane_pierce':
        // 현재 레인 전체 관통 (E 스킬 — 한 레인)
        for (const [eid, entry] of this.enemies) {
          if (entry.model.getLane() === heroLane && entry.model.isAlive()) {
            entry.model.takeDamage(damage);
            this.totalDamageDealt += damage;
            events.push({ type: 'enemy_damaged', enemyId: eid, damage, isCrit: false, remainingHp: entry.model.getHp() });
            if (!entry.model.isAlive()) this.processKill(entry.model, events);
          }
        }
        break;

      case 'field_dot':
        for (const [eid, entry] of this.enemies) {
          const dot = Math.floor(damage / 6);
          entry.model.takeDamage(dot);
          this.totalDamageDealt += dot;
          events.push({ type: 'enemy_damaged', enemyId: eid, damage: dot, isCrit: false, remainingHp: entry.model.getHp() });
          if (!entry.model.isAlive()) this.processKill(entry.model, events);
        }
        break;

      case 'multi_shot':
        for (const [eid, entry] of this.enemies) {
          if (entry.model.getLane() === heroLane && entry.model.isAlive()) {
            const count = skill.projectileCount || 5;
            for (let i = 0; i < count; i++) {
              entry.model.takeDamage(damage);
              this.totalDamageDealt += damage;
              events.push({ type: 'enemy_damaged', enemyId: eid, damage, isCrit: false, remainingHp: entry.model.getHp() });
              if (!entry.model.isAlive()) { this.processKill(entry.model, events); break; }
            }
            break;
          }
        }
        break;

      case 'all_lanes_pierce':
        for (const [eid, entry] of this.enemies) {
          entry.model.takeDamage(damage);
          this.totalDamageDealt += damage;
          events.push({ type: 'enemy_damaged', enemyId: eid, damage, isCrit: false, remainingHp: entry.model.getHp() });
          if (!entry.model.isAlive()) this.processKill(entry.model, events);
        }
        break;

      case 'all_lanes_instant':
        for (const [eid, entry] of this.enemies) {
          entry.model.takeDamage(damage);
          this.totalDamageDealt += damage;
          events.push({ type: 'enemy_damaged', enemyId: eid, damage, isCrit: false, remainingHp: entry.model.getHp() });
          if (!entry.model.isAlive()) this.processKill(entry.model, events);
        }
        break;
    }

    return events;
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

    this.momentumStacks = Math.min(this.momentumStacks + 1, 20);

    events.push({
      type: 'enemy_killed',
      enemyId: enemy.id,
      enemyType: enemy.type,
      xp: xpReward,
      score: killScore,
    });
  }
}
