// Game Over Scene - Results & Leaderboard

import Phaser from 'phaser';
import { GAME_CONFIG, SCORE_CONFIG } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { eventManager } from '../managers/EventManager';
import { storageManager } from '../managers/StorageManager';
import type { SessionStats } from '../types/GameTypes';

export default class GameOverScene extends Phaser.Scene {
  private stats!: SessionStats;
  private augmentCounts!: { silver: number; gold: number; platinum: number };

  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(): void {
    this.stats = gameState.getSessionStats();
    this.augmentCounts = this.calculateAugmentCounts();

    // Log session stats for analytics
    this.logSessionStats();

    const centerX = GAME_CONFIG.WIDTH / 2;

    // Background overlay
    this.add.rectangle(centerX, GAME_CONFIG.HEIGHT / 2, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x1a1a2e, 1);

    // Title
    const title = this.add.text(centerX, 60, 'Game Over', {
      font: 'bold 48px NeoDGM',
      color: '#e74c3c',
    });
    title.setOrigin(0.5, 0.5);

    // Stats display
    this.createStatsDisplay(centerX);

    // Leaderboard
    this.createLeaderboard(centerX);

    // Buttons
    this.createButtons(centerX);

    // Save score to local storage
    this.saveScore();

    eventManager.emit('ui:modal_opened', { modalType: 'gameover' });
  }

  private calculateAugmentCounts(): { silver: number; gold: number; platinum: number } {
    const counts = { silver: 0, gold: 0, platinum: 0 };
    const augments = gameState.getAugments();

    augments.forEach((augment) => {
      counts[augment.tier] += 1;
    });

    return counts;
  }

  private logSessionStats(): void {
    console.log('=== SESSION ANALYTICS ===');
    console.log('Time Survived:', this.formatTime(this.stats.timeSurvived));
    console.log('Final Score:', this.stats.finalScore.toLocaleString());
    console.log('Final Level:', this.stats.finalLevel);
    console.log('Kills by Type:', this.stats.killsByType);
    console.log('Total Kills:', Object.values(this.stats.killsByType).reduce((a, b) => a + b, 0));
    console.log('Augments:', this.stats.augmentsChosen);
    console.log('Cause of Death:', this.stats.causeOfDeath);
    console.log('========================');
  }

  private createStatsDisplay(centerX: number): void {
    const startY = 130;
    const lineHeight = 35;

    const totalKills = Object.values(this.stats.killsByType).reduce((a, b) => a + b, 0);
    const timeSurvivedFormatted = this.formatTime(this.stats.timeSurvived);
    const isBreakthrough = this.stats.timeSurvived >= 600000; // 10 minutes

    const statsLines = [
      { label: 'Survival Time', value: timeSurvivedFormatted, color: isBreakthrough ? '#ffd700' : '#ffffff' },
      { label: 'Final Level', value: `Lv. ${this.stats.finalLevel}`, color: '#00ff88' },
      { label: 'Total Kills', value: totalKills.toLocaleString(), color: '#ff6b6b' },
    ];

    statsLines.forEach((stat, index) => {
      const y = startY + index * lineHeight;

      const labelText = this.add.text(centerX - 100, y, stat.label, {
        font: '22px NeoDGM',
        color: '#aaaaaa',
      });
      labelText.setOrigin(1, 0.5);

      const valueText = this.add.text(centerX + 100, y, stat.value, {
        font: 'bold 24px NeoDGM',
        color: stat.color,
      });
      valueText.setOrigin(0, 0.5);
    });

    // Kill breakdown
    let breakdownY = startY + statsLines.length * lineHeight + 20;
    const killTypes = [
      { type: 'Basic', count: this.stats.killsByType.basic },
      { type: 'Rush', count: this.stats.killsByType.rush },
      { type: 'Tank', count: this.stats.killsByType.tank },
      { type: 'Split', count: this.stats.killsByType.split },
    ];

    const breakdownText = killTypes.map(k => `${k.type}: ${k.count}`).join('  |  ');
    const breakdown = this.add.text(centerX, breakdownY, breakdownText, {
      font: '16px NeoDGM',
      color: '#888888',
    });
    breakdown.setOrigin(0.5, 0.5);

    // Augments collected
    breakdownY += 30;
    const augmentText = `Augments: 🥈${this.augmentCounts.silver} 🥇${this.augmentCounts.gold} 💎${this.augmentCounts.platinum}`;
    const augmentDisplay = this.add.text(centerX, breakdownY, augmentText, {
      font: '18px NeoDGM',
      color: '#9b59b6',
    });
    augmentDisplay.setOrigin(0.5, 0.5);

    // Final score (big)
    const scoreY = breakdownY + 60;
    const scoreLabel = this.add.text(centerX, scoreY, 'Final Score', {
      font: '24px NeoDGM',
      color: '#ffffff',
    });
    scoreLabel.setOrigin(0.5, 0.5);

    const scoreValue = this.add.text(centerX, scoreY + 50, this.stats.finalScore.toLocaleString(), {
      font: 'bold 56px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 3,
    });
    scoreValue.setOrigin(0.5, 0.5);

    // Breakthrough bonus indicator
    if (isBreakthrough) {
      const bonusText = this.add.text(centerX, scoreY + 95, `+${SCORE_CONFIG.BREAKTHROUGH_BONUS.toLocaleString()} 돌파 보너스!`, {
        font: '18px NeoDGM',
        color: '#ffd700',
      });
      bonusText.setOrigin(0.5, 0.5);
    }
  }

  private createLeaderboard(centerX: number): void {
    const startY = 450;

    const title = this.add.text(centerX, startY, '🏆 Leaderboard', {
      font: 'bold 24px NeoDGM',
      color: '#ffffff',
    });
    title.setOrigin(0.5, 0.5);

    // Load leaderboard from storage manager
    const leaderboard = storageManager.getLeaderboard();

    if (leaderboard.length === 0) {
      const emptyText = this.add.text(centerX, startY + 50, '아직 기록이 없습니다', {
        font: '18px NeoDGM',
        color: '#666666',
      });
      emptyText.setOrigin(0.5, 0.5);
    } else {
      const top5 = leaderboard.slice(0, 5);
      top5.forEach((entry, index) => {
        const y = startY + 40 + index * 30;
        const isCurrentScore = entry.score === this.stats.finalScore &&
                              Math.abs(entry.surviveTime - this.stats.timeSurvived) < 1000;
        const color = isCurrentScore ? '#ffd700' : '#ffffff';

        const rankText = `${index + 1}.`;
        const nameText = entry.username;
        const scoreText = entry.score.toLocaleString();
        const timeText = this.formatTime(entry.surviveTime);

        const line = this.add.text(centerX, y, `${rankText} ${nameText.padEnd(12)} ${scoreText.padStart(10)} (${timeText})`, {
          font: '18px NeoDGM',
          color,
        });
        line.setOrigin(0.5, 0.5);
      });
    }
  }

  private createButtons(centerX: number): void {
    const y = GAME_CONFIG.HEIGHT - 60;

    // Retry button
    this.createButton(centerX - 120, y, 'Retry', () => {
      eventManager.emit('ui:modal_closed', { modalType: 'gameover' });
      this.scene.start('HeroSelectScene', { targetScene: 'GamePhaserScene' });
    });

    // Menu button
    this.createButton(centerX + 120, y, 'Menu', () => {
      eventManager.emit('ui:modal_closed', { modalType: 'gameover' });
      this.scene.start('MenuScene');
    });
  }

  private createButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const btnTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2' : 'button';
    const bg = this.add.image(0, 0, btnTexture);
    bg.setDisplaySize(200, 50);
    bg.setInteractive({ useHandCursor: true });

    const label = this.add.text(0, 0, text, {
      font: 'bold 20px NeoDGM',
      color: '#1a1a2e',
      fontStyle: 'bold',
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    bg.on('pointerdown', () => bg.setDisplaySize(190, 47));
    bg.on('pointerup', () => {
      bg.setDisplaySize(200, 50);
      callback();
    });
    bg.on('pointerover', () => bg.setTint(0xcccccc));
    bg.on('pointerout', () => {
      bg.clearTint();
      bg.setDisplaySize(200, 50);
    });

    return container;
  }

  private formatTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  private saveScore(): void {
    const totalKills = Object.values(this.stats.killsByType).reduce((a, b) => a + b, 0);

    const success = storageManager.saveScore(this.stats.finalScore, {
      timeSurvived: this.stats.timeSurvived,
      finalLevel: this.stats.finalLevel,
      totalKills,
      augmentCounts: this.augmentCounts,
    });

    if (!success) {
      console.warn('[GameOverScene] Failed to save score to leaderboard');
    }
  }
}
