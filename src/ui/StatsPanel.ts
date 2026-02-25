// StatsPanel - Stats display UI component

import Phaser from 'phaser';
import { gameState } from '../managers/GameStateManager';

export interface StatsPanelConfig {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class StatsPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private config: StatsPanelConfig;

  // Text elements
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private atkText!: Phaser.GameObjects.Text;
  private critText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, config: StatsPanelConfig) {
    this.scene = scene;
    this.config = config;
    this.container = this.scene.add.container(config.x, config.y);
  }

  create(): void {
    const { width, height } = this.config;
    const centerX = width / 2;

    // Background panel
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x1a1a2e, 0.9);
    bg.fillRoundedRect(0, 0, width, height, 8);
    bg.lineStyle(2, 0x444444, 1);
    bg.strokeRoundedRect(0, 0, width, height, 8);
    this.container.add(bg);

    // Title
    const title = this.scene.add.text(centerX, 20, '영웅 상태', {
      font: 'bold 20px Arial',
      color: '#ffd700',
    });
    title.setOrigin(0.5, 0);
    this.container.add(title);

    // Level
    this.levelText = this.scene.add.text(20, 50, 'Lv. 1', {
      font: 'bold 18px Arial',
      color: '#ffd700',
    });
    this.container.add(this.levelText);

    // HP
    this.hpText = this.scene.add.text(20, 80, 'HP: 0/0', {
      font: '16px Arial',
      color: '#2ecc71',
    });
    this.container.add(this.hpText);

    // Attack
    this.atkText = this.scene.add.text(20, 105, 'ATK: 0', {
      font: '16px Arial',
      color: '#e74c3c',
    });
    this.container.add(this.atkText);

    // Crit
    this.critText = this.scene.add.text(20, 130, 'CRIT: 0%', {
      font: '16px Arial',
      color: '#f39c12',
    });
    this.container.add(this.critText);

    // Divider
    const divider = this.scene.add.graphics();
    divider.lineStyle(1, 0x666666, 1);
    divider.lineBetween(10, 160, width - 10, 160);
    this.container.add(divider);

    // Wave
    this.waveText = this.scene.add.text(20, 175, 'Wave 1', {
      font: 'bold 16px Arial',
      color: '#ff6b6b',
    });
    this.container.add(this.waveText);

    // Score
    this.scoreText = this.scene.add.text(20, 200, 'Score: 0', {
      font: '16px Arial',
      color: '#ffffff',
    });
    this.container.add(this.scoreText);

    this.container.setDepth(103);

    // Initial update
    this.update();
  }

  update(): void {
    this.updateLevel();
    this.updateHP();
    this.updateStats();
    this.updateWave();
    this.updateScore();
  }

  private updateLevel(): void {
    const level = gameState.getLevel();
    this.levelText.setText(`Lv. ${level}`);
  }

  private updateHP(): void {
    const hero = gameState.getHero();
    this.hpText.setText(`HP: ${Math.floor(hero.hp)}/${Math.floor(hero.maxHp)}`);
  }

  private updateStats(): void {
    const hero = gameState.getHero();

    // Attack
    this.atkText.setText(`ATK: ${Math.floor(hero.atk)}`);

    // Crit
    const critPercent = (hero.critChance * 100).toFixed(1);
    this.critText.setText(`CRIT: ${critPercent}%`);
  }

  private updateWave(): void {
    const wave = gameState.getWave();
    this.waveText.setText(`Wave ${wave}`);
  }

  private updateScore(): void {
    const score = gameState.getScore();
    this.scoreText.setText(`Score: ${score.toLocaleString()}`);
  }

  destroy(): void {
    this.container.destroy();
  }
}
