// PracticeScene - Full practice mode with augment panel, DPS stats, dummies
// Extends GamePhaserScene with practice-specific features from old PracticeScene

import Phaser from 'phaser';
import { GamePhaserScene } from './GamePhaserScene';
import { GameController } from '../domain/services/GameController';
import { EffectSystem } from '../systems/EffectSystem';
import { GAME_CONFIG, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS } from '../data/AugmentData';
import { getSkill } from '../data/SkillData';
import type { SkillKey } from '../data/SkillData';
import type { Augment } from '../domain/interfaces/types';

export class PracticeScene extends GamePhaserScene {
  // Practice stats
  private totalDamage: number = 0;
  private damageHistory: { time: number; damage: number }[] = [];
  private hitCount: number = 0;

  // UI elements
  private dpsText!: Phaser.GameObjects.Text;
  private totalDamageText!: Phaser.GameObjects.Text;
  private hitCountText!: Phaser.GameObjects.Text;

  // Augment panel
  private augmentPanel!: Phaser.GameObjects.Container;
  private activeAugments: Set<string> = new Set();
  private augmentButtons: Map<string, Phaser.GameObjects.Container> = new Map();

  // Scroll
  private scrollY: number = 0;
  private maxScrollY: number = 0;
  private augmentListContainer!: Phaser.GameObjects.Container;
  private augmentListStartY: number = 0;

  // Stat value text references
  private statValueTexts: Map<string, Phaser.GameObjects.Text> = new Map();

  // Dummy damage labels
  private dummyLabels: Map<string, Phaser.GameObjects.Text> = new Map();

  constructor() {
    super();
    // Override scene key
    (this.sys as any).settings.key = 'PracticeScene';
  }

  init(data: { heroType?: 'knight' | 'archer' }) {
    this.gameController = new GameController({ heroType: data.heroType || 'knight', practiceMode: true });
  }

  create() {
    this.resetPracticeState();

    // Initialize effect system
    this.effectSystem = new EffectSystem(this);

    // Background with augment panel overlay
    this.createBackground();
    this.createDecorationsPractice();

    // Lane visuals
    this.createLaneVisualsPractice();

    // Wall (simplified for practice)
    this.createWallPractice();

    // Hero
    this.createHeroPractice();

    // Dummies
    this.createDummies();

    // Augment panel
    this.createAugmentPanel();

    // Stats display
    this.createStatsDisplay();

    // Controls
    this.createControls();

    // Lane controls
    this.createLaneControlsPractice();

    // Skill buttons (bottom area)
    this.createSkillButtonsPractice();

    // Input
    this.setupInput();
  }

  private resetPracticeState(): void {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;
    this.activeAugments.clear();
    this.scrollY = 0;
    this.statValueTexts.clear();
    this.augmentButtons.clear();
    this.dummyLabels.clear();
  }

  // =============================================
  // BACKGROUND (practice-specific)
  // =============================================

  protected createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI Area (top 30%)
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    bg.fillStyle(0x16213e, 0.8);
    bg.fillRect(0, LAYOUT.UI_AREA_PX - 40, GAME_CONFIG.WIDTH, 40);

    // Game Area lanes
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Grass texture
    bg.lineStyle(1, 0x2d5a2d, 0.3);
    for (let i = 0; i < GAME_CONFIG.WIDTH; i += 40) {
      for (let j = gameStartY + 20; j < GAME_CONFIG.HEIGHT - 20; j += 30) {
        const offset = (j % 60 === 0) ? 20 : 0;
        bg.lineBetween(i + offset, j, i + offset + 15, j - 8);
        bg.lineBetween(i + offset, j, i + offset + 10, j - 12);
      }
    }

    bg.lineStyle(3, 0x444466, 0.8);
    bg.lineBetween(0, gameStartY, GAME_CONFIG.WIDTH, gameStartY);

    // Augment panel background (left side)
    const panelBg = this.add.graphics();
    panelBg.setDepth(-1);
    panelBg.fillStyle(0x1a1a2e, 0.95);
    panelBg.fillRect(0, 0, 280, GAME_CONFIG.HEIGHT);
    panelBg.lineStyle(2, 0x444466, 1);
    panelBg.lineBetween(280, 0, 280, GAME_CONFIG.HEIGHT);
  }

  private createDecorationsPractice(): void {
    // Clouds
    const cloudData = [
      { x: 450, y: 50, key: 'cloud1', scale: 0.3 },
      { x: 750, y: 100, key: 'cloud2', scale: 0.35 },
      { x: 1050, y: 60, key: 'cloud3', scale: 0.32 },
    ];

    cloudData.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const cloud = this.add.sprite(data.x, data.y, data.key);
        cloud.setScale(data.scale);
        cloud.setDepth(5);

        this.tweens.add({
          targets: cloud,
          x: cloud.x + 30,
          duration: 8000,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    });

    // Rocks in lanes
    const rockData = [
      { x: 600, y: LANES['top'].y + 50, key: 'rock1', scale: 0.45 },
      { x: 900, y: LANES['mid'].y + 55, key: 'rock2', scale: 0.4 },
      { x: 700, y: LANES['bottom'].y + 60, key: 'rock1', scale: 0.42 },
    ];

    rockData.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const rock = this.add.sprite(data.x, data.y, data.key);
        rock.setScale(data.scale);
        rock.setDepth(0);
        rock.setOrigin(0.5, 1);
      }
    });
  }

  private createLaneVisualsPractice(): void {
    const graphics = this.add.graphics();
    graphics.setDepth(1);

    graphics.lineStyle(2, 0x555555, 0.5);
    graphics.lineBetween(0, LANES.top.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.top.y + LAYOUT.GAME_AREA_PX / 6);
    graphics.lineBetween(0, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6);
  }

  // =============================================
  // WALL (practice - simplified)
  // =============================================

  private createWallPractice(): void {
    const wallX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.08;

    const wall = this.add.graphics();
    wall.setDepth(5);
    wall.lineStyle(3, 0x8b4513, 0.5);
    wall.lineBetween(wallX, LAYOUT.GAME_AREA_START_Y, wallX, GAME_CONFIG.HEIGHT);
  }

  // =============================================
  // HERO (practice - offset for panel)
  // =============================================

  private createHeroPractice(): void {
    const heroType = this.gameController.getHeroType();
    const heroTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
    const heroX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.15;

    this.heroSprite = this.add.sprite(heroX, LANES.mid.y, heroTexture);
    this.heroSprite.setDepth(10);
    this.heroSprite.setScale(0.75);
    this.heroSprite.setOrigin(0.5, 0.75); // lower-body at lane center

    const idleAnimKey = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
    if (this.anims.exists(idleAnimKey)) {
      this.heroSprite.play(idleAnimKey);
    }
  }

  // =============================================
  // DUMMIES
  // =============================================

  private createDummies(): void {
    // Spawn domain-level dummies
    LANE_ORDER.forEach((lane) => {
      this.gameController.spawnDummy(lane);
    });

    // Visual dummy sprites and labels
    const dummyX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.7;

    LANE_ORDER.forEach((lane) => {
      const y = LANES[lane].y;

      // Dummy sprite
      const idleKey = 'enemy_tank_idle';
      let sprite: Phaser.GameObjects.Sprite;
      if (this.textures.exists(idleKey)) {
        sprite = this.add.sprite(dummyX, y, idleKey);
        sprite.setScale(1.2);
        sprite.setFlipX(true);
        if (this.anims.exists('enemy_tank_idle')) {
          sprite.play('enemy_tank_idle');
        }
      } else if (this.textures.exists('enemy_tank_run')) {
        sprite = this.add.sprite(dummyX, y, 'enemy_tank_run');
        sprite.setScale(0.8);
      } else {
        sprite = this.add.sprite(dummyX, y, '__DEFAULT');
      }
      sprite.setDepth(5);

      // Health bar (always full)
      const healthBar = this.add.graphics();
      healthBar.setDepth(6);
      this.drawDummyHealthBar(healthBar, dummyX, y - 50);

      // "Invincible" label
      const invLabel = this.add.text(dummyX, y - 62, 'Invincible', {
        font: '10px NeoDGM', color: '#ffff00',
      });
      invLabel.setOrigin(0.5, 0.5);
      invLabel.setDepth(7);

      // Damage text
      const damageText = this.add.text(dummyX, y + 50, 'DMG: 0', {
        font: 'bold 14px NeoDGM', color: '#ffffff',
        stroke: '#000000', strokeThickness: 2,
      });
      damageText.setOrigin(0.5, 0);
      damageText.setDepth(6);

      this.dummyLabels.set(lane, damageText);
    });
  }

  private drawDummyHealthBar(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const width = 60;
    const height = 8;

    graphics.clear();
    graphics.fillStyle(0x333333, 1);
    graphics.fillRect(x - width / 2, y, width, height);
    graphics.fillStyle(0x888888, 1);
    graphics.fillRect(x - width / 2, y, width, height);
    graphics.lineStyle(1, 0x000000, 1);
    graphics.strokeRect(x - width / 2, y, width, height);
  }

  // =============================================
  // AUGMENT PANEL (from old PracticeScene)
  // =============================================

  private createAugmentPanel(): void {
    this.augmentPanel = this.add.container(0, 0);
    this.augmentPanel.setDepth(100);

    // Title
    const heroType = this.gameController.getHeroType();
    const heroName = heroType === 'knight' ? 'Knight' : 'Archer';
    const title = this.add.text(140, 15, `Practice Mode (${heroName})`, {
      font: 'bold 18px NeoDGM', color: '#ffffff',
    });
    title.setOrigin(0.5, 0);
    this.augmentPanel.add(title);

    // Active count
    const activeCount = this.add.text(140, 40, 'Active: 0', {
      font: '12px NeoDGM', color: '#aaaaaa',
    });
    activeCount.setOrigin(0.5, 0);
    activeCount.setName('activeCount');
    this.augmentPanel.add(activeCount);

    // Scrollable content
    this.augmentListStartY = 60;
    this.augmentListContainer = this.add.container(0, this.augmentListStartY);
    this.augmentPanel.add(this.augmentListContainer);

    // Mask for scroll area
    const maskShape = this.add.graphics();
    maskShape.fillStyle(0xffffff);
    maskShape.fillRect(0, this.augmentListStartY, 280, GAME_CONFIG.HEIGHT - this.augmentListStartY - 10);
    const mask = maskShape.createGeometryMask();
    this.augmentListContainer.setMask(mask);

    let y = 0;

    // Stat adjustment section
    y = this.createStatAdjustmentUI(y);
    y += 15;

    // Tier sections
    y = this.createTierSection('SILVER', SILVER_AUGMENTS as any, y, 0xc0c0c0);
    y = this.createTierSection('GOLD', GOLD_AUGMENTS as any, y, 0xffd700);
    y = this.createTierSection('PLATINUM', PLATINUM_AUGMENTS as any, y, 0xe5e4e2);

    this.maxScrollY = Math.max(0, y - (GAME_CONFIG.HEIGHT - this.augmentListStartY - 30));

    this.createScrollIndicators();
  }

  private createTierSection(tierName: string, augments: Augment[], startY: number, color: number): number {
    let y = startY;

    const header = this.add.text(140, y, `${tierName} (${augments.length})`, {
      font: 'bold 16px NeoDGM',
      color: `#${color.toString(16).padStart(6, '0')}`,
    });
    header.setOrigin(0.5, 0);
    this.augmentListContainer.add(header);
    y += 30;

    augments.forEach((augment) => {
      const btn = this.createAugmentButton(augment, y);
      this.augmentListContainer.add(btn);
      this.augmentButtons.set(augment.id, btn);
      y += 36;
    });

    y += 15;
    return y;
  }

  private createAugmentButton(augment: Augment, y: number): Phaser.GameObjects.Container {
    const container = this.add.container(140, y);

    const bg = this.add.rectangle(0, 0, 250, 32, 0x2a2a4e, 1);
    bg.setStrokeStyle(1, 0x444466);
    container.add(bg);

    const name = this.add.text(-115, 0, augment.name, {
      font: '13px NeoDGM', color: '#ffffff',
    });
    name.setOrigin(0, 0.5);
    container.add(name);

    // Toggle icon: prefer ui_toggle_off image, fall back to text desc
    const useToggleImage = this.textures.exists('ui_toggle_off') && this.textures.exists('ui_toggle_on');
    if (useToggleImage) {
      const toggleImg = this.add.image(105, 0, 'ui_toggle_off');
      toggleImg.setDisplaySize(28, 16).setName('toggle');
      container.add(toggleImg);
    } else {
      const desc = this.add.text(115, 0, this.getShortDesc(augment), {
        font: '11px NeoDGM', color: '#888888',
      });
      desc.setOrigin(1, 0.5);
      container.add(desc);
    }

    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => {
      if (!this.activeAugments.has(augment.id)) {
        bg.setFillStyle(0x3a3a5e);
      }
    });

    bg.on('pointerout', () => {
      if (!this.activeAugments.has(augment.id)) {
        bg.setFillStyle(0x2a2a4e);
      }
    });

    bg.on('pointerup', () => {
      this.toggleAugment(augment, bg, name);
    });

    return container;
  }

  private getShortDesc(augment: Augment): string {
    const d = augment.description;
    return d.length > 18 ? d.substring(0, 16) + '..' : d;
  }

  private toggleAugment(augment: Augment, bg: Phaser.GameObjects.Rectangle, name: Phaser.GameObjects.Text): void {
    const btn = this.augmentButtons.get(augment.id);
    const toggleImg = btn ? (btn.getByName('toggle') as Phaser.GameObjects.Image | null) : null;

    if (this.activeAugments.has(augment.id)) {
      this.activeAugments.delete(augment.id);
      this.gameController.removeAugment(augment.id);
      bg.setFillStyle(0x2a2a4e);
      bg.setStrokeStyle(1, 0x444466);
      name.setColor('#ffffff');
      if (toggleImg) toggleImg.setTexture('ui_toggle_off');
    } else {
      this.activeAugments.add(augment.id);
      this.gameController.addAugment(augment);
      bg.setFillStyle(0x4a6a4a);
      bg.setStrokeStyle(2, 0x6a8a6a);
      name.setColor('#90ff90');
      if (toggleImg) toggleImg.setTexture('ui_toggle_on');
    }

    const countText = this.augmentPanel.getByName('activeCount') as Phaser.GameObjects.Text;
    if (countText) {
      countText.setText(`Active: ${this.activeAugments.size}`);
    }
  }

  private createScrollIndicators(): void {
    const upArrow = this.add.text(265, this.augmentListStartY + 5, '▲', {
      font: '16px NeoDGM', color: '#666666',
    });
    upArrow.setOrigin(0.5, 0);
    upArrow.setInteractive({ useHandCursor: true });
    upArrow.on('pointerup', () => this.scroll(-100));
    this.augmentPanel.add(upArrow);

    const downArrow = this.add.text(265, GAME_CONFIG.HEIGHT - 65, '▼', {
      font: '16px NeoDGM', color: '#666666',
    });
    downArrow.setOrigin(0.5, 0);
    downArrow.setInteractive({ useHandCursor: true });
    downArrow.on('pointerup', () => this.scroll(100));
    this.augmentPanel.add(downArrow);
  }

  private scroll(delta: number): void {
    this.scrollY = Phaser.Math.Clamp(this.scrollY + delta, 0, this.maxScrollY);
    this.augmentListContainer.setY(this.augmentListStartY - this.scrollY);
  }

  // =============================================
  // STAT ADJUSTMENT (from old PracticeScene)
  // =============================================

  private createStatAdjustmentUI(startY: number): number {
    let y = startY;

    const sectionTitle = this.add.text(140, y, 'Stat Adjustment', {
      font: 'bold 14px NeoDGM', color: '#ffcc66',
    });
    sectionTitle.setOrigin(0.5, 0);
    this.augmentListContainer.add(sectionTitle);
    y += 25;

    y = this.createStatControl(y, 'ATK', 'atk', 10, 1000, 10);
    y = this.createStatControl(y, 'ATK Speed', 'atkSpeed', 0.5, 5.0, 0.1);
    y = this.createStatControl(y, 'Crit %', 'critChance', 0, 1, 0.05);
    y = this.createStatControl(y, 'Def', 'def', 0, 100, 5);

    return y;
  }

  private createStatControl(startY: number, label: string, stat: string, min: number, max: number, step: number): number {
    const y = startY;
    const container = this.add.container(0, y);
    this.augmentListContainer.add(container);

    const statLabel = this.add.text(20, 0, label, {
      font: '11px NeoDGM', color: '#cccccc',
    });
    statLabel.setOrigin(0, 0.5);
    container.add(statLabel);

    const currentValue = this.getStatValue(stat);
    const displayValue = this.formatStatValue(stat, currentValue);
    const valueText = this.add.text(140, 0, displayValue, {
      font: 'bold 11px NeoDGM', color: '#ffffff',
    });
    valueText.setOrigin(0.5, 0.5);
    container.add(valueText);

    this.statValueTexts.set(stat, valueText);

    const minusBtn = this.createSmallButton(200, 0, '-', () => {
      this.adjustStat(stat, -step, min, max);
    });
    container.add(minusBtn);

    const plusBtn = this.createSmallButton(240, 0, '+', () => {
      this.adjustStat(stat, step, min, max);
    });
    container.add(plusBtn);

    return y + 22;
  }

  private createSmallButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const isPlusMinus = text === '+' || text === '-';
    const uiKey = text === '+' ? 'ui_btn_plus' : (text === '-' ? 'ui_btn_minus' : null);
    const useImage = isPlusMinus && uiKey && this.textures.exists(uiKey);

    if (useImage && uiKey) {
      const img = this.add.image(0, 0, uiKey);
      img.setDisplaySize(22, 22);
      img.setInteractive({ useHandCursor: true });
      img.on('pointerover', () => img.setAlpha(0.75));
      img.on('pointerout', () => img.setAlpha(1));
      img.on('pointerup', () => callback());
      container.add(img);
    } else {
      const bg = this.add.rectangle(0, 0, 30, 18, 0x4a4a6a, 1);
      bg.setStrokeStyle(1, 0x6a6a8a);
      container.add(bg);

      const label = this.add.text(0, 0, text, {
        font: 'bold 12px NeoDGM', color: '#ffffff',
      });
      label.setOrigin(0.5, 0.5);
      container.add(label);

      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => bg.setFillStyle(0x5a5a7a));
      bg.on('pointerout', () => bg.setFillStyle(0x4a4a6a));
      bg.on('pointerup', () => callback());
    }

    return container;
  }

  private getStatValue(stat: string): number {
    const hero = this.gameController.getHero();
    const stats = hero.getStats();
    switch (stat) {
      case 'atk': return stats.atk;
      case 'atkSpeed': return stats.atkSpeed;
      case 'critChance': return stats.critChance;
      case 'def': return stats.def;
      default: return 0;
    }
  }

  private formatStatValue(stat: string, value: number): string {
    if (stat === 'critChance') return `${(value * 100).toFixed(0)}%`;
    if (stat === 'atkSpeed') return value.toFixed(1);
    return Math.floor(value).toString();
  }

  private adjustStat(stat: string, delta: number, min: number, max: number): void {
    const currentValue = this.getStatValue(stat);
    let newValue = currentValue + delta;
    newValue = Phaser.Math.Clamp(newValue, min, max);

    if (stat === 'atkSpeed') {
      newValue = Math.round(newValue * 10) / 10;
    } else if (stat === 'critChance') {
      newValue = Math.round(newValue * 100) / 100;
    } else {
      newValue = Math.round(newValue);
    }

    // Apply delta to hero model
    const actualDelta = newValue - currentValue;
    if (actualDelta !== 0) {
      this.gameController.getHero().applyStat(stat, actualDelta, false);
    }

    const valueText = this.statValueTexts.get(stat);
    if (valueText) {
      valueText.setText(this.formatStatValue(stat, newValue));
    }
  }

  // =============================================
  // STATS DISPLAY
  // =============================================

  private createStatsDisplay(): void {
    const statsX = GAME_CONFIG.WIDTH - 150;

    this.dpsText = this.add.text(statsX, 20, 'DPS: 0', {
      font: 'bold 18px NeoDGM', color: '#ff6666',
    });
    this.dpsText.setOrigin(0.5, 0);
    this.dpsText.setDepth(100);

    this.totalDamageText = this.add.text(statsX, 45, 'Total DMG: 0', {
      font: '14px NeoDGM', color: '#ffffff',
    });
    this.totalDamageText.setOrigin(0.5, 0);
    this.totalDamageText.setDepth(100);

    this.hitCountText = this.add.text(statsX, 68, 'Hits: 0', {
      font: '14px NeoDGM', color: '#aaaaaa',
    });
    this.hitCountText.setOrigin(0.5, 0);
    this.hitCountText.setDepth(100);
  }

  // =============================================
  // CONTROLS
  // =============================================

  private createControls(): void {
    const centerX = 280 + (GAME_CONFIG.WIDTH - 280) / 2;

    // Back button
    this.createButtonPractice(340, 30, '← Back', () => {
      this.scene.start('MenuScene');
    }, 120, 40);

    // Reset button
    this.createButtonPractice(centerX, 30, 'RESET', () => {
      this.resetStats();
    }, 80, 40);

    // Clear all augments button
    this.createButtonPractice(centerX + 100, 30, 'CLEAR ALL', () => {
      this.clearAllAugments();
    }, 100, 40);
  }

  private createButtonPractice(x: number, y: number, text: string, callback: () => void, width: number = 100, height: number = 40): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);
    container.setDepth(100);

    // Pick ui flat button variant based on purpose
    const isBack = text.includes('BACK') || text.includes('back');
    const isReset = text.includes('RESET') || text.includes('reset');
    const uiKey = isBack ? 'ui_btn_3' : (isReset ? 'ui_btn_1' : null);
    const useImage = uiKey !== null && this.textures.exists(uiKey);

    if (useImage && uiKey) {
      const img = this.add.image(0, 0, uiKey);
      img.setDisplaySize(width, height);
      img.setInteractive({ useHandCursor: true });
      img.on('pointerover', () => img.setAlpha(0.8));
      img.on('pointerout', () => img.setAlpha(1));
      img.on('pointerup', () => callback());
      container.add(img);
    } else {
      const bg = this.add.rectangle(0, 0, width, height, 0x4a4a6a, 1);
      bg.setStrokeStyle(2, 0x6a6a8a);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => bg.setFillStyle(0x5a5a7a));
      bg.on('pointerout', () => bg.setFillStyle(0x4a4a6a));
      bg.on('pointerup', () => callback());
      container.add(bg);
    }

    const label = this.add.text(0, 0, text, {
      font: 'bold 14px NeoDGM', color: '#ffffff',
      stroke: '#000000', strokeThickness: 2,
    });
    label.setOrigin(0.5, 0.5);
    container.add(label);

    return container;
  }

  private createLaneControlsPractice(): void {
    const x = GAME_CONFIG.WIDTH - 50;

    this.createButtonPractice(x, LANES['top'].y, '▲', () => {
      this.gameController.moveHeroUp();
      this.animateHeroMovePractice();
    }, 50, 50);

    this.createButtonPractice(x, LANES['bottom'].y, '▼', () => {
      this.gameController.moveHeroDown();
      this.animateHeroMovePractice();
    }, 50, 50);
  }

  private animateHeroMovePractice(): void {
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;

    this.tweens.add({
      targets: this.heroSprite,
      y: targetY,
      duration: 150,
      ease: 'Power2',
    });
  }

  private resetStats(): void {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;

    this.gameController.resetDummies();
    this.gameController.resetDamageTracking();

    this.dummyLabels.forEach(label => label.setText('DMG: 0'));
    this.dpsText?.setText('DPS: 0');
    this.totalDamageText?.setText('Total DMG: 0');
    this.hitCountText?.setText('Hits: 0');
  }

  private clearAllAugments(): void {
    this.activeAugments.forEach((id) => {
      this.gameController.removeAugment(id);

      const btn = this.augmentButtons.get(id);
      if (btn) {
        const bg = btn.getAt(0) as Phaser.GameObjects.Rectangle;
        const name = btn.getAt(1) as Phaser.GameObjects.Text;
        bg.setFillStyle(0x2a2a4e);
        bg.setStrokeStyle(1, 0x444466);
        name.setColor('#ffffff');
      }
    });

    this.activeAugments.clear();

    const countText = this.augmentPanel.getByName('activeCount') as Phaser.GameObjects.Text;
    if (countText) {
      countText.setText('Active: 0');
    }
  }

  // =============================================
  // INPUT (practice-specific)
  // =============================================

  protected setupInput(): void {
    // Lane movement (keyboard)
    this.input.keyboard?.on('keydown-UP', () => {
      this.gameController.moveHeroUp();
      this.animateHeroMovePractice();
    });
    this.input.keyboard?.on('keydown-DOWN', () => {
      this.gameController.moveHeroDown();
      this.animateHeroMovePractice();
    });

    // Skills (keyboard)
    this.input.keyboard?.on('keydown-Q', () => this.tryUseSkillPractice('Q'));
    this.input.keyboard?.on('keydown-W', () => this.tryUseSkillPractice('W'));
    this.input.keyboard?.on('keydown-E', () => this.tryUseSkillPractice('E'));
    this.input.keyboard?.on('keydown-R', () => this.tryUseSkillPractice('R'));

    // ESC to menu
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MenuScene'));

    // Mouse wheel for augment panel
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gameObjects: unknown[], _deltaX: number, deltaY: number) => {
      if (_pointer.x < 280) {
        this.scroll(deltaY > 0 ? 50 : -50);
      }
    });
  }

  private tryUseSkillPractice(key: 'Q' | 'W' | 'E' | 'R'): void {
    const hero = this.gameController.getHero();
    if (!hero.isSkillReady(key)) return;

    const events = this.gameController.useSkill(key);
    {
      if (events.length > 0) this.processEvents(events);
      const heroType = this.gameController.getHeroType();
      const heroX = this.heroSprite.x;
      const heroY = this.heroSprite.y;

      if (heroType === 'knight') {
        switch (key) {
          case 'Q': this.effectSystem.showKnightQEffect(heroX, heroY, this.gameController.getHeroLane()); break;
          case 'W': this.effectSystem.showKnightWEffect(heroX, heroY); break;
          case 'E': this.effectSystem.showKnightEEffect(heroY); break;
          case 'R': this.effectSystem.showKnightREffect(); break;
        }
      } else {
        switch (key) {
          case 'Q': this.effectSystem.showArcherQEffect(heroX, heroY); break;
          case 'W': this.effectSystem.showArcherWEffect(heroX, heroY); break;
          case 'E': this.effectSystem.showArcherEEffect(); break;
          case 'R': this.effectSystem.showArcherREffect(); break;
        }
      }
    }
  }

  // =============================================
  // SKILL BUTTONS (practice)
  // =============================================

  private createSkillButtonsPractice(): void {
    const skillKeys: SkillKey[] = ['Q', 'W', 'E', 'R'];
    const heroType = this.gameController.getHeroType();

    const buttonSize = 60;
    const spacing = 15;
    const totalWidth = skillKeys.length * buttonSize + (skillKeys.length - 1) * spacing;
    const panelOffset = 280;
    const startX = panelOffset + (GAME_CONFIG.WIDTH - panelOffset - totalWidth) / 2 + buttonSize / 2;
    const y = GAME_CONFIG.HEIGHT - 45;

    // Bottom bar background
    const bottomBar = this.add.graphics();
    bottomBar.fillStyle(0x1a1a2e, 0.9);
    bottomBar.fillRect(panelOffset, GAME_CONFIG.HEIGHT - 80, GAME_CONFIG.WIDTH - panelOffset, 80);
    bottomBar.setDepth(100);

    skillKeys.forEach((key, index) => {
      const x = startX + index * (buttonSize + spacing);
      const skill = getSkill(heroType, key);

      const container = this.add.container(x, y);
      container.setDepth(103);

      const bgTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2'
        : (this.textures.exists('btn_blue_square') ? 'btn_blue_square' : '__DEFAULT');
      const bg = this.add.image(0, 0, bgTexture);
      bg.setDisplaySize(60, 50);
      bg.setInteractive({ useHandCursor: true });

      const keyLabel = this.add.text(-22, -22, key, {
        font: 'bold 14px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 3,
      });
      keyLabel.setOrigin(0.5, 0.5);

      const nameLabel = this.add.text(0, 20, skill.name.substring(0, 2), {
        font: 'bold 10px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      });
      nameLabel.setOrigin(0.5, 0.5);

      container.add([bg, keyLabel, nameLabel]);

      bg.on('pointerdown', () => {
        if (this.textures.exists('ui_btn_4')) {
          bg.setTexture('ui_btn_4');
        } else if (this.textures.exists('btn_blue_square_pressed')) {
          bg.setTexture('btn_blue_square_pressed');
        }
        this.tryUseSkillPractice(key);
      });

      bg.on('pointerup', () => {
        if (this.textures.exists('ui_btn_2')) {
          bg.setTexture('ui_btn_2');
        } else if (this.textures.exists('btn_blue_square')) {
          bg.setTexture('btn_blue_square');
        }
      });

      bg.on('pointerout', () => {
        if (this.textures.exists('ui_btn_2')) {
          bg.setTexture('ui_btn_2');
        } else if (this.textures.exists('btn_blue_square')) {
          bg.setTexture('btn_blue_square');
        }
      });
    });
  }

  // =============================================
  // UPDATE LOOP
  // =============================================

  update(time: number, delta: number) {
    if (!this.gameController || this.gameController.isGameOver()) return;

    const result = this.gameController.tick(delta);

    // Process events
    for (const event of result.events) {
      if (event.type === 'enemy_damaged') {
        this.totalDamage += event.damage;
        this.hitCount++;
        this.damageHistory.push({ time, damage: event.damage });
        if (this.damageHistory.length > 1000) {
          this.damageHistory = this.damageHistory.slice(-500);
        }

        // Show damage number
        // Find dummy sprite position for this lane
        const lane = this.gameController.getHeroLane();
        const laneY = LANES[lane].y;
        const dummyX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.7;
        this.effectSystem.showDamageNumber(dummyX, laneY - 30, event.damage, event.isCrit);

        // Update per-lane damage label
        const label = this.dummyLabels.get(lane);
        if (label) {
          const current = parseInt(label.text.replace(/[^0-9]/g, '') || '0', 10);
          label.setText(`DMG: ${this.formatNumber(current + event.damage)}`);
        }
      }

      if (event.type === 'hero_attack') {
        // Play attack animation
        const heroType = this.gameController.getHeroType();
        const attackAnim = heroType === 'archer' ? 'archer_shoot' : 'hero_attack';
        const idleAnim = heroType === 'archer' ? 'archer_idle' : 'hero_idle';

        if (this.anims.exists(attackAnim)) {
          this.heroSprite.play(attackAnim);
          this.heroSprite.once('animationcomplete', () => {
            if (this.anims.exists(idleAnim)) {
              this.heroSprite.play(idleAnim);
            }
          });
        }

        // Knight slash effect
        if (heroType === 'knight') {
          const lane = this.gameController.getHeroLane();
          const dummyX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.7;
          const laneY = LANES[lane].y;
          this.effectSystem.showSlash(
            { x: this.heroSprite.x, y: this.heroSprite.y },
            { x: dummyX, y: laneY },
          );
        }
      }
    }

    // Sync hero Y
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;
    if (Math.abs(this.heroSprite.y - targetY) > 1 && !this.tweens.isTweening(this.heroSprite)) {
      this.heroSprite.y = targetY;
    }

    // Update DPS
    this.updateDPS(time);
  }

  private updateDPS(time: number): void {
    const cutoff = time - 5000;
    this.damageHistory = this.damageHistory.filter(h => h.time >= cutoff);

    const totalRecent = this.damageHistory.reduce((sum, h) => sum + h.damage, 0);
    const dps = Math.floor(totalRecent / 5);

    this.dpsText?.setText(`DPS: ${this.formatNumber(dps)}`);
    this.totalDamageText?.setText(`Total DMG: ${this.formatNumber(this.totalDamage)}`);
    this.hitCountText?.setText(`Hits: ${this.hitCount}`);
  }

  private formatNumber(num: number): string {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return Math.floor(num).toString();
  }

  shutdown() {
    this.enemySprites?.forEach(s => s.destroy());
    this.enemySprites?.clear();
    this.enemyHealthBars?.forEach(h => h.destroy());
    this.enemyHealthBars?.clear();
    this.dummyLabels?.forEach(l => l.destroy());
    this.dummyLabels?.clear();
  }
}
