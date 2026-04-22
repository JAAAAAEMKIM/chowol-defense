// UI Scene - HUD overlay (parallel scene)

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, MILESTONE_LEVELS, LANES, LANE_ORDER, AUGMENT_PROBABILITIES, LAYOUT } from '../config/Constants';
import type { Lane, StatUpgrade, AugmentTier } from '../types/GameTypes';
import { eventManager } from '../managers/EventManager';
import { gameState } from '../managers/GameStateManager';
import { audioManager } from '../managers/AudioManager';
import { getAugmentsByTier } from '../domain/data/AugmentData';
import { getSkill, getSkillUnlockLevel, type SkillKey } from '../domain/data/SkillData';
import type { HeroType } from '../types/GameTypes';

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

export default class UIScene extends Phaser.Scene {
  // HUD elements
  private timeText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private xpBarFill!: Phaser.GameObjects.Image;
  private hpBarFill!: Phaser.GameObjects.Image;

  // Skill buttons
  private skillButtons: SkillButton[] = [];

  // Augment slots
  private augmentSlots: Phaser.GameObjects.Container[] = [];

  // Pause button
  private pauseButton!: Phaser.GameObjects.Container;

  // Stats button
  private statsButton!: Phaser.GameObjects.Container;

  // Lane indicators
  private laneIndicators: Map<Lane, Phaser.GameObjects.Graphics> = new Map();

  // Bottom UI bar
  private bottomBar!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'UIScene' });
  }

  create(): void {
    // Clean up any existing event listeners first (prevents duplicates on restart)
    this.cleanupEventListeners();

    // Set UIScene input to be above GameScene for mobile touch
    this.input.setTopOnly(true);
    this.scene.bringToTop();

    // Reset UI state arrays (prevents stale references on restart)
    this.skillButtons = [];
    this.augmentSlots = [];

    // Top HUD bar
    this.createTopHUD();

    // Bottom UI bar
    this.createBottomUIBar();

    // Augment slots
    this.createAugmentSlots();

    // Pause button
    this.createPauseButton();

    // Stats button (next to pause)
    this.createStatsButton();

    // Lane movement buttons
    this.createLaneControls();

    // Listen for events
    this.setupEventListeners();

    // Clean up on scene shutdown
    this.events.once('shutdown', this.cleanupEventListeners, this);
  }

  private cleanupEventListeners(): void {
    // Remove all UIScene-related event listeners
    eventManager.removeAllListeners('score:updated');
    eventManager.removeAllListeners('hero:level_up');
    eventManager.removeAllListeners('xp:gained');
    eventManager.removeAllListeners('hero:damaged');
    eventManager.removeAllListeners('hero:healed');
    eventManager.removeAllListeners('augment:selected');
    eventManager.removeAllListeners('game:initial_augment');
    eventManager.removeAllListeners('difficulty:breakthrough');
    eventManager.removeAllListeners('wave:started');
    eventManager.removeAllListeners('hero:skill_key_pressed');
    eventManager.removeAllListeners('hero:lane_changed');
  }

  private createTopHUD(): void {
    const padding = 20;
    const y = 30;

    // Time
    this.timeText = this.add.text(padding, y, '00:00', {
      font: 'bold 28px NeoDGM',
      color: '#ffffff',
    });

    // Wave
    this.waveText = this.add.text(130, y, 'Wave 1', {
      font: 'bold 24px NeoDGM',
      color: '#ff6b6b',
    });
  }

  private createBottomUIBar(): void {
    const barY = LAYOUT.BOTTOM_UI_START_Y;
    const barHeight = LAYOUT.BOTTOM_UI_HEIGHT;

    // Background bar
    this.bottomBar = this.add.graphics();
    this.bottomBar.fillStyle(0x1a1a2e, 0.9);
    this.bottomBar.fillRect(0, barY, GAME_CONFIG.WIDTH, barHeight);
    this.bottomBar.setDepth(100);

    // Left section: HP and XP bars
    const leftPadding = 20;
    const barStartY = barY + 15;

    // HP Bar
    const hpBarBase = this.add.image(leftPadding, barStartY, 'bar_base');
    hpBarBase.setOrigin(0, 0);
    hpBarBase.setScale(0.6, 0.5);
    hpBarBase.setDepth(101);

    this.hpBarFill = this.add.image(leftPadding, barStartY, 'bar_fill');
    this.hpBarFill.setOrigin(0, 0);
    this.hpBarFill.setScale(0.6, 0.5);
    this.hpBarFill.setTint(0x2ecc71); // Green for HP
    this.hpBarFill.setDepth(102);

    const hpLabel = this.add.text(leftPadding + 5, barStartY + 2, 'HP', {
      font: 'bold 12px NeoDGM',
      color: '#ffffff',
    });
    hpLabel.setDepth(103);

    // XP Bar (below HP)
    const xpBarY = barStartY + 30;
    const xpBarBase = this.add.image(leftPadding, xpBarY, 'bar_base');
    xpBarBase.setOrigin(0, 0);
    xpBarBase.setScale(0.6, 0.5);
    xpBarBase.setDepth(101);

    this.xpBarFill = this.add.image(leftPadding, xpBarY, 'bar_fill');
    this.xpBarFill.setOrigin(0, 0);
    this.xpBarFill.setScale(0.6, 0.5);
    this.xpBarFill.setTint(0x3498db); // Blue for XP
    this.xpBarFill.setDepth(102);

    const xpLabel = this.add.text(leftPadding + 5, xpBarY + 2, 'XP', {
      font: 'bold 12px NeoDGM',
      color: '#ffffff',
    });
    xpLabel.setDepth(103);

    // Vertical separator after bars
    const separator1 = this.add.graphics();
    separator1.lineStyle(2, 0x444444, 1);
    separator1.lineBetween(250, barY + 10, 250, barY + barHeight - 10);
    separator1.setDepth(101);

    // Center section: Skill buttons
    this.createSkillButtons();

    // Vertical separator after skills
    const separator2 = this.add.graphics();
    separator2.lineStyle(2, 0x444444, 1);
    separator2.lineBetween(GAME_CONFIG.WIDTH - 300, barY + 10, GAME_CONFIG.WIDTH - 300, barY + barHeight - 10);
    separator2.setDepth(101);

    // Right section: Level and Score
    const rightX = GAME_CONFIG.WIDTH - 250;
    this.levelText = this.add.text(rightX, barY + 20, 'Lv. 1', {
      font: 'bold 24px NeoDGM',
      color: '#ffd700',
    });
    this.levelText.setDepth(103);

    this.scoreText = this.add.text(rightX, barY + 50, 'Score: 0', {
      font: '20px NeoDGM',
      color: '#ffffff',
    });
    this.scoreText.setDepth(103);

    this.updateHPBar();
    this.updateXPBar();
  }

  private createSkillButtons(): void {
    const skillKeys: SkillKey[] = ['Q', 'W', 'E', 'R'];

    const buttonSize = 60;
    const spacing = 15;
    const totalWidth = skillKeys.length * buttonSize + (skillKeys.length - 1) * spacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + buttonSize / 2;
    const y = LAYOUT.BOTTOM_UI_START_Y + LAYOUT.BOTTOM_UI_HEIGHT / 2;

    skillKeys.forEach((key, index) => {
      const x = startX + index * (buttonSize + spacing);
      const button = this.createSkillButton(x, y, key);
      this.skillButtons.push(button);
    });
  }

  private createSkillButton(x: number, y: number, key: SkillKey): SkillButton {
    const heroType = gameState.getSelectedHeroType() as HeroType;
    const skill = getSkill(heroType, key);

    const container = this.add.container(x, y);
    container.setDepth(103);

    // Background - use UI asset, scaled for 60x60
    const bg = this.add.image(0, 0, 'btn_blue_square');
    bg.setScale(1.2); // Scale to fit 60x60 size
    bg.setInteractive({ useHandCursor: true });

    // Skill icon - use loaded icon assets
    const iconKeys: Record<SkillKey, string> = {
      Q: 'icon_01',
      W: 'icon_02',
      E: 'icon_03',
      R: 'icon_01', // Reuse for now
    };
    const icon = this.add.image(0, -8, iconKeys[key]);
    icon.setScale(0.6);

    // Check if R skill is locked
    const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
    if (isRLocked) {
      icon.setTint(0x666666);
      bg.setTint(0x888888);
    }

    // Key label (Q/W/E/R)
    const keyLabel = this.add.text(-22, -22, key, {
      font: 'bold 14px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 3,
    });
    keyLabel.setOrigin(0.5, 0.5);

    // Skill name (abbreviated)
    const nameLabel = this.add.text(0, 20, skill.name.substring(0, 2), {
      font: 'bold 10px NeoDGM',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    nameLabel.setOrigin(0.5, 0.5);

    // Cooldown overlay
    const cooldownOverlay = this.add.graphics();

    // Cooldown text
    const cooldownText = this.add.text(0, 0, '', {
      font: 'bold 20px NeoDGM',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    });
    cooldownText.setOrigin(0.5, 0.5);
    cooldownText.setVisible(false);

    container.add([bg, icon, keyLabel, nameLabel, cooldownOverlay, cooldownText]);

    const skillButton: SkillButton = {
      key,
      container,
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
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
      if (!isRLocked && !skillButton.isOnCooldown && !gameState.isPaused() && !gameState.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
        this.useSkill(key, skillButton);
      }
    });

    bg.on('pointerup', () => {
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.setTexture('btn_blue_square');
      }
    });

    // Visual feedback
    bg.on('pointerover', () => {
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.setTint(0xcccccc);
      }
    });
    bg.on('pointerout', () => {
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
      if (!isRLocked && !skillButton.isOnCooldown) {
        bg.clearTint();
        bg.setTexture('btn_blue_square');
      }
    });

    return skillButton;
  }

  private useSkill(key: SkillKey, button: SkillButton): void {
    // Check if R skill is locked
    if (gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key)) {
      console.log(`[Skill] R skill locked until level 6`);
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

  private createAugmentSlots(): void {
    const slotSize = 50;
    const spacing = 10;
    const startX = GAME_CONFIG.WIDTH - 420; // Move further left to avoid button overlap
    const y = 35;

    for (let i = 0; i < 4; i++) {
      const x = startX + i * (slotSize + spacing);
      const slot = this.createAugmentSlot(x, y, i);
      this.augmentSlots.push(slot);
    }
  }

  private createAugmentSlot(x: number, y: number, _index: number): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    // Slot background
    const bg = this.add.graphics();
    bg.fillStyle(0x333333, 0.8);
    bg.fillRoundedRect(-25, -25, 50, 50, 8);
    bg.lineStyle(2, 0x666666, 1);
    bg.strokeRoundedRect(-25, -25, 50, 50, 8);

    // Empty slot indicator
    const emptyText = this.add.text(0, 0, '?', {
      font: '24px NeoDGM',
      color: '#666666',
    });
    emptyText.setOrigin(0.5, 0.5);

    container.add([bg, emptyText]);
    container.setData('isEmpty', true);

    return container;
  }

  private createPauseButton(): void {
    const x = GAME_CONFIG.WIDTH - 60;
    const y = 35;

    this.pauseButton = this.add.container(x, y);

    // Use red square button asset
    const bg = this.add.image(0, 0, 'btn_red_square');
    bg.setScale(1.2);
    bg.setInteractive({ useHandCursor: true });

    const icon = this.add.text(0, 0, '⏸', {
      font: '20px NeoDGM',
      color: '#ffffff',
    });
    icon.setOrigin(0.5, 0.5);

    this.pauseButton.add([bg, icon]);

    // Touch handlers
    bg.on('pointerdown', () => {
      bg.setTexture('btn_red_square_pressed');
    });

    bg.on('pointerup', () => {
      bg.setTexture('btn_red_square');
      if (!gameState.isGameOver()) {
        this.pauseGame();
      }
    });

    bg.on('pointerout', () => {
      bg.setTexture('btn_red_square');
    });
  }

  private createStatsButton(): void {
    const x = GAME_CONFIG.WIDTH - 130; // Left of pause button with more spacing
    const y = 35;

    this.statsButton = this.add.container(x, y);

    // Use blue square button asset
    const bg = this.add.image(0, 0, 'btn_blue_square');
    bg.setScale(1.2);
    bg.setInteractive({ useHandCursor: true });

    const icon = this.add.text(0, 0, '📊', {
      font: '18px NeoDGM',
      color: '#ffffff',
    });
    icon.setOrigin(0.5, 0.5);

    this.statsButton.add([bg, icon]);

    // Touch handlers
    bg.on('pointerdown', () => {
      bg.setTexture('btn_blue_square_pressed');
    });

    bg.on('pointerup', () => {
      bg.setTexture('btn_blue_square');
      if (!gameState.isGameOver() && !gameState.isPaused()) {
        this.showStatsModal();
      }
    });

    bg.on('pointerout', () => {
      bg.setTexture('btn_blue_square');
    });
  }

  private showStatsModal(): void {
    // Pause game
    gameState.setPaused(true);
    this.scene.pause('GameScene');

    // Dark overlay
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH,
      GAME_CONFIG.HEIGHT,
      0x000000,
      0.8
    );
    overlay.setDepth(500);
    overlay.setName('statsOverlay');

    // Modal
    const modalWidth = 700;
    const modalHeight = 500;
    const modalX = GAME_CONFIG.WIDTH / 2;
    const modalY = GAME_CONFIG.HEIGHT / 2;

    const modalBg = this.add.graphics();
    modalBg.fillStyle(0x2c3e50, 1);
    modalBg.fillRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.lineStyle(4, 0x3498db, 1);
    modalBg.strokeRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.setDepth(501);
    modalBg.setName('statsModalBg');

    // Title
    const title = this.add.text(modalX, modalY - 200, '현재 상태', {
      font: 'bold 36px NeoDGM',
      color: '#3498db',
      stroke: '#000000',
      strokeThickness: 2,
    });
    title.setOrigin(0.5, 0.5);
    title.setDepth(502);
    title.setName('statsTitle');

    // Get current stats
    const hero = gameState.getHero();
    const augments = gameState.getAugments();
    const level = gameState.getLevel();

    // Hero Stats Section
    const statsStartY = modalY - 140;
    const leftX = modalX - 300;
    const rightX = modalX + 50;

    const statsHeader = this.add.text(leftX, statsStartY, `영웅 스탯 (Lv.${level})`, {
      font: 'bold 24px NeoDGM',
      color: '#ffd700',
    });
    statsHeader.setDepth(502);
    statsHeader.setName('statsHeader');

    const statLines = [
      `공격력: ${Math.floor(hero.atk)}`,
      `공격속도: ${hero.atkSpeed.toFixed(2)}/초`,
      `치명타 확률: ${(hero.critChance * 100).toFixed(1)}%`,
      `치명타 피해: ${(hero.critDamage * 100).toFixed(0)}%`,
      `방어력: ${hero.def}`,
      `HP: ${hero.hp}/${hero.maxHp}`,
    ];

    statLines.forEach((line, i) => {
      const text = this.add.text(leftX, statsStartY + 40 + i * 30, line, {
        font: '20px NeoDGM',
        color: '#ffffff',
      });
      text.setDepth(502);
      text.setName(`statLine${i}`);
    });

    // Augments Section
    const augHeader = this.add.text(rightX, statsStartY, '보유 증강', {
      font: 'bold 24px NeoDGM',
      color: '#e5e4e2',
    });
    augHeader.setDepth(502);
    augHeader.setName('augHeader');

    if (augments.length === 0) {
      const noAug = this.add.text(rightX, statsStartY + 40, '증강 없음', {
        font: '18px NeoDGM',
        color: '#888888',
      });
      noAug.setDepth(502);
      noAug.setName('noAugment');
    } else {
      const tierColors: Record<string, string> = {
        silver: '#c0c0c0',
        gold: '#ffd700',
        platinum: '#e5e4e2',
      };

      augments.forEach((aug, i) => {
        const color = tierColors[aug.tier] || '#ffffff';
        const text = this.add.text(rightX, statsStartY + 40 + i * 50, aug.name, {
          font: 'bold 18px NeoDGM',
          color: color,
        });
        text.setDepth(502);
        text.setName(`augName${i}`);

        const desc = this.add.text(rightX, statsStartY + 60 + i * 50, aug.description, {
          font: '14px NeoDGM',
          color: '#aaaaaa',
          wordWrap: { width: 280 },
        });
        desc.setDepth(502);
        desc.setName(`augDesc${i}`);
      });
    }

    // Close button
    const closeBtn = this.add.text(modalX, modalY + 200, '[ 닫기 ]', {
      font: 'bold 28px NeoDGM',
      color: '#3498db',
    });
    closeBtn.setOrigin(0.5, 0.5);
    closeBtn.setDepth(502);
    closeBtn.setName('statsCloseBtn');
    closeBtn.setInteractive({ useHandCursor: true });

    closeBtn.on('pointerup', () => this.closeStatsModal());
    closeBtn.on('pointerover', () => closeBtn.setColor('#6ab0f9'));
    closeBtn.on('pointerout', () => closeBtn.setColor('#3498db'));
  }

  private closeStatsModal(): void {
    // Remove all stats modal elements
    const elementsToRemove = [
      'statsOverlay', 'statsModalBg', 'statsTitle', 'statsHeader', 'augHeader',
      'noAugment', 'statsCloseBtn',
    ];

    elementsToRemove.forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });

    // Remove stat lines
    for (let i = 0; i < 10; i++) {
      const statLine = this.children.getByName(`statLine${i}`);
      const augName = this.children.getByName(`augName${i}`);
      const augDesc = this.children.getByName(`augDesc${i}`);
      if (statLine) statLine.destroy();
      if (augName) augName.destroy();
      if (augDesc) augDesc.destroy();
    }

    // Resume game
    gameState.setPaused(false);
    this.scene.resume('GameScene');
  }

  private setupEventListeners(): void {
    // Score updates
    eventManager.on('score:updated', ({ score }) => {
      this.scoreText.setText(`Score: ${score.toLocaleString()}`);
    });

    // Level up - use choices from event (generated in GameStateManager)
    eventManager.on('hero:level_up', ({ newLevel, choices }) => {
      this.levelText.setText(`Lv. ${newLevel}`);
      this.updateXPBar();

      // Show level up modal with stat choices from event
      this.showLevelUpModal(choices);

      // Check if R skill should be unlocked
      if (newLevel === 6) {
        this.unlockRSkill();
      }

      // Check for milestone - show augment modal after stat selection
      if (MILESTONE_LEVELS.includes(newLevel as typeof MILESTONE_LEVELS[number])) {
        // Augment modal will be shown after stat selection completes
        console.log(`[Milestone] Level ${newLevel} reached - augment selection will follow`);
      }
    });

    // XP gained
    eventManager.on('xp:gained', () => {
      this.updateXPBar();
    });

    // Hero damaged (for HP bar)
    eventManager.on('hero:damaged', () => {
      this.updateHPBar();
    });

    // Hero healed (for HP bar)
    eventManager.on('hero:healed', () => {
      this.updateHPBar();
    });

    // Augment selected
    eventManager.on('augment:selected', ({ augment, slot }) => {
      this.updateAugmentSlot(slot, augment.name, augment.tier);
    });

    // Initial augment selection at game start
    eventManager.on('game:initial_augment', ({ level }) => {
      console.log('[UIScene] Initial augment selection triggered');
      this.showAugmentModal(level);
    });

    // Difficulty breakthrough
    eventManager.on('difficulty:breakthrough', () => {
      this.showBreakthroughMessage();
    });

    // Wave started
    eventManager.on('wave:started', ({ wave }) => {
      this.waveText.setText(`Wave ${wave}`);
      if (wave > 1) {
        this.showWaveAnnouncement(wave);
      }
    });

    // Skill key pressed (from keyboard)
    eventManager.on('hero:skill_key_pressed', ({ skillKey }) => {
      const key = skillKey as SkillKey;
      const button = this.skillButtons.find(btn => btn.key === key);
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, key);
      if (button && !isRLocked && !button.isOnCooldown) {
        this.useSkill(key, button);
      }
    });
  }

  private showWaveAnnouncement(wave: number): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2 - 100;

    const text = this.add.text(centerX, centerY, `WAVE ${wave}`, {
      font: 'bold 64px NeoDGM',
      color: '#ff6b6b',
      stroke: '#000000',
      strokeThickness: 4,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(200);
    text.setAlpha(0);

    // Animate in and out
    this.tweens.add({
      targets: text,
      alpha: 1,
      scale: { from: 0.5, to: 1.2 },
      duration: 300,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: text,
          alpha: 0,
          y: centerY - 50,
          duration: 800,
          delay: 500,
          ease: 'Power2',
          onComplete: () => text.destroy(),
        });
      },
    });
  }

  private updateHPBar(): void {
    const hero = gameState.getHero();
    const percent = Math.min(1, hero.hp / hero.maxHp);

    // Get the original texture dimensions (before scaling)
    const frame = this.hpBarFill.frame;
    const originalWidth = frame.width;
    const originalHeight = frame.height;

    // Use crop with original texture dimensions
    this.hpBarFill.setCrop(0, 0, originalWidth * percent, originalHeight);
  }

  private updateXPBar(): void {
    const xp = gameState.getXP();
    const xpToNext = gameState.getXPToNextLevel();
    const percent = Math.min(1, xp / xpToNext);

    // Get the original texture dimensions (before scaling)
    const frame = this.xpBarFill.frame;
    const originalWidth = frame.width;
    const originalHeight = frame.height;

    // Use crop with original texture dimensions
    this.xpBarFill.setCrop(0, 0, originalWidth * percent, originalHeight);
  }

  private updateAugmentSlot(slot: number, name: string, tier: string): void {
    if (slot >= 0 && slot < this.augmentSlots.length) {
      const container = this.augmentSlots[slot];

      // Clear existing content
      container.removeAll(true);

      // New background with tier color
      const tierColors = {
        silver: 0xc0c0c0,
        gold: 0xffd700,
        platinum: 0xe5e4e2,
      };
      const color = tierColors[tier as keyof typeof tierColors] || 0xffffff;

      const bg = this.add.graphics();

      if (tier === 'platinum') {
        // Platinum: Gradient metallic silver with prism border
        bg.fillGradientStyle(0xc0c0c0, 0xc0c0c0, 0xe8e8e8, 0xe8e8e8, 1);
        bg.fillRoundedRect(-25, -25, 50, 50, 8);

        // Prism rainbow border (multi-color gradient effect)
        bg.lineStyle(3, 0xff0000, 1);
        bg.strokeRoundedRect(-25, -25, 50, 50, 8);
        bg.lineStyle(2, 0xff00ff, 0.8);
        bg.strokeRoundedRect(-24, -24, 48, 48, 7);
        bg.lineStyle(2, 0x00ffff, 0.6);
        bg.strokeRoundedRect(-23, -23, 46, 46, 6);

        // Add glow effect
        bg.lineStyle(4, 0xffffff, 0.3);
        bg.strokeRoundedRect(-27, -27, 54, 54, 9);
      } else {
        // Standard styling for silver and gold
        bg.fillStyle(color, 0.3);
        bg.fillRoundedRect(-25, -25, 50, 50, 8);
        bg.lineStyle(2, color, 1);
        bg.strokeRoundedRect(-25, -25, 50, 50, 8);
      }

      // Augment icon (first letter)
      const icon = this.add.text(0, 0, name.charAt(0), {
        font: 'bold 24px NeoDGM',
        color: '#ffffff',
      });
      icon.setOrigin(0.5, 0.5);

      container.add([bg, icon]);
      container.setData('isEmpty', false);
    }
  }

  private showBreakthroughMessage(): void {
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2;

    const text = this.add.text(centerX, centerY, '🌟 초월 달성 - 한계 돌파! 🌟', {
      font: 'bold 48px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 4,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(1000);

    // Animate
    this.tweens.add({
      targets: text,
      scale: { from: 0.5, to: 1.2 },
      alpha: { from: 1, to: 0 },
      duration: 2000,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  private pauseGame(): void {
    gameState.setPaused(true);
    this.scene.pause('GameScene');
    this.showPauseModal();
  }

  private showPauseModal(): void {
    // Dark overlay
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH,
      GAME_CONFIG.HEIGHT,
      0x000000,
      0.7
    );
    overlay.setDepth(500);
    overlay.setName('pauseOverlay');

    // Larger modal to fit music controls
    const modalWidth = 400;
    const modalHeight = 360;
    const modalX = GAME_CONFIG.WIDTH / 2;
    const modalY = GAME_CONFIG.HEIGHT / 2;

    const modalBg = this.add.graphics();
    modalBg.fillStyle(0xf5f0e6, 1);
    modalBg.fillRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.lineStyle(4, 0x8b7355, 1);
    modalBg.strokeRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.setDepth(501);
    modalBg.setName('pauseModalBg');

    // Title text
    const pauseText = this.add.text(modalX, modalY - 140, '일시정지', {
      font: 'bold 36px NeoDGM',
      color: '#5d4e37',
      stroke: '#ffffff',
      strokeThickness: 2,
    });
    pauseText.setOrigin(0.5, 0.5);
    pauseText.setDepth(503);
    pauseText.setName('pauseText');

    // Music controls section
    const controlsY = modalY - 60;

    // Music toggle button
    const isMuted = audioManager.isSoundMuted();
    const musicToggleBtn = this.add.text(modalX - 80, controlsY, isMuted ? '🔇' : '🔊', {
      font: '32px NeoDGM',
    });
    musicToggleBtn.setOrigin(0.5, 0.5);
    musicToggleBtn.setDepth(503);
    musicToggleBtn.setName('musicToggleBtn');
    musicToggleBtn.setInteractive({ useHandCursor: true });

    const musicLabel = this.add.text(modalX - 20, controlsY, isMuted ? '음악 OFF' : '음악 ON', {
      font: '20px NeoDGM',
      color: '#5d4e37',
    });
    musicLabel.setOrigin(0, 0.5);
    musicLabel.setDepth(503);
    musicLabel.setName('musicLabel');

    musicToggleBtn.on('pointerup', () => {
      const nowMuted = audioManager.toggleMute();
      musicToggleBtn.setText(nowMuted ? '🔇' : '🔊');
      musicLabel.setText(nowMuted ? '음악 OFF' : '음악 ON');
    });

    // Volume slider
    const sliderY = controlsY + 60;
    const sliderX = modalX;
    const sliderWidth = 280;
    const sliderHeight = 12;

    const volumeLabel = this.add.text(sliderX - sliderWidth / 2, sliderY - 30, '볼륨', {
      font: '20px NeoDGM',
      color: '#5d4e37',
    });
    volumeLabel.setOrigin(0, 0.5);
    volumeLabel.setDepth(503);
    volumeLabel.setName('volumeLabel');

    const currentVolume = audioManager.getVolume();
    const volumePercent = this.add.text(sliderX + sliderWidth / 2, sliderY - 30, `${Math.round(currentVolume * 100)}%`, {
      font: '20px NeoDGM',
      color: '#5d4e37',
    });
    volumePercent.setOrigin(1, 0.5);
    volumePercent.setDepth(503);
    volumePercent.setName('volumePercent');

    // Slider track
    const sliderTrack = this.add.graphics();
    sliderTrack.fillStyle(0xcccccc, 1);
    sliderTrack.fillRoundedRect(sliderX - sliderWidth / 2, sliderY - sliderHeight / 2, sliderWidth, sliderHeight, 6);
    sliderTrack.setDepth(502);
    sliderTrack.setName('sliderTrack');

    // Slider fill
    const sliderFill = this.add.graphics();
    sliderFill.fillStyle(0x3498db, 1);
    sliderFill.fillRoundedRect(
      sliderX - sliderWidth / 2,
      sliderY - sliderHeight / 2,
      sliderWidth * currentVolume,
      sliderHeight,
      6
    );
    sliderFill.setDepth(503);
    sliderFill.setName('sliderFill');

    // Slider handle
    const handleRadius = 14;
    const sliderHandle = this.add.circle(
      sliderX - sliderWidth / 2 + sliderWidth * currentVolume,
      sliderY,
      handleRadius,
      0x3498db
    );
    sliderHandle.setDepth(504);
    sliderHandle.setName('sliderHandle');
    sliderHandle.setInteractive({ useHandCursor: true, draggable: true });

    // Drag handler
    this.input.on('drag', (_pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject, dragX: number) => {
      if (gameObject === sliderHandle) {
        const minX = sliderX - sliderWidth / 2;
        const maxX = sliderX + sliderWidth / 2;
        const clampedX = Math.max(minX, Math.min(maxX, dragX));
        sliderHandle.x = clampedX;

        const volume = (clampedX - minX) / sliderWidth;
        audioManager.setVolume(volume);
        volumePercent.setText(`${Math.round(volume * 100)}%`);

        // Update fill
        sliderFill.clear();
        sliderFill.fillStyle(0x3498db, 1);
        sliderFill.fillRoundedRect(minX, sliderY - sliderHeight / 2, sliderWidth * volume, sliderHeight, 6);
      }
    });

    // Resume button
    const btnX = modalX;
    const btnY = modalY + 120;
    const btnWidth = 200;
    const btnHeight = 94;
    const resumeBtn = this.create9SliceButton(btnX, btnY, 'btn_blue_big', btnWidth, btnHeight);
    resumeBtn.setDepth(502);
    resumeBtn.setName('resumeBtn');

    const resumeText = this.add.text(btnX, btnY, '계속하기', {
      font: 'bold 24px NeoDGM',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    resumeText.setOrigin(0.5, 0.5);
    resumeText.setDepth(503);
    resumeText.setName('resumeText');

    const resumeHit = this.add.rectangle(btnX, btnY, btnWidth, btnHeight, 0x000000, 0);
    resumeHit.setDepth(504);
    resumeHit.setName('resumeHit');
    resumeHit.setInteractive({ useHandCursor: true });

    resumeHit.on('pointerover', () => {
      resumeBtn.setTint(0xdddddd);
    });

    resumeHit.on('pointerout', () => {
      resumeBtn.clearTint();
    });

    resumeHit.on('pointerdown', () => {
      resumeText.setY(btnY + 3);
      resumeBtn.setY(btnY + 3);
    });

    resumeHit.on('pointerup', () => {
      resumeText.setY(btnY);
      resumeBtn.setY(btnY);
      this.resumeGame();
    });

    resumeHit.on('pointerout', () => {
      resumeText.setY(btnY);
      resumeBtn.setY(btnY);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'pause' });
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
    // Top row
    ctx.drawImage(sourceImg, cols[0].x, rows[0].y, cols[0].w, rows[0].h, 0, 0, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[0].y, cols[1].w, rows[0].h, cornerW, 0, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[0].y, cols[2].w, rows[0].h, cornerW + midW, 0, cornerW, cornerH);

    // Middle row
    ctx.drawImage(sourceImg, cols[0].x, rows[1].y, cols[0].w, rows[1].h, 0, cornerH, cornerW, midH);
    ctx.drawImage(sourceImg, cols[1].x, rows[1].y, cols[1].w, rows[1].h, cornerW, cornerH, midW, midH);
    ctx.drawImage(sourceImg, cols[2].x, rows[1].y, cols[2].w, rows[1].h, cornerW + midW, cornerH, cornerW, midH);

    // Bottom row
    ctx.drawImage(sourceImg, cols[0].x, rows[2].y, cols[0].w, rows[2].h, 0, cornerH + midH, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[2].y, cols[1].w, rows[2].h, cornerW, cornerH + midH, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[2].y, cols[2].w, rows[2].h, cornerW + midW, cornerH + midH, cornerW, cornerH);

    // Create texture from canvas
    const textureKey = `btn_9slice_${width}x${height}_${Date.now()}`;
    this.textures.addCanvas(textureKey, canvas);

    // Return image using the composed texture
    const img = this.add.image(x, y, textureKey);
    return img;
  }

  private resumeGame(): void {
    // Remove all pause modal elements
    const elementsToRemove = [
      'pauseOverlay', 'pauseModalBg', 'pauseText', 'resumeBtn', 'resumeText', 'resumeHit',
      'musicToggleBtn', 'musicLabel', 'volumeLabel', 'volumePercent',
      'sliderTrack', 'sliderFill', 'sliderHandle',
    ];

    elementsToRemove.forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });

    // Remove drag listener
    this.input.off('drag');

    gameState.setPaused(false);
    this.scene.resume('GameScene');

    eventManager.emit('ui:modal_closed', { modalType: 'pause' });
  }

  private showLevelUpModal(choices: StatUpgrade[]): void {
    // Pause game
    gameState.setPaused(true);
    this.scene.pause('GameScene');

    // Dark overlay
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH,
      GAME_CONFIG.HEIGHT,
      0x000000,
      0.8
    );
    overlay.setDepth(500);
    overlay.setName('levelUpOverlay');

    // Title
    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, 'LEVEL UP!', {
      font: 'bold 56px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);
    title.setDepth(502);
    title.setName('levelUpTitle');

    // Subtitle
    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, '스탯 강화를 선택하세요', {
      font: '24px NeoDGM',
      color: '#ffffff',
    });
    subtitle.setOrigin(0.5, 0.5);
    subtitle.setDepth(502);
    subtitle.setName('levelUpSubtitle');

    // Create horizontal card layout
    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    choices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      this.createStatChoiceCard(x, cardY, cardWidth, cardHeight, choice, index);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'levelup' });
  }

  private createStatChoiceCard(
    x: number,
    y: number,
    width: number,
    height: number,
    upgrade: StatUpgrade,
    index: number
  ): void {
    const container = this.add.container(x, y);
    container.setDepth(502);
    container.setName(`levelUpChoice${index}`);

    // Card background
    const bg = this.add.graphics();
    bg.fillStyle(0x2c3e50, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
    bg.lineStyle(3, 0x7f8c8d, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);

    // Icon area (top)
    const iconBg = this.add.graphics();
    iconBg.fillStyle(0x34495e, 1);
    iconBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 20, width - 40, 120, 12);

    // Stat icon (emoji based on stat type)
    const statIcons: Record<string, string> = {
      atk: '⚔️',
      atkSpeed: '⚡',
      critChance: '🎯',
      critDamage: '💥',
      maxHp: '❤️',
      hp: '❤️',
      def: '🛡️',
      gateHp: '🏰',
      xpGain: '✨',
    };
    const icon = this.add.text(0, -height / 2 + 80, statIcons[upgrade.stat] || '📈', {
      font: '48px NeoDGM',
    });
    icon.setOrigin(0.5, 0.5);

    // Name
    const nameText = this.add.text(0, -height / 2 + 180, upgrade.name, {
      font: 'bold 28px NeoDGM',
      color: '#ffffff',
    });
    nameText.setOrigin(0.5, 0.5);

    // Description
    const descText = this.add.text(0, -height / 2 + 230, upgrade.description, {
      font: '22px NeoDGM',
      color: '#3498db',
    });
    descText.setOrigin(0.5, 0.5);

    // Select button
    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x27ae60, 1);
    btnBg.fillRoundedRect(-80, height / 2 - 80, 160, 50, 10);

    const btnText = this.add.text(0, height / 2 - 55, '선택', {
      font: 'bold 24px NeoDGM',
      color: '#ffffff',
    });
    btnText.setOrigin(0.5, 0.5);

    container.add([bg, iconBg, icon, nameText, descText, btnBg, btnText]);

    // Make interactive
    const hitArea = this.add.rectangle(x, y, width, height);
    hitArea.setDepth(502);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.setName(`levelUpChoiceHit${index}`);

    hitArea.on('pointerover', () => {
      bg.clear();
      bg.fillStyle(0x34495e, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(4, 0xffd700, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1.02);
    });

    hitArea.on('pointerout', () => {
      bg.clear();
      bg.fillStyle(0x2c3e50, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(3, 0x7f8c8d, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1);
    });

    hitArea.on('pointerup', () => {
      this.selectStatUpgrade(upgrade);
    });
  }

  private selectStatUpgrade(upgrade: StatUpgrade): void {
    console.log(`[LevelUp] Selected: ${upgrade.name}`);

    // Apply upgrade to gameState
    this.applyStatUpgrade(upgrade);

    // Emit event
    eventManager.emit('hero:stat_upgraded', { upgrade });

    // Close modal
    this.closeLevelUpModal();

    // Check if we should show augment modal
    const currentLevel = gameState.getLevel();
    if (MILESTONE_LEVELS.includes(currentLevel as typeof MILESTONE_LEVELS[number])) {
      this.showAugmentModal(currentLevel);
    } else {
      // Resume game
      gameState.setPaused(false);
      this.scene.resume('GameScene');
    }
  }

  private applyStatUpgrade(upgrade: StatUpgrade): void {
    const hero = gameState.getHero();

    if (upgrade.stat === 'gateHp') {
      const gate = gameState.getGate();
      gameState.healGate(upgrade.value);
      console.log(`[StatUpgrade] Gate HP +${upgrade.value} (${gate.hp}/${gate.maxHp})`);
    } else if (upgrade.stat === 'xpGain') {
      // XP gain boost would be applied in progression system
      console.log(`[StatUpgrade] XP gain +${upgrade.value * 100}%`);
    } else {
      const stat = upgrade.stat as keyof typeof hero;
      const currentValue = hero[stat] as number;
      const newValue = upgrade.isPercent
        ? currentValue * (1 + upgrade.value)
        : currentValue + upgrade.value;
      gameState.updateHeroStat(stat, newValue as never);
      console.log(`[StatUpgrade] ${upgrade.stat}: ${currentValue} -> ${newValue}`);
    }
  }

  private closeLevelUpModal(): void {
    // Remove all level up modal elements
    const overlay = this.children.getByName('levelUpOverlay');
    const modalBg = this.children.getByName('levelUpModalBg');
    const title = this.children.getByName('levelUpTitle');
    const subtitle = this.children.getByName('levelUpSubtitle');

    if (overlay) overlay.destroy();
    if (modalBg) modalBg.destroy();
    if (title) title.destroy();
    if (subtitle) subtitle.destroy();

    // Remove choice buttons
    for (let i = 0; i < 3; i++) {
      const choice = this.children.getByName(`levelUpChoice${i}`);
      const hitArea = this.children.getByName(`levelUpChoiceHit${i}`);
      if (choice) choice.destroy();
      if (hitArea) hitArea.destroy();
    }

    eventManager.emit('ui:modal_closed', { modalType: 'levelup' });
  }

  private showAugmentModal(level: number): void {
    // Determine augment tier probabilities based on level
    const probs = AUGMENT_PROBABILITIES[level as keyof typeof AUGMENT_PROBABILITIES];
    if (!probs) {
      console.warn(`[AugmentModal] No probabilities for level ${level}`);
      gameState.setPaused(false);
      this.scene.resume('GameScene');
      return;
    }

    // Select 3 random augments based on tier probabilities
    const choices = this.selectRandomAugments(probs);

    // Dark overlay
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH,
      GAME_CONFIG.HEIGHT,
      0x000000,
      0.8
    );
    overlay.setDepth(500);
    overlay.setName('augmentOverlay');

    // Title
    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, '증강 선택!', {
      font: 'bold 56px NeoDGM',
      color: '#e5e4e2',
      stroke: '#000000',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);
    title.setDepth(502);
    title.setName('augmentTitle');

    // Subtitle
    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, `레벨 ${level} 달성 - 증강을 선택하세요`, {
      font: '24px NeoDGM',
      color: '#ffffff',
    });
    subtitle.setOrigin(0.5, 0.5);
    subtitle.setDepth(502);
    subtitle.setName('augmentSubtitle');

    // Create horizontal card layout
    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    choices.forEach((augment, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      this.createAugmentChoiceCard(x, cardY, cardWidth, cardHeight, augment, index);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'augment' });
  }

  private selectRandomAugments(probs: { silver: number; gold: number; platinum: number }): any[] {
    const choices: any[] = [];
    const existingAugmentIds = gameState.getAugments().map(a => a.id);

    // Select 3 augments based on probabilities
    for (let i = 0; i < 3; i++) {
      const roll = Math.random();
      let tier: AugmentTier;

      if (roll < probs.platinum) {
        tier = 'platinum';
      } else if (roll < probs.platinum + probs.gold) {
        tier = 'gold';
      } else {
        tier = 'silver';
      }

      // Get augments of this tier
      const tierAugments = getAugmentsByTier(tier).filter(a => !existingAugmentIds.includes(a.id));

      if (tierAugments.length > 0) {
        const randomAugment = tierAugments[Math.floor(Math.random() * tierAugments.length)];
        choices.push(randomAugment);
        existingAugmentIds.push(randomAugment.id); // Avoid duplicates in this selection
      }
    }

    return choices;
  }

  private createAugmentChoiceCard(
    x: number,
    y: number,
    width: number,
    height: number,
    augment: any,
    index: number
  ): void {
    const container = this.add.container(x, y);
    container.setDepth(502);
    container.setName(`augmentChoice${index}`);

    // Tier colors
    const tierColors = {
      silver: 0xc0c0c0,
      gold: 0xffd700,
      platinum: 0xe5e4e2,
    };
    const tierColor = tierColors[augment.tier as keyof typeof tierColors] || 0xffffff;

    // Card background
    const bg = this.add.graphics();
    bg.fillStyle(0x2c3e50, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
    bg.lineStyle(3, tierColor, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);

    // Tier badge area (top)
    const tierBadgeBg = this.add.graphics();
    tierBadgeBg.fillStyle(tierColor, 0.3);
    tierBadgeBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 20, width - 40, 50, 12);

    // Tier text
    const tierLabel = augment.tier === 'platinum' ? '플래티넘' : augment.tier === 'gold' ? '골드' : '실버';
    const tierText = this.add.text(0, -height / 2 + 45, tierLabel.toUpperCase(), {
      font: 'bold 24px NeoDGM',
      color: '#ffffff',
    });
    tierText.setOrigin(0.5, 0.5);

    // Icon area
    const iconBg = this.add.graphics();
    iconBg.fillStyle(0x34495e, 1);
    iconBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 90, width - 40, 100, 12);

    // Augment icon (first character or emoji)
    const icon = this.add.text(0, -height / 2 + 140, '⚡', {
      font: '48px NeoDGM',
    });
    icon.setOrigin(0.5, 0.5);

    // Name
    const nameText = this.add.text(0, -height / 2 + 220, augment.name, {
      font: 'bold 26px NeoDGM',
      color: '#ffffff',
    });
    nameText.setOrigin(0.5, 0.5);

    // Description
    const descText = this.add.text(0, -height / 2 + 280, augment.description, {
      font: '18px NeoDGM',
      color: '#bdc3c7',
      wordWrap: { width: width - 40 },
      align: 'center',
    });
    descText.setOrigin(0.5, 0);

    // Select button
    const btnBg = this.add.graphics();
    btnBg.fillStyle(tierColor, 0.8);
    btnBg.fillRoundedRect(-80, height / 2 - 80, 160, 50, 10);

    const btnText = this.add.text(0, height / 2 - 55, '선택', {
      font: 'bold 24px NeoDGM',
      color: '#000000',
    });
    btnText.setOrigin(0.5, 0.5);

    container.add([bg, tierBadgeBg, tierText, iconBg, icon, nameText, descText, btnBg, btnText]);

    // Make interactive
    const hitArea = this.add.rectangle(x, y, width, height);
    hitArea.setDepth(502);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.setName(`augmentChoiceHit${index}`);

    hitArea.on('pointerover', () => {
      bg.clear();
      bg.fillStyle(0x34495e, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(4, tierColor, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1.02);
    });

    hitArea.on('pointerout', () => {
      bg.clear();
      bg.fillStyle(0x2c3e50, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(3, tierColor, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1);
    });

    hitArea.on('pointerup', () => {
      this.selectAugment(augment);
    });
  }

  private selectAugment(augment: any): void {
    console.log(`[Augment] Selected: ${augment.name} (${augment.tier})`);

    // Add to gameState
    const slot = gameState.addAugment(augment);
    console.log(`[Augment] Added to slot ${slot}`);

    // Close modal
    this.closeAugmentModal();

    // Resume game
    gameState.setPaused(false);
    this.scene.resume('GameScene');
  }

  private closeAugmentModal(): void {
    // Remove all augment modal elements
    const overlay = this.children.getByName('augmentOverlay');
    const title = this.children.getByName('augmentTitle');
    const subtitle = this.children.getByName('augmentSubtitle');

    if (overlay) overlay.destroy();
    if (title) title.destroy();
    if (subtitle) subtitle.destroy();

    // Remove choice cards
    for (let i = 0; i < 3; i++) {
      const choice = this.children.getByName(`augmentChoice${i}`);
      const hitArea = this.children.getByName(`augmentChoiceHit${i}`);
      if (choice) choice.destroy();
      if (hitArea) hitArea.destroy();
    }

    eventManager.emit('ui:modal_closed', { modalType: 'augment' });
  }

  private createLaneControls(): void {
    const x = GAME_CONFIG.WIDTH - 80;

    // Up button (move to higher lane index = visually lower on screen)
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 - 80, '▲', () => {
      this.moveLane(-1);
    });

    // Down button
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 + 80, '▼', () => {
      this.moveLane(1);
    });

    // Lane indicators on the left side
    LANE_ORDER.forEach((lane) => {
      const indicator = this.add.graphics();
      this.laneIndicators.set(lane, indicator);
    });

    // Initial lane indicator update
    this.updateLaneIndicators();

    // Listen for lane change events
    eventManager.on('hero:lane_changed', () => {
      this.updateLaneIndicators();
    });
  }

  private createLaneButton(
    x: number,
    y: number,
    symbol: string,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    // Use blue square button asset
    const bg = this.add.image(0, 0, 'btn_blue_square');
    bg.setScale(1.4);
    bg.setInteractive({ useHandCursor: true });

    const text = this.add.text(0, 0, symbol, {
      font: 'bold 28px NeoDGM',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);

    container.add([bg, text]);

    bg.on('pointerdown', () => {
      if (!gameState.isPaused() && !gameState.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
      }
    });

    bg.on('pointerup', () => {
      if (!gameState.isPaused() && !gameState.isGameOver()) {
        bg.setTexture('btn_blue_square');
        onClick();
      }
    });

    bg.on('pointerout', () => {
      bg.setTexture('btn_blue_square');
    });

    return container;
  }

  private moveLane(direction: number): void {
    const currentLane = gameState.getHeroLane();
    const currentIndex = LANE_ORDER.indexOf(currentLane);
    const newIndex = Math.max(0, Math.min(LANE_ORDER.length - 1, currentIndex + direction));

    if (newIndex !== currentIndex) {
      const newLane = LANE_ORDER[newIndex];
      gameState.setHeroLane(newLane);
      eventManager.emit('hero:lane_changed', { lane: newLane });
    }
  }

  private updateLaneIndicators(): void {
    const currentLane = gameState.getHeroLane();
    const indicatorX = 120;
    const indicatorWidth = 80;
    const indicatorHeight = 20;

    LANE_ORDER.forEach((lane) => {
      const indicator = this.laneIndicators.get(lane);
      if (indicator) {
        indicator.clear();

        const y = LANES[lane].y;
        const isActive = lane === currentLane;

        if (isActive) {
          // Active lane - bright highlight
          indicator.fillStyle(COLORS.HERO, 0.8);
          indicator.fillRoundedRect(
            indicatorX - indicatorWidth / 2,
            y - indicatorHeight / 2,
            indicatorWidth,
            indicatorHeight,
            5
          );
        } else {
          // Inactive lane - dim indicator
          indicator.fillStyle(0x666666, 0.4);
          indicator.fillRoundedRect(
            indicatorX - indicatorWidth / 2,
            y - indicatorHeight / 2,
            indicatorWidth,
            indicatorHeight,
            5
          );
        }
      }
    });
  }

  update(_time: number, delta: number): void {
    if (gameState.isGameOver()) return;

    // Update time display
    const totalSeconds = Math.floor(gameState.getTime() / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    this.timeText.setText(
      `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    );

    // Update skill cooldowns
    this.updateSkillCooldowns(delta);
  }

  private updateSkillCooldowns(delta: number): void {
    this.skillButtons.forEach((button) => {
      // Check if R skill is locked
      const isRLocked = gameState.getLevel() < getSkillUnlockLevel(gameState.getSelectedHeroType() as HeroType, button.key);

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

  private unlockRSkill(): void {
    const rButton = this.skillButtons.find(btn => btn.key === 'R');
    if (rButton) {
      // Remove lock tint and text
      rButton.background.clearTint();
      rButton.cooldownText.setVisible(false);

      // Get icon from container and clear tint
      const icon = rButton.container.getAt(1) as Phaser.GameObjects.Image;
      if (icon) {
        icon.clearTint();
      }

      console.log('[Skill] R skill unlocked at level 6');
    }
  }

  shutdown(): void {
    eventManager.removeAllListeners('score:updated');
    eventManager.removeAllListeners('hero:level_up');
    eventManager.removeAllListeners('xp:gained');
    eventManager.removeAllListeners('augment:selected');
    eventManager.removeAllListeners('difficulty:breakthrough');
    eventManager.removeAllListeners('hero:lane_changed');
    eventManager.removeAllListeners('wave:started');
  }
}
