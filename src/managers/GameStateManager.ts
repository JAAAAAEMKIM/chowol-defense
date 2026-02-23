// Game State Manager - Central state management

import { HERO_STATS, GATE_STATS, XP_CONFIG, SCORE_CONFIG } from '../config/Constants';
import { eventManager } from './EventManager';
import { getRandomStatUpgrades } from '../data/UpgradeData';
import { dataManager } from './DataManager';
import type { GameState, HeroStats, GateStats, Augment, EnemyType, DifficultyState, SessionStats, Lane } from '../types/GameTypes';

class GameStateManager {
  private state: GameState;
  private static instance: GameStateManager;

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
      hero: {
        hp: HERO_STATS.HP,
        maxHp: HERO_STATS.HP,
        atk: HERO_STATS.ATK,
        atkSpeed: HERO_STATS.ATK_SPEED,
        critChance: HERO_STATS.CRIT_CHANCE,
        critDamage: HERO_STATS.CRIT_DAMAGE,
        def: HERO_STATS.DEF,
        range: HERO_STATS.RANGE,
      },
      gate: {
        hp: GATE_STATS.HP,
        maxHp: GATE_STATS.HP,
      },
      heroLane: 'mid' as Lane, // Start in middle lane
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
      skillCooldowns: {
        Q: 0,
        W: 0,
        E: 0,
        R: 0,
      },
    };
  }

  reset(): void {
    this.state = this.createInitialState();
  }

  // Getters
  getState(): Readonly<GameState> {
    return this.state;
  }

  getHero(): Readonly<HeroStats> {
    return this.state.hero;
  }

  getGate(): Readonly<GateStats> {
    return this.state.gate;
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

  getHeroLane(): Lane {
    return this.state.heroLane;
  }

  setHeroLane(lane: Lane): void {
    this.state.heroLane = lane;
  }

  getWave(): number {
    return this.state.wave;
  }

  setWave(wave: number): void {
    this.state.wave = wave;
  }

  getSkillCooldown(key: 'Q' | 'W' | 'E' | 'R'): number {
    return this.state.skillCooldowns[key];
  }

  setSkillCooldown(key: 'Q' | 'W' | 'E' | 'R', cooldown: number): void {
    this.state.skillCooldowns[key] = Math.max(0, cooldown);
  }

  getSelectedHeroType(): 'knight' | 'archer' {
    return this.state.selectedHeroType;
  }

  setSelectedHeroType(heroType: 'knight' | 'archer'): void {
    this.state.selectedHeroType = heroType;

    // DataManager에서 영웅 스탯 가져오기 (JSON 값 적용)
    if (dataManager.isReady()) {
      const heroStats = dataManager.getHeroStats(heroType);
      this.state.hero = {
        hp: heroStats.hp,
        maxHp: heroStats.hp,
        atk: heroStats.atk,
        atkSpeed: heroStats.atkSpeed,
        critChance: heroStats.critChance,
        critDamage: heroStats.critDamage,
        def: heroStats.def,
        range: heroStats.range,
      };
      console.log(`[GameState] Hero stats loaded from JSON: ATK=${heroStats.atk}, RANGE=${heroStats.range}`);
    }
  }

  // Setters / Mutations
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

  damageGate(amount: number): void {
    // 피해 감소 효과 적용 (요새 등)
    let damageReduction = 0;
    for (const augment of this.state.augments) {
      if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
        damageReduction += augment.effect.damageReduction;
      }
    }

    const reducedAmount = amount * (1 - Math.min(damageReduction, 0.9)); // 최대 90% 감소
    const actualDamage = Math.max(0, reducedAmount);
    this.state.gate.hp = Math.max(0, this.state.gate.hp - actualDamage);

    eventManager.emit('gate:damaged', {
      damage: actualDamage,
      remainingHp: this.state.gate.hp,
    });

    if (this.state.gate.hp <= 0) {
      this.setGameOver();
    }
  }

  healGate(amount: number): void {
    this.state.gate.hp = Math.min(this.state.gate.maxHp, this.state.gate.hp + amount);
  }

  recordKill(type: EnemyType): void {
    this.state.killCount[type] += 1;
  }

  updateHeroStat<K extends keyof HeroStats>(stat: K, value: HeroStats[K]): void {
    this.state.hero[stat] = value;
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
   * Apply augment effect to game state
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
          this.state.gate.maxHp += effect.value;
          this.state.gate.hp += effect.value;
          console.log(`[Augment] Gate HP +${effect.value}`);
        }
        // damageReduction은 damageGate에서 처리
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

      // 투사체 변형 - GameScene에서 처리
      case 'projectile_multi':
      case 'projectile_pierce':
      case 'projectile_explosive':
      case 'projectile_split':
      case 'projectile_homing':
        console.log(`[Augment] Projectile effect stored: ${effect.type}`);
        break;

      // 마법 효과 - GameScene에서 처리
      case 'magic_chain':
      case 'magic_burn':
      case 'magic_periodic':
        console.log(`[Augment] Magic effect stored: ${effect.type}`);
        break;

      // 보조무기 - GameScene에서 처리
      case 'secondary_orbital':
      case 'secondary_drone':
      case 'secondary_mirror':
      case 'secondary_melee':
        console.log(`[Augment] Secondary weapon stored: ${effect.type}`);
        break;

      // 문 방어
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
        // 재생은 update 루프에서 처리
        console.log(`[Augment] Gate regen: ${effect.hpPerSec}/sec, shield: ${effect.shield || 0}`);
        if (effect.shield) {
          this.state.gate.maxHp += effect.shield;
          this.state.gate.hp += effect.shield;
        }
        break;
    }
  }

  /**
   * Apply stat boost from augment
   */
  private applyStatBoost(effect: { stat?: string; value: number; isPercent?: boolean }): void {
    if (!effect.stat) return;

    const stat = effect.stat as keyof HeroStats;
    const currentValue = this.state.hero[stat];

    if (typeof currentValue !== 'number') return;

    let newValue: number;
    if (effect.isPercent) {
      newValue = currentValue * (1 + effect.value);
    } else {
      newValue = currentValue + effect.value;
    }

    this.state.hero[stat] = newValue as HeroStats[typeof stat];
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

  private setGameOver(): void {
    this.state.isGameOver = true;
    eventManager.emit('gate:destroyed', { timeSurvived: this.state.time });
    eventManager.emit('game:over', {
      finalScore: this.state.score,
      timeSurvived: this.state.time,
      cause: 'gate_destroyed',
    });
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
