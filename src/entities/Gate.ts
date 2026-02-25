// Gate Entity - Defense target (Gate of Transcendence)
// Gate HP/maxHp is owned by the Gate entity (separated from GameStateManager)

import Phaser from 'phaser';
import { Entity, EntityConfig } from './Entity';
import { dataManager } from '../managers/DataManager';
import { eventManager } from '../managers/EventManager';
import { gameState } from '../managers/GameStateManager';
import { COLORS } from '../config/Constants';
import type { GateStats } from '../types/GameTypes';

export interface GateConfig extends Omit<EntityConfig, 'hp' | 'maxHp'> {
  // Gate initializes HP from DataManager
}

export class Gate extends Entity {
  private healthBarGraphics: Phaser.GameObjects.Graphics;

  constructor(config: GateConfig) {
    const gateStats = dataManager.getGateStats();
    super({
      ...config,
      hp: gateStats.hp,
      maxHp: gateStats.hp,
    });

    this.sprite.setDepth(1);

    // Create health bar
    this.healthBarGraphics = this.scene.add.graphics();
    this.healthBarGraphics.setDepth(10);
    this.updateHealthBar();
  }

  update(_delta: number): void {
    this.updateHealthBar();
  }

  /**
   * Get gate stats
   */
  getStats(): GateStats {
    return {
      hp: this._hp,
      maxHp: this._maxHp,
    };
  }

  /**
   * Add HP to gate (from augments)
   */
  addMaxHp(amount: number): void {
    this._maxHp += amount;
    this._hp += amount;
  }

  takeDamage(amount: number): number {
    // Apply damage reduction from augments
    const augments = gameState.getAugments();
    let damageReduction = 0;
    for (const augment of augments) {
      if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
        damageReduction += augment.effect.damageReduction;
      }
    }

    const reducedAmount = amount * (1 - Math.min(damageReduction, 0.9)); // Max 90% reduction
    const actualDamage = Math.max(0, reducedAmount);
    this._hp = Math.max(0, this._hp - actualDamage);

    eventManager.emit('gate:damaged', {
      damage: actualDamage,
      remainingHp: this._hp,
    });

    if (this._hp <= 0) {
      this.onDeath();
    }

    return actualDamage;
  }

  heal(amount: number): number {
    const actualHeal = Math.min(this._maxHp - this._hp, amount);
    this._hp += actualHeal;
    return actualHeal;
  }

  private updateHealthBar(): void {
    const barWidth = 100;
    const barHeight = 12;
    const x = this.x - barWidth / 2;
    const y = this.y - 80;

    this.healthBarGraphics.clear();

    // Background
    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_BG, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);

    // Health
    const healthPercent = this._hp / this._maxHp;
    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_GATE, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth * healthPercent, barHeight);

    // Border
    this.healthBarGraphics.lineStyle(2, 0xffffff, 0.5);
    this.healthBarGraphics.strokeRect(x, y, barWidth, barHeight);

    // HP text would be rendered via separate text object for performance
  }

  protected onDeath(): void {
    const timeSurvived = gameState.getTime();
    eventManager.emit('gate:destroyed', { timeSurvived });
    eventManager.emit('game:over', {
      finalScore: gameState.getScore(),
      timeSurvived,
      cause: 'gate_destroyed',
    });
  }

  destroy(): void {
    this.healthBarGraphics.destroy();
    super.destroy();
  }
}

export default Gate;
