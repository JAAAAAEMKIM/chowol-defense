import { HeroModel } from '../models/HeroModel';
import { GateModel } from '../models/GateModel';
import { EnemyModel } from '../models/EnemyModel';
import { BasicBehavior } from '../behaviors/BasicBehavior';
import { GameClock } from './GameClock';
import { SpawnScheduler } from './SpawnScheduler';
import { EnemyFactory } from './EnemyFactory';
import { CombatCalculator } from './CombatCalculator';
import { XPLevelService } from './XPLevelService';
import { ScoreService } from './ScoreService';
import { AugmentService } from './AugmentService';
import { AugmentEffectProcessor } from './AugmentEffectProcessor';
import { LaneManager } from './LaneManager';
import { GATE, LAYOUT } from '../constants/BalanceConstants';
import type { HeroType, Lane, EnemyType, Augment, StatUpgrade } from '../interfaces/types';
import type { IEnemyBehavior } from '../interfaces/IEnemyBehavior';
import type { IEnemyActionContext } from '../interfaces/IEnemyActionContext';
import { getSkillsForHero } from '../data/SkillData';
import type { SkillKey } from '../data/SkillData';
import { getSkillStrategy } from '../skills/SkillRegistry';

// Subsystems
import { EnemyLifecycleSystem } from './systems/EnemyLifecycleSystem';
import { ProjectileSystem } from './systems/ProjectileSystem';
import { HeroCombatSystem } from './systems/HeroCombatSystem';
import { AugmentApplierSystem } from './systems/AugmentApplierSystem';
import type { SystemContext } from './systems/SystemContext';

export type GameEvent =
  | { type: 'enemy_spawned'; enemyId: string; enemyType: EnemyType; lane: Lane; isElite: boolean; x: number; y: number }
  | { type: 'enemy_damaged'; enemyId: string; damage: number; isCrit: boolean; remainingHp: number }
  | { type: 'enemy_killed'; enemyId: string; enemyType: EnemyType; xp: number; score: number }
  | { type: 'gate_damaged'; damage: number; remainingHp: number }
  | { type: 'level_up'; newLevel: number; isMilestone: boolean }
  // task-005 / ADR-015: UI 레벨업 모달용 stat-upgrade 후보를 domain 이벤트로 제공한다.
  // level_up 직후 동일 tick 에서 emit 된다 (UI 는 이 이벤트 단독 구독만으로 모달 표시 가능).
  | { type: 'level_up_choices_offered'; newLevel: number; isMilestone: boolean; choices: StatUpgrade[] }
  | { type: 'game_over'; finalScore: number; timeSurvivedMs: number }
  | { type: 'enemy_split'; parentId: string; childIds: string[] }
  | { type: 'lane_shift'; enemyId: string; toLane: Lane }
  | { type: 'berserk'; enemyId: string }
  | { type: 'clone_spawned'; parentId: string; cloneId: string }
  | { type: 'reflect_start'; enemyId: string }
  | { type: 'reflect_end'; enemyId: string }
  | { type: 'portal_created'; enemyId: string; position: { x: number; y: number }; lane: Lane }
  | { type: 'turret_attack'; turretId: string; damage: number; targetPosition: { x: number; y: number } }
  | { type: 'projectile_spawned'; projectileId: string; kind: 'hero_to_enemy' | 'enemy_to_gate'; x: number; y: number; vx: number; vy: number; lane: Lane; damage: number; targetId?: string; fromEnemyId?: string; isCrit?: boolean }
  | { type: 'projectile_hit_enemy'; projectileId: string; targetId: string; x: number; y: number; damage: number }
  | { type: 'projectile_hit_gate'; projectileId: string; damage: number }
  | { type: 'projectile_expired'; projectileId: string }
  | { type: 'hero_attack_windup'; targetId: string; windupMs: number; kind: 'melee' | 'ranged' };

export interface TickResult {
  events: GameEvent[];
  elapsedMs: number;
}

export interface GameControllerConfig {
  heroType: HeroType;
  practiceMode?: boolean;
}

export class GameController {
  private hero: HeroModel;
  private gate: GateModel;
  private laneManager: LaneManager = new LaneManager();
  private clock: GameClock;
  private spawner: SpawnScheduler;
  private factory: EnemyFactory;
  private combat: CombatCalculator;
  private xpService: XPLevelService;
  private scoreService: ScoreService;
  private augmentService: AugmentService;
  private augmentProcessor: AugmentEffectProcessor;

  // Subsystems
  private lifecycle: EnemyLifecycleSystem;
  private projectileSystem: ProjectileSystem;
  private heroCombat: HeroCombatSystem;
  private augmentApplier: AugmentApplierSystem;

  private elapsedMs: number = 0;
  private level: number = 1;
  private xp: number = 0;
  private totalScore: number = 0;
  private gameOver: boolean = false;
  private killCount: Record<string, number> = {};
  private practiceMode: boolean = false;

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

    // Instantiate subsystems
    this.projectileSystem = new ProjectileSystem();
    this.lifecycle = new EnemyLifecycleSystem(this.laneManager, this.factory, this.clock, this.spawner);
    this.heroCombat = new HeroCombatSystem(this.projectileSystem);
    this.augmentApplier = new AugmentApplierSystem();

    this.wireSubsystems();
  }

  private wireSubsystems(): void {
    const pk = (e: EnemyModel, ev: GameEvent[]) => this.processKill(e, ev);
    const bd = (id: string, ev: GameEvent[], ms: number) => this.lifecycle.beginDyingFor(id, ev, ms);
    const bc = (ev: GameEvent[]) => this.buildContext(0, ev);

    this.lifecycle.wireProcessKill(pk);
    this.lifecycle.wireSpawnEnemyProjectile((id, dmg, spd, ev) =>
      this.projectileSystem.spawnEnemyProjectile(id, dmg, spd, ev, bc(ev)));

    this.projectileSystem.wireProcessKill(pk);
    this.projectileSystem.wireBeginDyingFor(bd);
    this.projectileSystem.wireDamageTracker((dmg) => this.heroCombat.trackDamage(dmg));
    this.projectileSystem.wireApplyAttackAugmentEffects((nearest, mods, dmg, lane, ev) =>
      this.heroCombat.applyAttackAugmentEffects(nearest, mods, dmg, lane, bc(ev)));
    this.projectileSystem.wireProcessTargetReactions((nearest, dmg, ev) =>
      this.heroCombat.processTargetReactions(nearest, dmg, bc(ev)));

    this.heroCombat.wireProcessKill(pk);
    this.heroCombat.wireBeginDyingFor(bd);

    this.augmentApplier.wireProcessKill(pk);
    this.augmentApplier.wireBeginDyingFor(bd);
  }

  // === Public API ===

  getLevel(): number { return this.level; }
  getGateHp(): number { return this.gate.getHp(); }
  getElapsedMs(): number { return this.elapsedMs; }
  getScore(): number { return this.totalScore; }
  getEnemyCount(): number { return this.laneManager.getAllEnemies().size; }
  isGameOver(): boolean { return this.gameOver; }
  getHeroType(): HeroType { return this.hero.heroType; }
  getHeroLane(): Lane { return this.hero.getLane(); }
  getEnemies(): EnemyModel[] { return Array.from(this.laneManager.getAllEnemies().values()).map(e => e.model); }
  getEnemyProjectiles() { return this.projectileSystem.getEnemyProjectiles(); }
  getHeroProjectiles() { return this.projectileSystem.getHeroProjectiles(); }
  getHero(): HeroModel { return this.hero; }
  getGate(): GateModel { return this.gate; }
  getAugmentService(): AugmentService { return this.augmentService; }
  getLaneManager(): LaneManager { return this.laneManager; }
  getXP(): number { return this.xp; }
  getXPToNext(): number { return this.xpService.xpToNextLevel(this.level); }
  getCooldownMultiplier(): number { return this.augmentProcessor.getCooldownMultiplier(); }
  getDamageDealt(): number { return this.heroCombat.getTotalDamageDealt(); }
  resetDamageTracking(): void { this.heroCombat.resetDamageTracking(); }
  /** kill count map (EnemyType → count). task-006 SessionSnapshot 용. */
  getKillCount(): Readonly<Record<string, number>> { return this.killCount; }

  // === task-006 6a: IWorld 가 UI 로부터 받는 쓰기 명령 ===

  /**
   * 레벨업 모달 선택의 domain 경로.
   * - 'gateHp' → Gate.addMaxHp(value)
   * - 'xpGain' → 무시 (AugmentEffectProcessor 경로가 XP multiplier 담당; stat upgrade 로는 무시)
   * - 그 외 → HeroModel.applyStat(stat, value, isPercent)
   */
  applyStatUpgrade(upgrade: StatUpgrade): void {
    if (upgrade.stat === 'gateHp') {
      this.gate.addMaxHp(upgrade.value);
      return;
    }
    if (upgrade.stat === 'xpGain') {
      // StatUpgrade 경로는 xpGain 을 처리하지 않는다 (augment 가 담당).
      return;
    }
    this.hero.applyStat(upgrade.stat, upgrade.value, upgrade.isPercent);
  }

  spawnDummy(lane: Lane): string {
    const dummyId = `dummy_${lane}_${this.elapsedMs}_${this.projectileSystem.consumeNextProjectileId()}`;
    const dummyConfig = {
      id: dummyId,
      type: 'basic' as EnemyType,
      stats: { hp: 99999, speed: 0, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane,
      position: { x: 200, y: this.laneManager.laneY(lane) },
      isElite: false,
    };
    const model = new EnemyModel(dummyConfig);
    const behavior = new BasicBehavior();
    this.laneManager.addEnemy({ id: dummyId, model, behavior });
    return dummyId;
  }

  clearEnemies(): void { this.laneManager.clearAll(); }

  resetDummies(): void {
    const lanes = Array.from(this.laneManager.getAllEnemies().values()).map(e => e.model.getLane());
    this.laneManager.clearAll();
    for (const lane of lanes) {
      this.spawnDummy(lane);
    }
  }

  injectEnemyForTest(id: string, model: EnemyModel, behavior: IEnemyBehavior): void {
    this.laneManager.addEnemy({ id, model, behavior });
  }

  createActionContextForTest(events: GameEvent[], toRemove: string[]): IEnemyActionContext {
    return this.lifecycle.createActionContext(events, toRemove, this.buildContext(0, events));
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
    this.elapsedMs += deltaMs;
    const events: GameEvent[] = [];
    const ctx = this.buildContext(deltaMs, events);

    this.hero.tickCooldowns(deltaMs);
    this.hero.tickBuffs(deltaMs);
    if (!this.practiceMode) this.lifecycle.tickSpawn(ctx);
    this.augmentApplier.tick(ctx);
    this.lifecycle.tickAI(ctx);
    this.projectileSystem.tickEnemy(ctx);
    this.projectileSystem.tickHero(ctx);
    this.heroCombat.tick(ctx);
    if (!this.practiceMode && ctx.gate.isDestroyed() && !this.gameOver) {
      this.gameOver = true;
      this.lifecycle.tickGameOver(ctx);
    }

    return { events: ctx.events, elapsedMs: this.elapsedMs };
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
      enemies: this.laneManager.getAllEnemies(),
      damage,
      elapsedMs: this.elapsedMs,
      heroRange: heroStats.range,
      onKill: (model, events) => {
        this.processKill(model, events);
        this.lifecycle.beginDyingFor(model.id, events, this.elapsedMs);
      },
    });

    return result.events;
  }

  // ─── buildContext ─────────────────────────────────────────────────────────

  private buildContext(deltaMs: number, events: GameEvent[]): SystemContext {
    return {
      hero: this.hero,
      gate: this.gate,
      laneManager: this.laneManager,
      elapsedMs: this.elapsedMs,
      deltaMs,
      events,
      augment: this.augmentProcessor,
      combat: this.combat,
      factory: this.factory,
      spawner: this.spawner,
      clock: this.clock,
      score: this.scoreService,
      xp: this.xpService,
      practiceMode: this.practiceMode,
      totalScore: this.totalScore,
      augmentTiers: this.augmentService.getAugmentTiers(),
      killEnemy: (id: string) => {
        const entry = this.laneManager.getAllEnemies().get(id);
        if (!entry) return;
        this.processKill(entry.model, events);
        this.lifecycle.beginDyingFor(id, events, this.elapsedMs);
      },
    };
  }

  // ─── processKill ──────────────────────────────────────────────────────────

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
      // ADR-015: UI 가 레벨업 모달을 띄울 수 있도록 후보 3개를 payload 에 포함한 별도 이벤트를 즉시 emit.
      const choices = this.xpService.generateStatUpgradeChoices(3);
      events.push({
        type: 'level_up_choices_offered',
        newLevel: this.level,
        isMilestone: xpResult.milestoneReached,
        choices,
      });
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
