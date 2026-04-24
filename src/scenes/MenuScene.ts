// Menu Scene - Start screen with How to Play

import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/Constants';
import { eventManager } from '../managers/EventManager';

export default class MenuScene extends Phaser.Scene {
  private howToPlayContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    // task-006 Phase 6d: gameState.reset() 제거 — GameWorld/PracticeWorld 가 init 에서
    // new GameController(...) 로 자연 리셋됨. 전역 state 가 없으므로 명시적 reset 불필요.

    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    // Title
    const title = this.add.text(centerX, centerY - 150, '지켜라! 초월', {
      font: 'bold 96px NeoDGM',
      color: '#ffffff',
      stroke: '#9b59b6',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);

    // Subtitle
    const subtitle = this.add.text(centerX, centerY - 80, 'Defend the Transcendence', {
      font: '24px NeoDGM',
      color: '#aaaaaa',
    });
    subtitle.setOrigin(0.5, 0.5);

    // Start Button
    this.createButton(centerX, centerY + 20, 'PLAY', () => {
      this.startGame();
    });

    // How to Play Button
    this.createButton(centerX, centerY + 100, 'HOW TO PLAY', () => {
      this.showHowToPlay();
    });

    // Practice Mode Button
    this.createButton(centerX, centerY + 180, 'PRACTICE', () => {
      this.scene.start('HeroSelectScene', { targetScene: 'PracticeScene' });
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

    const btnTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2' : 'btn_blue_big';
    const bg = this.add.image(0, 0, btnTexture);
    bg.setDisplaySize(280, 60);

    const label = this.add.text(0, 0, text, {
      font: 'bold 24px NeoDGM',
      color: '#1a1a2e',
      stroke: '#000000',
      strokeThickness: 1,
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => {
      bg.setTint(0xdddddd);
    });

    bg.on('pointerout', () => {
      bg.clearTint();
    });

    bg.on('pointerdown', () => {
      label.setY(2);
    });

    bg.on('pointerup', () => {
      label.setY(0);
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

    // Content box - use simple graphics instead of paper asset (doesn't scale well)
    const paperBg = this.add.graphics();
    paperBg.fillStyle(0xf5f0e6, 1);
    paperBg.fillRoundedRect(-300, -250, 600, 500, 16);
    paperBg.lineStyle(4, 0x8b7355, 1);
    paperBg.strokeRoundedRect(-300, -250, 600, 500, 16);

    // Title (no ribbon - it's a complex spritesheet)
    const title = this.add.text(0, -200, '게임 방법', {
      font: 'bold 32px NeoDGM',
      color: '#5d4e37',
      stroke: '#ffffff',
      strokeThickness: 2,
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
      '   1. 초월의 일격 - 단일 강타 (5초)',
      '   2. 균열 폭발 - 범위 + 슬로우 (10초)',
      '   3. 차원 붕괴 - 레인 전체 + 동결 (20초)',
      '',
      '⬆️ 레벨업 시 스탯을 선택하세요',
      '💎 레벨 5, 10, 15, 20, 25에서 증강 획득!',
    ];

    const instructionText = this.add.text(0, 20, instructions.join('\n'), {
      font: '16px NeoDGM',
      color: '#333333',
      lineSpacing: 5,
      align: 'left',
    });
    instructionText.setOrigin(0.5, 0.5);

    // Close button
    const closeBtnTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2' : 'btn_blue_big';
    const closeBtnBg = this.add.image(0, 200, closeBtnTexture);
    closeBtnBg.setDisplaySize(160, 50);
    closeBtnBg.setInteractive({ useHandCursor: true });

    const closeBtnText = this.add.text(0, 200, 'CLOSE', {
      font: 'bold 20px NeoDGM',
      color: '#1a1a2e',
      stroke: '#000000',
      strokeThickness: 1,
    });
    closeBtnText.setOrigin(0.5, 0.5);

    closeBtnBg.on('pointerover', () => {
      closeBtnBg.setTint(0xdddddd);
    });

    closeBtnBg.on('pointerout', () => {
      closeBtnBg.clearTint();
    });

    closeBtnBg.on('pointerdown', () => {
      closeBtnText.setY(202);
      closeBtnBg.setY(202);
    });

    closeBtnBg.on('pointerup', () => {
      closeBtnText.setY(200);
      closeBtnBg.setY(200);
      this.hideHowToPlay();
    });

    this.howToPlayContainer.add([overlay, paperBg, title, instructionText, closeBtnBg, closeBtnText]);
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
    this.scene.start('StoryScene', { scriptId: 'intro' });
  }
}
