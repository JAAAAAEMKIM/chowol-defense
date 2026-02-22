// Enemy Base Class - Common enemy functionality

import Phaser from 'phaser';
import { Entity, EntityConfig } from '../Entity';
import { gameState } from '../../managers/GameStateManager';
import { eventManager } from '../../managers/EventManager';
import { COLORS } from '../../config/Constants';
import type { EnemyType } from '../../types/GameTypes';

export interface EnemyConfig extends EntityConfig {
  enemyType: EnemyType;
  speed: number;
  atk: number;
  isElite?: boolean;
  xpValue: number;
  scoreValue: number;
}

export class Enemy extends Entity {
  protected enemyType: EnemyType;
  protected speed: number;
  protected atk: number;
  protected isElite: boolean;
  protected xpValue: number;
  protected scoreValue: number;
  protected healthBarGraphics: Phaser.GameObjects.Graphics;

  constructor(config: EnemyConfig) {
    super(config);

    this.enemyType = config.enemyType;
    this.speed = config.speed;
    this.atk = config.atk;
    this.isElite = config.isElite ?? false;
    this.xpValue = config.xpValue;
    this.scoreValue = config.scoreValue;

    // Elite visual
    if (this.isElite) {
      this.sprite.setTint(COLORS.ELITE_TINT);
      this.sprite.setScale(1.3);
    }

    // Health bar
    this.healthBarGraphics = this.scene.add.graphics();
    this.healthBarGraphics.setDepth(15);
  }

  getType(): EnemyType {
    return this.enemyType;
  }

  getAtk(): number {
    return this.atk;
  }

  getSpeed(): number {
    return this.speed;
  }

  isEliteEnemy(): boolean {
    return this.isElite;
  }

  update(delta: number): void {
    if (!this.active) return;

    // Move toward gate (left)
    const moveAmount = this.speed * (delta / 1000);
    this.x -= moveAmount;

    // Update health bar position
    this.updateHealthBar();
  }

  private updateHealthBar(): void {
    const barWidth = 40;
    const barHeight = 4;
    const x = this.x - barWidth / 2;
    const y = this.y - 25;

    this.healthBarGraphics.clear();

    // Only show if damaged
    if (this._hp < this._maxHp) {
      // Background
      this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_BG, 1);
      this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);

      // Health
      const healthPercent = this._hp / this._maxHp;
      this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_ENEMY, 1);
      this.healthBarGraphics.fillRect(x, y, barWidth * healthPercent, barHeight);
    }
  }

  protected onDamaged(amount: number): void {
    super.onDamaged(amount);

    // Restore elite tint after flash
    if (this.isElite) {
      this.scene.time.delayedCall(100, () => {
        if (!this.isDestroyed && this.active) {
          this.sprite.setTint(COLORS.ELITE_TINT);
        }
      });
    }
  }

  protected onDeath(): void {
    // Grant rewards
    gameState.addXP(this.xpValue);
    gameState.addScore(Math.floor(this.scoreValue * (this.isElite ? 2.5 : 1)));
    gameState.recordKill(this.enemyType);

    eventManager.emit('enemy:killed', {
      enemyId: this.sprite.name || `enemy_${Date.now()}`,
      type: this.enemyType,
      isElite: this.isElite,
      xpGained: this.xpValue,
    });

    // Handle special death effects in subclasses
    this.onDeathEffect();

    // Return to pool / destroy
    this.release();
  }

  protected onDeathEffect(): void {
    // Override in subclasses (e.g., SplitEnemy spawns children)
  }

  // Return enemy to pool
  release(): void {
    this.sprite.setActive(false);
    this.sprite.setVisible(false);
    this.healthBarGraphics.clear();

    // Disable physics if exists
    const body = this.sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.enable = false;
    }
  }

  // Reactivate from pool
  activate(x: number, y: number, hpMultiplier: number = 1, isElite: boolean = false): void {
    this.x = x;
    this.y = y;
    this._maxHp = Math.floor(this._maxHp * hpMultiplier);
    this._hp = this._maxHp;
    this.isElite = isElite;
    this.isDestroyed = false;

    this.sprite.setActive(true);
    this.sprite.setVisible(true);

    if (isElite) {
      this.sprite.setTint(COLORS.ELITE_TINT);
      this.sprite.setScale(1.3);
      this.xpValue *= 2;
      this.scoreValue *= 2.5;
    } else {
      this.sprite.clearTint();
      this.sprite.setScale(1);
    }

    // Enable physics if exists
    const body = this.sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.enable = true;
    }
  }

  destroy(): void {
    this.healthBarGraphics.destroy();
    super.destroy();
  }
}

export default Enemy;
