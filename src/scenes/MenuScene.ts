// Menu Scene - Start screen with How to Play

import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/Constants';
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

    // Practice Mode Button
    this.createButton(centerX, centerY + 180, '연습 모드', () => {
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

    // Create 9-slice button
    const bg = this.create9SliceButton(0, 0, 'btn_blue_big', 220, 94);

    const label = this.add.text(0, 0, text, {
      font: 'bold 24px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    label.setOrigin(0.5, 0.5);

    container.add([bg, label]);

    // Make bg interactive
    bg.setInteractive({ useHandCursor: true });

    // Touch/click feedback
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

  private create9SliceButton(x: number, y: number, texture: string, width: number, height: number): Phaser.GameObjects.Image {
    // BigBlueButton structure (320x320 image with 9 pieces):
    // Columns: [19-63], [128-191], [256-300] -> widths: 45, 64, 45
    // Rows: [17-63], [128-191], [256-302] -> heights: 47, 64, 47
    const cols = [{ x: 19, w: 45 }, { x: 128, w: 64 }, { x: 256, w: 45 }];
    const rows = [{ y: 17, h: 47 }, { y: 128, h: 64 }, { y: 256, h: 47 }];

    const cornerW = 45;
    const cornerH = 47;
    const midW = Math.max(1, width - cornerW * 2);
    const midH = Math.max(1, height - cornerH * 2);

    // Get source image
    const sourceImg = this.textures.get(texture).getSourceImage() as HTMLImageElement;

    // Use canvas to compose the button
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Draw 9 pieces
    // Top-left corner
    ctx.drawImage(sourceImg, cols[0].x, rows[0].y, cols[0].w, rows[0].h, 0, 0, cornerW, cornerH);
    // Top-center (stretched)
    ctx.drawImage(sourceImg, cols[1].x, rows[0].y, cols[1].w, rows[0].h, cornerW, 0, midW, cornerH);
    // Top-right corner
    ctx.drawImage(sourceImg, cols[2].x, rows[0].y, cols[2].w, rows[0].h, cornerW + midW, 0, cornerW, cornerH);

    // Middle-left (stretched)
    ctx.drawImage(sourceImg, cols[0].x, rows[1].y, cols[0].w, rows[1].h, 0, cornerH, cornerW, midH);
    // Middle-center (stretched both)
    ctx.drawImage(sourceImg, cols[1].x, rows[1].y, cols[1].w, rows[1].h, cornerW, cornerH, midW, midH);
    // Middle-right (stretched)
    ctx.drawImage(sourceImg, cols[2].x, rows[1].y, cols[2].w, rows[1].h, cornerW + midW, cornerH, cornerW, midH);

    // Bottom-left corner
    ctx.drawImage(sourceImg, cols[0].x, rows[2].y, cols[0].w, rows[2].h, 0, cornerH + midH, cornerW, cornerH);
    // Bottom-center (stretched)
    ctx.drawImage(sourceImg, cols[1].x, rows[2].y, cols[1].w, rows[2].h, cornerW, cornerH + midH, midW, cornerH);
    // Bottom-right corner
    ctx.drawImage(sourceImg, cols[2].x, rows[2].y, cols[2].w, rows[2].h, cornerW + midW, cornerH + midH, cornerW, cornerH);

    // Create texture from canvas
    const textureKey = `btn_9slice_${width}x${height}_${Date.now()}`;
    this.textures.addCanvas(textureKey, canvas);

    // Return image using the composed texture
    const img = this.add.image(x, y, textureKey);
    return img;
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
      font: 'bold 32px Arial',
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
      font: '16px Arial',
      color: '#333333',
      lineSpacing: 5,
      align: 'left',
    });
    instructionText.setOrigin(0.5, 0.5);

    // Close button using 9-slice assembly
    const closeBtnBg = this.create9SliceButton(0, 200, 'btn_blue_big', 160, 55);

    const closeBtnText = this.add.text(0, 200, '닫기', {
      font: 'bold 20px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    closeBtnText.setOrigin(0.5, 0.5);

    const closeBtnHit = this.add.rectangle(0, 200, 160, 55, 0x000000, 0);
    closeBtnHit.setInteractive({ useHandCursor: true });

    closeBtnHit.on('pointerover', () => {
      closeBtnBg.setTint(0xdddddd);
    });

    closeBtnHit.on('pointerout', () => {
      closeBtnBg.clearTint();
    });

    closeBtnHit.on('pointerdown', () => {
      closeBtnText.setY(202);
      closeBtnBg.setY(202);
    });

    closeBtnHit.on('pointerup', () => {
      closeBtnText.setY(200);
      closeBtnBg.setY(200);
      this.hideHowToPlay();
    });

    this.howToPlayContainer.add([overlay, paperBg, title, instructionText, closeBtnBg, closeBtnText, closeBtnHit]);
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
    this.scene.start('HeroSelectScene', { targetScene: 'GamePhaserScene' });
  }
}
