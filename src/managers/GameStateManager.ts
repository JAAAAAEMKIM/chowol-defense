// Game State Manager - Central state management
// Entity state (Hero stats, Gate HP, skillCooldowns) has been moved to respective entities
// This manager handles global game state only

import { XP_CONFIG, SCORE_CONFIG } from '../config/Constants';
import { eventManager } from './EventManager';
import { getRandomStatUpgrades } from '../data/UpgradeData';
import { dataManager } from './DataManager';
import type { GameState, HeroStats, GateStats, Augment, EnemyType, DifficultyState, SessionStats, Lane, HeroType } from '../types/GameTypes';
import type { Hero } from '../entities/Hero';
import type { Gate } from '../entities/Gate';

class GameStateManager {
  private state: GameState;
  private static instance: GameStateManager;

  // Registered entity instances for backward compatibility
  private _heroEntity: Hero | null = null;
  private _gateEntity: Gate | null = null;

  // Cached hero lane for backward compatibility (delegates to scene's currentLane)
  private _heroLane: Lane = 'mid';

  // Internal gate state (used when no Gate entity is registered)
  private _gateHp: number = 2000;
  private _gateMaxHp: number = 2000;

  // Internal hero stats (used when no Hero entity is registered, e.g., in tests)
  private _heroStats: HeroStats = {
    hp: 500,
    maxHp: 500,
    atk: 40,
    atkSpeed: 0.8,
    critChance: 0.1,
    critDamage: 1.5,
    def: 10,
    range: 200,
  };

  // Internal skill cooldowns (used when no Hero entity is registered, e.g., in tests)
  private _skillCooldowns: Record<'Q' | 'W' | 'E' | 'R', number> = {
    Q: 0,
    W: 0,
    E: 0,
    R: 0,
  };

  private constructor() {
    this.state = this.createInitialState();
  }

  static getInstance(): GameStateManager {
    if (!GameStateManager.instance) {
      GameStateManager.instance = new GameStateManager();
    }
    return GameStateManager.instance;
  }

  private createInitialState(): GameState {
    return {
      selectedHeroType: 'knight', // Default hero type
      score: 0,
      time: 0,
      level: 1,
      xp: 0,
      xpToNextLevel: XP_CONFIG.BASE_XP_TO_LEVEL,
      augments: [],
      difficulty: {
        hpMultiplier: 1,
        spawnRateMultiplier: 1,
        eliteChance: 0.1,
        isBreakthroughReached: false,
      },
      isPaused: false,
      isGameOver: false,
      killCount: {
        basic: 0,
        rush: 0,
        tank: 0,
        split: 0,
      },
      wave: 1,
    };
  }

  reset(): void {
    this.state = this.createInitialState();
    this._heroEntity = null;
    this._gateEntity = null;
    this._heroLane = 'mid';
    // Reset internal gate state from DataManager
    const gateStats = dataManager.getGateStats();
    this._gateHp = gateStats.hp;
    this._gateMaxHp = gateStats.hp;
    // Reset internal hero stats from DataManager
    const heroStats = dataManager.getHeroStats(this.state.selectedHeroType);
    this._heroStats = {
      ...heroStats,
      maxHp: heroStats.hp,
    };
    // Reset internal skill cooldowns
    this._skillCooldowns = { Q: 0, W: 0, E: 0, R: 0 };
  }

  // ========== Entity Registration ==========

  /**
   * Register hero entity for backward compatibility with getHero() calls
   */
  registerHero(hero: Hero): void {
    this._heroEntity = hero;
  }

  /**
   * Register gate entity for backward compatibility with getGate() calls
   */
  registerGate(gate: Gate): void {
    this._gateEntity = gate;
  }

  /**
   * Get registered hero entity
   */
  getHeroEntity(): Hero | null {
    return this._heroEntity;
  }

  /**
   * Get registered gate entity
   */
  getGateEntity(): Gate | null {
    return this._gateEntity;
  }

  // ========== Getters ==========

  getState(): Readonly<GameState> {
    return this.state;
  }

  /**
   * Get hero stats - delegates to registered Hero entity or returns internal state
   */
  getHero(): Readonly<HeroStats> {
    if (this._heroEntity) {
      return this._heroEntity.getStats();
    }
    // Fallback: return internal hero stats (for tests and when no hero entity is registered)
    return this._heroStats;
  }

  /**
   * Get gate stats - delegates to registered Gate entity or returns internal state
   */
  getGate(): Readonly<GateStats> {
    if (this._gateEntity) {
      return this._gateEntity.getStats();
    }
    // Fallback: return internal gate state
    return {
      hp: this._gateHp,
      maxHp: this._gateMaxHp,
    };
  }

  getScore(): number {
    return this.state.score;
  }

  getTime(): number {
    return this.state.time;
  }

  getLevel(): number {
    return this.state.level;
  }

  /**
   * Set level directly (for practice mode)
   */
  setLevel(level: number): void {
    this.state.level = Math.max(1, Math.floor(level));
  }

  getXP(): number {
    return this.state.xp;
  }

  getXPToNextLevel(): number {
    return this.state.xpToNextLevel;
  }

  getAugments(): readonly Augment[] {
    return this.state.augments;
  }

  getDifficulty(): Readonly<DifficultyState> {
    return this.state.difficulty;
  }

  isPaused(): boolean {
    return this.state.isPaused;
  }

  isGameOver(): boolean {
    return this.state.isGameOver;
  }

  /**
   * Get hero lane - for backward compatibility
   * Prefer using scene's currentLane directly
   */
  getHeroLane(): Lane {
    if (this._heroEntity) {
      return this._heroEntity.getLane();
    }
    return this._heroLane;
  }

  /**
   * Set hero lane - for backward compatibility
   * Prefer setting on Hero entity directly
   */
  setHeroLane(lane: Lane): void {
    this._heroLane = lane;
    if (this._heroEntity) {
      this._heroEntity.setLane(lane);
    }
  }

  getWave(): number {
    return this.state.wave;
  }

  setWave(wave: number): void {
    this.state.wave = wave;
  }

  /**
   * Get skill cooldown - delegates to Hero entity or returns internal state
   */
  getSkillCooldown(key: 'Q' | 'W' | 'E' | 'R'): number {
    if (this._heroEntity) {
      return this._heroEntity.getSkillCooldown(key);
    }
    // Fallback: return internal skill cooldowns (for tests and when no hero entity is registered)
    return this._skillCooldowns[key];
  }

  /**
   * Set skill cooldown - delegates to Hero entity or updates internal state
   */
  setSkillCooldown(key: 'Q' | 'W' | 'E' | 'R', cooldown: number): void {
    if (this._heroEntity) {
      this._heroEntity.setSkillCooldown(key, cooldown);
    } else {
      // Fallback: update internal skill cooldowns (for tests and when no hero entity is registered)
      this._skillCooldowns[key] = Math.max(0, cooldown);
    }
  }

  getSelectedHeroType(): HeroType {
    return this.state.selectedHeroType;
  }

  setSelectedHeroType(heroType: HeroType): void {
    this.state.selectedHeroType = heroType;
    console.log(`[GameState] Selected hero type: ${heroType}`);
  }

  // ========== Setters / Mutations ==========

  addXP(amount: number): boolean {
    // Apply XP boost from augments
    const xpBoost = this.getXPBoostMultiplier();
    const boostedAmount = Math.floor(amount * xpBoost);

    this.state.xp += boostedAmount;
    eventManager.emit('xp:gained', { amount: boostedAmount, total: this.state.xp });

    if (this.state.xp >= this.state.xpToNextLevel) {
      this.levelUp();
      return true;
    }
    return false;
  }

  /**
   * Calculate XP boost multiplier from augments
   */
  private getXPBoostMultiplier(): number {
    let multiplier = 1;
    for (const augment of this.state.augments) {
      const effect = augment.effect;
      if (effect.type === 'xp_boost') {
        multiplier += effect.value;
      }
    }
    return multiplier;
  }

  private levelUp(): void {
    this.state.xp -= this.state.xpToNextLevel;
    this.state.level += 1;
    this.state.xpToNextLevel = Math.floor(
      XP_CONFIG.BASE_XP_TO_LEVEL * Math.pow(XP_CONFIG.XP_SCALE_PER_LEVEL, this.state.level - 1)
    );

    // Emit level up event with stat upgrade choices
    const choices = getRandomStatUpgrades(3);
    console.log(`[GameState] Level up! Now level ${this.state.level}`);
    eventManager.emit('hero:level_up', { newLevel: this.state.level, choices });
  }

  addScore(amount: number): void {
    this.state.score += amount;
    eventManager.emit('score:updated', { score: this.state.score, delta: amount });
  }

  updateTime(delta: number): void {
    this.state.time += delta;
  }

  /**
   * Damage gate - delegates to Gate entity or uses internal state
   */
  damageGate(amount: number): void {
    if (this._gateEntity) {
      this._gateEntity.takeDamage(amount);
      return;
    }

    // Use internal gate state
    // Apply damage reduction from augments
    let damageReduction = 0;
    for (const augment of this.state.augments) {
      if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
        damageReduction += augment.effect.damageReduction;
      }
    }

    const reducedAmount = amount * (1 - Math.min(damageReduction, 0.9)); // Max 90% reduction
    const actualDamage = Math.max(0, reducedAmount);
    this._gateHp = Math.max(0, this._gateHp - actualDamage);

    eventManager.emit('gate:damaged', {
      damage: actualDamage,
      remainingHp: this._gateHp,
    });

    if (this._gateHp <= 0) {
      this.state.isGameOver = true;
      eventManager.emit('gate:destroyed', { timeSurvived: this.state.time });
      eventManager.emit('game:over', {
        finalScore: this.state.score,
        timeSurvived: this.state.time,
        cause: 'gate_destroyed',
      });
    }
  }

  /**
   * Heal gate - delegates to Gate entity or uses internal state
   */
  healGate(amount: number): void {
    if (this._gateEntity) {
      this._gateEntity.heal(amount);
      return;
    }
    // Use internal gate state
    this._gateHp = Math.min(this._gateMaxHp, this._gateHp + amount);
  }

  recordKill(type: EnemyType): void {
    this.state.killCount[type] += 1;
  }

  /**
   * Update hero stat - delegates to Hero entity or updates internal state
   */
  updateHeroStat<K extends keyof HeroStats>(stat: K, value: HeroStats[K]): void {
    if (this._heroEntity) {
      this._heroEntity.updateStat(stat, value);
    } else {
      // Update internal hero stats (for tests and when no hero entity is registered)
      this._heroStats[stat] = value;
    }
  }

  addAugment(augment: Augment): number {
    if (this.state.augments.length < 4) {
      this.state.augments.push(augment);
      const slot = this.state.augments.length - 1;

      // Apply augment effect immediately
      this.applyAugmentEffect(augment);

      eventManager.emit('augment:selected', { augment, slot });
      return slot;
    }
    return -1; // Slots full
  }

  /**
   * Apply augment effect to game state / entities
   */
  private applyAugmentEffect(augment: Augment): void {
    const effect = augment.effect;
    console.log(`[Augment] Applying effect: ${augment.name}`, effect);

    switch (effect.type) {
      case 'stat_boost':
        this.applyStatBoost(effect);
        break;

      case 'xp_boost':
        // XP boost is handled during XP gain calculation
        console.log(`[Augment] XP boost +${effect.value * 100}% stored`);
        break;

      case 'gate_boost':
        if (effect.value > 0) {
          // Positive value = add HP
          if (this._gateEntity) {
            this._gateEntity.addMaxHp(effect.value);
          } else {
            this._gateMaxHp += effect.value;
            this._gateHp += effect.value;
          }
          console.log(`[Augment] Gate HP +${effect.value}`);
        }
        // damageReduction is handled in damageGate()
        if (effect.damageReduction) {
          console.log(`[Augment] Gate damage reduction ${effect.damageReduction * 100}% stored`);
        }
        break;

      case 'cooldown_reduction':
        // Cooldown reduction is handled in skill usage
        console.log(`[Augment] Cooldown reduction ${effect.value * 100}% stored`);
        break;

      case 'lifesteal':
      case 'on_kill':
      case 'conditional':
      case 'aura':
        // These are handled dynamically during gameplay
        console.log(`[Augment] Dynamic effect stored: ${effect.type}`);
        break;

      // Projectile modifications - handled in GameScene
      case 'projectile_multi':
      case 'projectile_pierce':
      case 'projectile_explosive':
      case 'projectile_split':
      case 'projectile_homing':
        console.log(`[Augment] Projectile effect stored: ${effect.type}`);
        break;

      // Magic effects - handled in GameScene
      case 'magic_chain':
      case 'magic_burn':
      case 'magic_periodic':
        console.log(`[Augment] Magic effect stored: ${effect.type}`);
        break;

      // Secondary weapons - handled in GameScene
      case 'secondary_orbital':
      case 'secondary_drone':
      case 'secondary_mirror':
      case 'secondary_melee':
        console.log(`[Augment] Secondary weapon stored: ${effect.type}`);
        break;

      // Gate defense
      case 'gate_reflect':
        console.log(`[Augment] Gate reflect damage: ${effect.damage}`);
        break;

      case 'gate_aura':
        console.log(`[Augment] Gate aura: ${effect.effect} in ${effect.range}px range`);
        break;

      case 'gate_turret':
        console.log(`[Augment] Gate turret: ${effect.damage}x damage, ${effect.interval}ms interval`);
        break;

      case 'gate_regen':
        // Regen is handled in update loop
        console.log(`[Augment] Gate regen: ${effect.hpPerSec}/sec, shield: ${effect.shield || 0}`);
        if (effect.shield) {
          if (this._gateEntity) {
            this._gateEntity.addMaxHp(effect.shield);
          } else {
            this._gateMaxHp += effect.shield;
            this._gateHp += effect.shield;
          }
        }
        break;
    }
  }

  /**
   * Apply stat boost from augment to Hero entity or internal stats
   */
  private applyStatBoost(effect: { stat?: string; value: number; isPercent?: boolean }): void {
    if (!effect.stat) return;

    const stat = effect.stat as keyof HeroStats;
    const heroStats = this.getHero();
    const currentValue = heroStats[stat];

    if (typeof currentValue !== 'number') return;

    let newValue: number;
    if (effect.isPercent) {
      newValue = currentValue * (1 + effect.value);
    } else {
      newValue = currentValue + effect.value;
    }

    this.updateHeroStat(stat, newValue as HeroStats[typeof stat]);
    console.log(`[Augment] ${stat}: ${currentValue} -> ${newValue}`);
  }

  replaceAugment(slot: number, newAugment: Augment): void {
    if (slot >= 0 && slot < this.state.augments.length) {
      const oldAugment = this.state.augments[slot];
      this.state.augments[slot] = newAugment;
      eventManager.emit('augment:replaced', { oldAugment, newAugment, slot });
    }
  }

  removeAugment(id: string): boolean {
    const index = this.state.augments.findIndex((a) => a.id === id);
    if (index >= 0) {
      const removed = this.state.augments.splice(index, 1)[0];
      eventManager.emit('augment:removed', { augment: removed, slot: index });
      return true;
    }
    return false;
  }

  clearAllAugments(): void {
    this.state.augments = [];
    eventManager.emit('augment:cleared', {});
  }

  updateDifficulty(updates: Partial<DifficultyState>): void {
    Object.assign(this.state.difficulty, updates);

    if (updates.isBreakthroughReached && !this.state.difficulty.isBreakthroughReached) {
      eventManager.emit('difficulty:breakthrough', { time: this.state.time });
    }
  }

  setPaused(paused: boolean): void {
    this.state.isPaused = paused;
    const timestamp = Date.now();

    if (paused) {
      eventManager.emit('game:paused', { timestamp });
    } else {
      eventManager.emit('game:resumed', { timestamp });
    }
  }

  setGameOver(): void {
    this.state.isGameOver = true;
  }

  // Generate session stats for analytics
  getSessionStats(): SessionStats {
    const finalScore = this.calculateFinalScore();

    return {
      killsByType: { ...this.state.killCount },
      timeSurvived: this.state.time,
      augmentsChosen: this.state.augments.map((a) => a.id),
      causeOfDeath: 'gate_destroyed',
      finalScore,
      finalLevel: this.state.level,
    };
  }

  /**
   * Calculate final score with formula:
   * Final Score = (Kill Score + Time Score) * Augment Multiplier + Breakthrough Bonus
   */
  private calculateFinalScore(): number {
    const killScore = this.state.score; // Already tracked from kills
    const timeScore = this.calculateTimeScore();
    const augmentMultiplier = this.calculateAugmentMultiplier();
    const breakthroughBonus = this.state.time >= 600000 ? SCORE_CONFIG.BREAKTHROUGH_BONUS : 0;

    const baseScore = (killScore + timeScore) * augmentMultiplier;
    const finalScore = Math.floor(baseScore + breakthroughBonus);

    console.log('[Score] Kill Score:', killScore);
    console.log('[Score] Time Score:', timeScore);
    console.log('[Score] Augment Multiplier:', augmentMultiplier.toFixed(2));
    console.log('[Score] Breakthrough Bonus:', breakthroughBonus);
    console.log('[Score] Final Score:', finalScore);

    return finalScore;
  }

  /**
   * Calculate time score based on survival duration
   * 0-10 min: seconds * 1
   * 10+ min: seconds * 5
   */
  private calculateTimeScore(): number {
    const totalSeconds = Math.floor(this.state.time / 1000);
    const tenMinutesInSeconds = 600;

    if (totalSeconds <= tenMinutesInSeconds) {
      return totalSeconds * SCORE_CONFIG.TIME_WEIGHT_PHASE_1;
    } else {
      const phase1Score = tenMinutesInSeconds * SCORE_CONFIG.TIME_WEIGHT_PHASE_1;
      const phase2Seconds = totalSeconds - tenMinutesInSeconds;
      const phase2Score = phase2Seconds * SCORE_CONFIG.TIME_WEIGHT_PHASE_2;
      return phase1Score + phase2Score;
    }
  }

  /**
   * Calculate augment multiplier
   * 1 + (0.05 * silver) + (0.10 * gold) + (0.20 * platinum)
   */
  private calculateAugmentMultiplier(): number {
    const augmentCounts = {
      silver: 0,
      gold: 0,
      platinum: 0,
    };

    this.state.augments.forEach((augment) => {
      augmentCounts[augment.tier] += 1;
    });

    const multiplier = 1 +
      (augmentCounts.silver * SCORE_CONFIG.AUGMENT_BONUS.silver) +
      (augmentCounts.gold * SCORE_CONFIG.AUGMENT_BONUS.gold) +
      (augmentCounts.platinum * SCORE_CONFIG.AUGMENT_BONUS.platinum);

    return multiplier;
  }
}

export const gameState = GameStateManager.getInstance();
export default GameStateManager;
