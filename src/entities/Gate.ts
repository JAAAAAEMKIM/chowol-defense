// Gate Entity - Defense target (Gate of Transcendence)

import Phaser from 'phaser';
import { Entity, EntityConfig } from './Entity';
import { gameState } from '../managers/GameStateManager';
import { eventManager } from '../managers/EventManager';
import { COLORS } from '../config/Constants';

export interface GateConfig extends Omit<EntityConfig, 'hp' | 'maxHp'> {
  // Gate uses gameState for HP
}

export class Gate extends Entity {
  private healthBarGraphics: Phaser.GameObjects.Graphics;

  constructor(config: GateConfig) {
    const gateStats = gameState.getGate();
    super({
      ...config,
      hp: gateStats.hp,
      maxHp: gateStats.maxHp,
    });

    this.sprite.setDepth(1);

    // Create health bar
    this.healthBarGraphics = this.scene.add.graphics();
    this.healthBarGraphics.setDepth(10);
    this.updateHealthBar();
  }

  update(_delta: number): void {
    // Sync with game state
    const gateStats = gameState.getGate();
    this._hp = gateStats.hp;
    this._maxHp = gateStats.maxHp;
    this.updateHealthBar();
  }

  takeDamage(amount: number): number {
    // Delegate to gameState
    gameState.damageGate(amount);
    return amount;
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
    eventManager.emit('gate:destroyed', { timeSurvived: gameState.getTime() });
  }

  destroy(): void {
    this.healthBarGraphics.destroy();
    super.destroy();
  }
}

export default Gate;
