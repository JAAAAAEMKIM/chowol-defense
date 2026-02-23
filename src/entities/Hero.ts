// Hero Entity - Abstract base class for player characters

import Phaser from 'phaser';
import { Entity, EntityConfig } from './Entity';
import { gameState } from '../managers/GameStateManager';
import { COLORS } from '../config/Constants';
import type { Enemy } from './enemies/Enemy';

export interface HeroConfig extends Omit<EntityConfig, 'hp' | 'maxHp'> {
  // Hero uses gameState for HP
}

export type AttackType = 'melee_aoe' | 'ranged_single';

export abstract class Hero extends Entity {
  private healthBarGraphics: Phaser.GameObjects.Graphics;
  protected attackRange: number;

  constructor(config: HeroConfig) {
    const heroStats = gameState.getHero();
    super({
      ...config,
      hp: heroStats.hp,
      maxHp: heroStats.maxHp,
    });

    this.attackRange = heroStats.range;
    this.sprite.setDepth(5);

    // Create health bar
    this.healthBarGraphics = this.scene.add.graphics();
    this.healthBarGraphics.setDepth(10);
    this.updateHealthBar();
  }

  get range(): number {
    return this.attackRange;
  }

  update(_delta: number): void {
    // Hero is stationary, auto-attack handled by CombatSystem
    this.updateHealthBar();
  }

  private updateHealthBar(): void {
    const barWidth = 60;
    const barHeight = 8;
    const x = this.x - barWidth / 2;
    const y = this.y - 45;

    this.healthBarGraphics.clear();

    // Background
    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_BG, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);

    // Health (hero is invincible in MVP, always full)
    this.healthBarGraphics.fillStyle(COLORS.HEALTH_BAR_HERO, 1);
    this.healthBarGraphics.fillRect(x, y, barWidth, barHeight);
  }

  // Hero is invincible in MVP
  takeDamage(_amount: number): number {
    return 0; // No damage taken
  }

  destroy(): void {
    this.healthBarGraphics.destroy();
    super.destroy();
  }

  // Abstract methods for hero type-specific behavior
  abstract getAttackType(): AttackType;
  abstract performBasicAttack(targets: Enemy[]): void;
}

export default Hero;
