// Menu Scene - Start screen with How to Play

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS } from '../config/Constants';
import { eventManager } from '../managers/EventManager';
import { gameState } from '../managers/GameStateManager';

export default class MenuScene extends Phaser.Scene {
  private howToPlayContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    // Reset game state when returning to menu
    gameState.reset();

    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    // Title
    const title = this.add.text(centerX, centerY - 150, '지켜라! 초월', {
      font: 'bold 64px Arial',
      color: '#ffffff',
      stroke: '#9b59b6',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);

    // Subtitle
    const subtitle = this.add.text(centerX, centerY - 80, 'Defend the Transcendence', {
      font: '24px Arial',
      color: '#aaaaaa',
    });
    subtitle.setOrigin(0.5, 0.5);

    // Start Button
    this.createButton(centerX, centerY + 20, '게임 시작', () => {
      this.startGame();
    });

    // How to Play Button
    this.createButton(centerX, centerY + 100, '게임 방법', () => {
      this.showHowToPlay();
    });

    // Create How to Play overlay (hidden initially)
    this.createHowToPlayOverlay();

    // Add subtle animation to title
    this.tweens.add({
      targets: title,
      y: centerY - 145,
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private createButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.image(0, 0, 'button');
    bg.setInteractive({ useHandCursor: true });

    const label = this.add.text(0, 0, text, {
      font: 'bold 24px Arial',
      color: '#ffffff',
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    // Touch/click feedback
    bg.on('pointerover', () => {
      bg.setTint(0xcccccc);
    });

    bg.on('pointerout', () => {
      bg.clearTint();
    });

    bg.on('pointerdown', () => {
      bg.setScale(0.95);
    });

    bg.on('pointerup', () => {
      bg.setScale(1);
      callback();
    });

    return container;
  }

  private createHowToPlayOverlay(): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    this.howToPlayContainer = this.add.container(centerX, centerY);
    this.howToPlayContainer.setVisible(false);
    this.howToPlayContainer.setDepth(100);

    // Background overlay
    const overlay = this.add.rectangle(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8);
    overlay.setInteractive(); // Block clicks behind

    // Content box
    const box = this.add.rectangle(0, 0, 600, 500, 0x222233, 1);
    box.setStrokeStyle(2, COLORS.GATE);

    // Title
    const title = this.add.text(0, -210, '게임 방법', {
      font: 'bold 32px Arial',
      color: '#ffffff',
    });
    title.setOrigin(0.5, 0.5);

    // Instructions
    const instructions = [
      '🎯 목표: 초월의 문을 지켜라!',
      '',
      '⚔️ 영웅은 자동으로 현재 레인의 적을 공격합니다',
      '👾 적이 문에 닿으면 문의 HP가 감소합니다',
      '💀 문의 HP가 0이 되면 게임 오버!',
      '',
      '🕹️ 조작: W/S 또는 ▲/▼ 버튼으로 레인 이동',
      '',
      '🔥 스킬 (하단 버튼):',
      '   1. 초월의 일격 - 단일 강타 3배 (4초)',
      '   2. 균열 폭발 - 현재 레인 광역 + 슬로우 (8초)',
      '   3. 차원 붕괴 - 전체 화면 + 동결 (45초)',
      '',
      '⬆️ 레벨업 시 스탯을 선택하세요',
      '💎 레벨 5, 10, 15, 20, 25에서 증강 획득!',
    ];

    const instructionText = this.add.text(0, 20, instructions.join('\n'), {
      font: '18px Arial',
      color: '#ffffff',
      lineSpacing: 6,
      align: 'left',
    });
    instructionText.setOrigin(0.5, 0.5);

    // Close button
    const closeBtn = this.add.text(0, 210, '[ 닫기 ]', {
      font: 'bold 24px Arial',
      color: '#4a90d9',
    });
    closeBtn.setOrigin(0.5, 0.5);
    closeBtn.setInteractive({ useHandCursor: true });
    closeBtn.on('pointerup', () => {
      this.hideHowToPlay();
    });
    closeBtn.on('pointerover', () => closeBtn.setColor('#6ab0f9'));
    closeBtn.on('pointerout', () => closeBtn.setColor('#4a90d9'));

    this.howToPlayContainer.add([overlay, box, title, instructionText, closeBtn]);
  }

  private showHowToPlay(): void {
    this.howToPlayContainer.setVisible(true);
    eventManager.emit('ui:modal_opened', { modalType: 'howtoplay' });
  }

  private hideHowToPlay(): void {
    this.howToPlayContainer.setVisible(false);
    eventManager.emit('ui:modal_closed', { modalType: 'howtoplay' });
  }

  private startGame(): void {
    eventManager.emit('game:started', { timestamp: Date.now() });
    this.scene.start('GameScene');
    this.scene.launch('UIScene'); // Launch UI as parallel scene
  }
}
