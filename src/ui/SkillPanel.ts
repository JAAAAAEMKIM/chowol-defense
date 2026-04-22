// SkillPanel - Skill button UI component

import Phaser from 'phaser';
import { gameState } from '../managers/GameStateManager';
import { eventManager } from '../managers/EventManager';
import { getSkill, getSkillUnlockLevel } from '../domain/data/SkillData';
import type { HeroType } from '../types/GameTypes';
import { LAYOUT } from '../config/Constants';

export type SkillKey = 'Q' | 'W' | 'E' | 'R';

export interface SkillPanelConfig {
  x: number;
  y: number;
  skills: Array<{
    key: SkillKey;
    name: string;
    cooldown: number;
  }>;
}

interface SkillButton {
  key: SkillKey;
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Image;
  cooldownOverlay: Phaser.GameObjects.Graphics;
  cooldownText: Phaser.GameObjects.Text;
  keyLabel: Phaser.GameObjects.Text;
  isOnCooldown: boolean;
  cooldownRemaining: number;
  cooldownTotal: number;
}

export class SkillPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private skillButtons: SkillButton[] = [];

  constructor(scene: Phaser.Scene, config?: Partial<SkillPanelConfig>) {
    this.scene = scene;

    // Default position: center of bottom UI bar
    const defaultX = this.scene.scale.width / 2;
    const defaultY = LAYOUT.BOTTOM_UI_START_Y + LAYOUT.BOTTOM_UI_HEIGHT / 2;

    this.container = this.scene.add.container(config?.x ?? defaultX, config?.y ?? defaultY);
    this.container.setDepth(103);
  }

  create(): void {
    const skillKeys: SkillKey[] = ['Q', 'W', 'E', 'R'];
    const buttonSize = 60;
    const spacing = 15;
    const totalWidth = skillKeys.length * buttonSize + (skillKeys.length - 1) * spacing;
    const startX = -totalWidth / 2 + buttonSize / 2;

    skillKeys.forEach((key, index) => {
      const x = startX + index * (buttonSize + spacing);
      const button = this.createSkillButton(x, 0, key);
      this.skillButtons.push(button);
    });

    // Listen for keyboard skill usage
    eventManager.on('hero:skill_key_pressed', ({ skillKey }) => {
      const key = skillKey as SkillKey;
      const button = this.skillButtons.find(btn => btn.key === key);
      const isRLocked = key === 'R' && gameState.getLevel() < 6;
      if (button && !isRLocked && !button.isOnCooldown) {
        this.useSkill(key, button);
      }
    });
  }

  update(_time: number, delta: number): void {
    this.updateCooldowns(delta);
  }

  private createSkillButton(x: number, y: number, key: SkillKey): SkillButton {
    const heroType = gameState.getSelectedHeroType() as HeroType;
    const skill = getSkill(heroType, key);

    const buttonContainer = this.scene.add.container(x, y);
    buttonContainer.setDepth(103);

    // Background - use UI asset, scaled for 60x60
    const bg = this.scene.add.image(0, 0, 'btn_blue_square');
    bg.setScale(1.2); // Scale to fit 60x60 size
    bg.setInteractive({ useHandCursor: true });

    // Skill icon - use loaded icon assets
    const iconKeys: Record<SkillKey, string> = {
      Q: 'icon_01',
      W: 'icon_02',
      E: 'icon_03',
      R: 'icon_01', // Reuse for now
    };
    const icon = this.scene.add.image(0, -8, iconKeys[key]);
    icon.setScale(0.6);

    // Check if R skill is locked
    const isRLocked = key === 'R' && gameState.getLevel() < 6;
    if (isRLocked) {
      icon.setTint(0x666666);
      bg.setTint(0x888888);
    }

    // Key label (Q/W/E/R)
    const keyLabel = this.scene.add.text(-22, -22, key, {
      font: 'bold 14px Arial',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 3,
    });
    keyLabel.setOrigin(0.5, 0.5);

    // Skill name (abbreviated)
    const nameLabel = this.scene.add.text(0, 20, skill.name.substring(0, 2), {
      font: 'bold 10px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    nameLabel.setOrigin(0.5, 0.5);

    // Cooldown overlay
    const cooldownOverlay = this.scene.add.graphics();

    // Cooldown text
    const cooldownText = this.scene.add.text(0, 0, '', {
      font: 'bold 20px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    });
    cooldownText.setOrigin(0.5, 0.5);
    cooldownText.setVisible(false);

    buttonContainer.add([bg, icon, keyLabel, nameLabel, cooldownOverlay, cooldownText]);

    const skillButton: SkillButton = {
      key,
      container: buttonContainer,
      background: bg,
      cooldownOverlay,
      cooldownText,
      keyLabel,
      isOnCooldown: false,
      cooldownRemaining: 0,
      cooldownTotal: skill.cooldown,
    };

    // Touch handler
    bg.on('pointerdown', () => {
      const isRLocked = key === 'R' && gameState.getLevel() < 6;
      if (!isRLocked && !skillButton.isOnCooldown && !gameState.isPaused() && !gameState.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
        this.useSkill(key, skillButton);
      }
    });

    bg.on('pointerup', () => {
      const isRLocked = key === 'R' && gameState.getLevel() < 6;
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.setTexture('btn_blue_square');
      }
    });

    // Visual feedback
    bg.on('pointerover', () => {
      const isRLocked = key === 'R' && gameState.getLevel() < 6;
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.setTint(0xcccccc);
      }
    });
    bg.on('pointerout', () => {
      const isRLocked = key === 'R' && gameState.getLevel() < 6;
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.clearTint();
        bg.setTexture('btn_blue_square');
      }
    });

    // Add button container to main container
    this.container.add(buttonContainer);

    return skillButton;
  }

  private useSkill(key: SkillKey, button: SkillButton): void {
    // Check if R skill is locked
    if (gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key)) {
      console.log(`[Skill] ${key} skill locked until level ${getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key)}`);
      return;
    }

    console.log(`[Skill] Using skill ${key}`);

    // Calculate cooldown reduction from augments
    let cooldownReduction = 0;
    const augments = gameState.getAugments();
    for (const augment of augments) {
      const effect = augment.effect;
      if (effect.type === 'cooldown_reduction') {
        cooldownReduction += effect.value;
      }
      // stat_boost with cooldownReduction (e.g., transcendence)
      if (effect.type === 'stat_boost' && effect.cooldownReduction) {
        cooldownReduction += effect.cooldownReduction;
      }
    }
    // Cap at 90% reduction
    cooldownReduction = Math.min(cooldownReduction, 0.9);

    // Start cooldown with reduction applied
    button.isOnCooldown = true;
    const actualCooldown = button.cooldownTotal * (1 - cooldownReduction);
    button.cooldownRemaining = actualCooldown;
    button.background.setTint(0x666666);
    button.cooldownText.setVisible(true);

    // Store cooldown in game state
    gameState.setSkillCooldown(key, actualCooldown);

    // Emit event for GameScene to handle actual skill effect
    eventManager.emit('hero:skill_used', {
      skillKey: key,
      damage: 0, // Will be calculated in GameScene
      targetsHit: 0,
    });
  }

  private updateCooldowns(delta: number): void {
    this.skillButtons.forEach((button) => {
      // Check if R skill is locked
      const isRLocked = button.key === 'R' && gameState.getLevel() < 6;

      if (isRLocked) {
        // Show lock text instead of cooldown
        button.cooldownText.setText('Lv.6');
        button.cooldownText.setVisible(true);
        button.background.setTint(0x888888);
        button.cooldownOverlay.clear();
        return;
      }

      // Sync with gameState
      const stateCooldown = gameState.getSkillCooldown(button.key);

      if (stateCooldown > 0) {
        button.isOnCooldown = true;
        button.cooldownRemaining = stateCooldown;

        // Update gameState cooldown
        gameState.setSkillCooldown(button.key, stateCooldown - delta);

        // Update cooldown display
        const remaining = Math.ceil(button.cooldownRemaining / 1000);
        button.cooldownText.setText(remaining.toString());
        button.cooldownText.setVisible(true);
        button.background.setTint(0x666666);

        // Radial cooldown overlay
        const percent = button.cooldownRemaining / button.cooldownTotal;
        this.drawCooldownOverlay(button.cooldownOverlay, percent);
      } else if (button.isOnCooldown) {
        // Cooldown complete
        button.isOnCooldown = false;
        button.cooldownRemaining = 0;
        button.background.clearTint();
        button.cooldownOverlay.clear();
        button.cooldownText.setVisible(false);
        gameState.setSkillCooldown(button.key, 0);
      }
    });
  }

  private drawCooldownOverlay(graphics: Phaser.GameObjects.Graphics, percent: number): void {
    graphics.clear();
    graphics.fillStyle(0x000000, 0.6);
    graphics.slice(0, 0, 40, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + 360 * percent), true);
    graphics.fillPath();
  }

  destroy(): void {
    eventManager.removeAllListeners('hero:skill_key_pressed');
    this.skillButtons.forEach(button => {
      button.container.destroy();
    });
    this.skillButtons = [];
    this.container.destroy();
  }
}
