// SkillPanel — world-injected UI component for skill buttons (task-006 Phase 6c).
// ADR-013 원칙: gameState singleton 의존 제거. constructor 에 IWorld 주입.

import Phaser from 'phaser';
import { eventManager } from '../managers/EventManager';
import { getSkill, getSkillUnlockLevel } from '../domain/data/SkillData';
import { LAYOUT } from '../config/Constants';
import type { IWorld } from '../presentation/interfaces/IWorld';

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
  cooldownTotal: number;
}

export class SkillPanel {
  private scene: Phaser.Scene;
  private world: IWorld;
  private container: Phaser.GameObjects.Container;
  private skillButtons: SkillButton[] = [];

  constructor(scene: Phaser.Scene, world: IWorld, config?: Partial<SkillPanelConfig>) {
    this.scene = scene;
    this.world = world;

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

    eventManager.on('hero:skill_key_pressed', ({ skillKey }) => {
      const key = skillKey as SkillKey;
      if (!this.isLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        this.useSkill(key);
      }
    });
  }

  update(_time: number, _delta: number): void {
    this.updateCooldowns();
  }

  private createSkillButton(x: number, y: number, key: SkillKey): SkillButton {
    const heroType = this.world.getHeroType();
    const skill = getSkill(heroType, key);

    const buttonContainer = this.scene.add.container(x, y).setDepth(103);

    const bg = this.scene.add.image(0, 0, 'btn_blue_square').setScale(1.2);
    bg.setInteractive({ useHandCursor: true });

    const iconKeys: Record<SkillKey, string> = {
      Q: 'icon_01', W: 'icon_02', E: 'icon_03', R: 'icon_01',
    };
    const icon = this.scene.add.image(0, -8, iconKeys[key]).setScale(0.6);

    if (this.isLocked(key)) {
      icon.setTint(0x666666);
      bg.setTint(0x888888);
    }

    const keyLabel = this.scene.add.text(-22, -22, key, {
      font: 'bold 14px Arial', color: '#ffd700', stroke: '#000000', strokeThickness: 3,
    });
    keyLabel.setOrigin(0.5, 0.5);

    const nameLabel = this.scene.add.text(0, 20, skill.name.substring(0, 2), {
      font: 'bold 10px Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    });
    nameLabel.setOrigin(0.5, 0.5);

    const cooldownOverlay = this.scene.add.graphics();

    const cooldownText = this.scene.add.text(0, 0, '', {
      font: 'bold 20px Arial', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 0.5).setVisible(false);

    buttonContainer.add([bg, icon, keyLabel, nameLabel, cooldownOverlay, cooldownText]);

    const skillButton: SkillButton = {
      key, container: buttonContainer, background: bg, cooldownOverlay, cooldownText, keyLabel,
      cooldownTotal: skill.cooldown,
    };

    bg.on('pointerdown', () => {
      if (!this.isLocked(key) && this.world.getSkillCooldown(key) <= 0 && !this.world.isPaused() && !this.world.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
        this.useSkill(key);
      }
    });

    bg.on('pointerup', () => {
      if (!this.isLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.setTexture('btn_blue_square');
      }
    });

    bg.on('pointerover', () => {
      if (!this.isLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.setTint(0xcccccc);
      }
    });
    bg.on('pointerout', () => {
      if (!this.isLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.clearTint();
        bg.setTexture('btn_blue_square');
      }
    });

    this.container.add(buttonContainer);
    return skillButton;
  }

  private isLocked(key: SkillKey): boolean {
    return this.world.getLevel() < getSkillUnlockLevel(this.world.getHeroType(), key);
  }

  private useSkill(key: SkillKey): void {
    if (this.isLocked(key)) {
      console.log(`[Skill] ${key} skill locked until level ${getSkillUnlockLevel(this.world.getHeroType(), key)}`);
      return;
    }
    console.log(`[Skill] Using skill ${key}`);
    this.world.useSkill(key);
    eventManager.emit('hero:skill_used', { skillKey: key, damage: 0, targetsHit: 0 });
  }

  private updateCooldowns(): void {
    this.skillButtons.forEach((button) => {
      if (this.isLocked(button.key)) {
        button.cooldownText.setText('Lv.6');
        button.cooldownText.setVisible(true);
        button.background.setTint(0x888888);
        button.cooldownOverlay.clear();
        return;
      }

      const cd = this.world.getSkillCooldown(button.key);

      if (cd > 0) {
        const remaining = Math.ceil(cd / 1000);
        button.cooldownText.setText(remaining.toString());
        button.cooldownText.setVisible(true);
        button.background.setTint(0x666666);

        const totalCd = button.cooldownTotal * this.world.getCooldownMultiplier();
        const percent = Math.min(1, cd / Math.max(1, totalCd));
        this.drawCooldownOverlay(button.cooldownOverlay, percent);
      } else {
        button.background.clearTint();
        button.cooldownOverlay.clear();
        button.cooldownText.setVisible(false);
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
    this.skillButtons.forEach(button => button.container.destroy());
    this.skillButtons = [];
    this.container.destroy();
  }
}
