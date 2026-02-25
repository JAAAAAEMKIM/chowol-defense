// Practice Scene - Sandbox for testing augments

import Phaser from 'phaser';
import { GAME_CONFIG, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { eventManager } from '../managers/EventManager';
import { ALL_AUGMENTS, SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS } from '../data/AugmentData';
import type { Lane, Augment, HeroStats } from '../types/GameTypes';
import { BaseGameScene, EnemySprite } from './BaseGameScene';
import { KnightHero } from '../entities/heroes/KnightHero';
import { ArcherHero } from '../entities/heroes/ArcherHero';

interface DummyEnemy extends EnemySprite {
  totalDamageTaken: number;
  damageText: Phaser.GameObjects.Text;
}

export default class PracticeScene extends BaseGameScene {

  // Dummies (practice-specific enemies)
  private dummies: DummyEnemy[] = [];

  // Augment UI (practice-specific)
  private augmentPanel!: Phaser.GameObjects.Container;
  private activeAugments: Set<string> = new Set();
  private augmentButtons: Map<string, Phaser.GameObjects.Container> = new Map();

  // Stats display (practice-specific)
  private totalDamage: number = 0;
  private damageHistory: { time: number; damage: number }[] = [];
  private dpsText!: Phaser.GameObjects.Text;
  private totalDamageText!: Phaser.GameObjects.Text;
  private hitCountText!: Phaser.GameObjects.Text;
  private hitCount: number = 0;

  // Scroll
  private scrollY: number = 0;
  private maxScrollY: number = 0;
  private augmentListContainer!: Phaser.GameObjects.Container;
  private augmentListStartY: number = 0; // Store original Y for scroll

  constructor() {
    super('PracticeScene');
  }

  init(data?: { selectedHero?: 'knight' | 'archer' }): void {
    // Set hero type from HeroSelectScene
    if (data?.selectedHero) {
      gameState.setSelectedHeroType(data.selectedHero);
    }
  }

  create(): void {
    // Reset game state for practice (but keep hero type)
    const heroType = gameState.getSelectedHeroType();
    gameState.reset();
    gameState.setSelectedHeroType(heroType);
    this.resetPracticeState();

    // Initialize systems (from BaseGameScene)
    this.initializeSystems();

    // Create background (calls parent + decorations)
    this.createBackground();

    // Create lane visuals (from BaseGameScene)
    super.createLaneVisuals();

    // Create wall (from BaseGameScene)
    this.createWall();

    // Create hero (from BaseGameScene)
    this.createHero();

    // Create dummies (practice-specific)
    this.createDummies();

    // Create augment panel (practice-specific)
    this.createAugmentPanel();

    // Create stats display (practice-specific)
    this.createStatsDisplay();

    // Create controls (practice-specific)
    this.createControls();

    // Setup input (from BaseGameScene with additions)
    this.setupInput();

    // Listen for skill usage from UI - BaseGameScene의 executeHeroSkill 사용
    eventManager.on('hero:skill_used', ({ skillKey }) => {
      this.executeHeroSkill(skillKey as 'Q' | 'W' | 'E' | 'R');
    });

    // Launch UIScene for skill buttons and HUD
    this.scene.launch('UIScene');
  }

  private resetPracticeState(): void {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;
    this.activeAugments.clear();
    this.lastAttackTime = 0;
    this.scrollY = 0;
  }

  protected createBackground(): void {
    // Call parent implementation
    super.createBackground();

    // Practice-specific: Augment panel background (left side)
    const bg = this.add.graphics();
    bg.setDepth(-1);
    bg.fillStyle(0x1a1a2e, 0.95);
    bg.fillRect(0, 0, 280, GAME_CONFIG.HEIGHT);

    // Panel border
    bg.lineStyle(2, 0x444466, 1);
    bg.lineBetween(280, 0, 280, GAME_CONFIG.HEIGHT);

    // Add practice-specific decorations
    this.createDecorations();
  }

  private createDecorations(): void {
    // Practice-specific decorations (simplified)
    // Clouds in UI area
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

  protected createHero(): void {
    // Override hero position for practice mode (further right due to panel)
    const heroX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.15;
    const heroY = LANES[this.currentLane].y;

    // 선택된 영웅 타입 가져오기
    const heroType = gameState.getSelectedHeroType();

    // Hero 인스턴스 생성
    const heroConfig = {
      scene: this,
      x: heroX,
      y: heroY,
      texture: heroType === 'archer' ? 'archer_idle' : 'hero_idle',
      heroType,
    };

    if (heroType === 'archer') {
      this.heroEntity = new ArcherHero(heroConfig);
    } else {
      this.heroEntity = new KnightHero(heroConfig);
    }

    // Scene 서비스 연결
    this.heroEntity.setServices(this.createHeroServices());
    this.heroEntity.setLane(this.currentLane);

    // Register hero entity with GameStateManager for backward compatibility
    gameState.registerHero(this.heroEntity);

    // Idle 애니메이션 재생
    this.heroEntity.playIdle();

    // Set hero reference for systems
    this.secondaryWeaponSystem.setHeroRef(this.hero);
  }

  protected createWall(): void {
    // Override wall position for practice mode
    this.wallX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.08;

    const wall = this.add.graphics();
    wall.setDepth(5);

    // Simple wall indicator (not a full wall like GameScene)
    wall.lineStyle(3, 0x8b4513, 0.5);
    wall.lineBetween(this.wallX, LAYOUT.GAME_AREA_START_Y, this.wallX, GAME_CONFIG.HEIGHT);

    // Set wall position for systems
    this.secondaryWeaponSystem.setWallX(this.wallX);
    this.magicEffectSystem.setWallX(this.wallX);
  }

  private createDummies(): void {
    // Create invincible target dummies in each lane
    const dummyX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.7;

    LANE_ORDER.forEach((lane) => {
      const dummy = this.createDummy(dummyX, LANES[lane].y, lane);
      this.dummies.push(dummy);
    });
  }

  private createDummy(x: number, y: number, lane: Lane): DummyEnemy {
    let sprite: Phaser.GameObjects.Sprite;

    // Use actual enemy sprites with animation
    const idleKey = 'enemy_tank_idle';
    if (this.textures.exists(idleKey)) {
      sprite = this.add.sprite(x, y, idleKey);
      sprite.setScale(1.2);
      sprite.setFlipX(true);
      if (this.anims.exists('enemy_tank_idle')) {
        sprite.play('enemy_tank_idle');
      }
    } else if (this.textures.exists('enemy_tank')) {
      sprite = this.add.sprite(x, y, 'enemy_tank');
      sprite.setScale(0.8);
    } else {
      sprite = this.add.sprite(x, y, '__DEFAULT');
      const graphics = this.add.graphics();
      graphics.fillStyle(0x8b4513, 1);
      graphics.fillCircle(x, y, 35);
    }

    sprite.setDepth(5);

    // Health bar (always full for dummies)
    const healthBar = this.add.graphics();
    healthBar.setDepth(6);
    this.drawDummyHealthBar(healthBar, x, y - 50);

    // Damage text
    const damageText = this.add.text(x, y + 50, '피해: 0', {
      font: 'bold 14px Arial',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    });
    damageText.setOrigin(0.5, 0);
    damageText.setDepth(6);

    // Cast to DummyEnemy with extended properties
    const dummy = sprite as DummyEnemy;
    dummy.enemyType = 'tank';
    dummy.lane = lane;
    dummy.hp = Infinity; // Invincible
    dummy.maxHp = Infinity;
    dummy.speed = 0;
    dummy.baseSpeed = 0;
    dummy.atk = 0;
    dummy.attackRange = 0;
    dummy.isElite = false;
    dummy.isAttacking = false;
    dummy.lastAttackTime = 0;
    dummy.isFrozen = false;
    dummy.freezeEndTime = 0;
    dummy.isSlowed = false;
    dummy.slowEndTime = 0;
    dummy.totalDamageTaken = 0;
    dummy.healthBar = healthBar;
    dummy.damageText = damageText;
    dummy.hitByProjectiles = new Set();

    return dummy;
  }

  private createAugmentPanel(): void {
    this.augmentPanel = this.add.container(0, 0);
    this.augmentPanel.setDepth(100);

    let currentY = 15;

    // Title with hero type
    const heroType = gameState.getSelectedHeroType();
    const heroName = heroType === 'knight' ? '검사' : '궁수';
    const title = this.add.text(140, currentY, `연습 모드 (${heroName})`, {
      font: 'bold 18px Arial',
      color: '#ffffff',
    });
    title.setOrigin(0.5, 0);
    this.augmentPanel.add(title);
    currentY += 30;

    // Stat adjustment UI (no more hero selection - done at entry)
    currentY = this.createStatAdjustmentUI(currentY);
    currentY += 10;

    // Augment section title
    const augmentTitle = this.add.text(140, currentY, '증강 선택', {
      font: 'bold 16px Arial',
      color: '#ffffff',
    });
    augmentTitle.setOrigin(0.5, 0);
    this.augmentPanel.add(augmentTitle);
    currentY += 22;

    // Active count
    const activeCount = this.add.text(140, currentY, '적용 중: 0개', {
      font: '12px Arial',
      color: '#aaaaaa',
    });
    activeCount.setOrigin(0.5, 0);
    activeCount.setName('activeCount');
    this.augmentPanel.add(activeCount);
    currentY += 22;

    // Store the starting Y for scroll calculations
    this.augmentListStartY = currentY;
    this.augmentListContainer = this.add.container(0, this.augmentListStartY);
    this.augmentPanel.add(this.augmentListContainer);

    // Create mask for scroll area
    const maskShape = this.add.graphics();
    maskShape.fillStyle(0xffffff);
    maskShape.fillRect(0, this.augmentListStartY, 280, GAME_CONFIG.HEIGHT - this.augmentListStartY - 60);
    const mask = maskShape.createGeometryMask();
    this.augmentListContainer.setMask(mask);

    // Build augment list
    let y = 0;

    // Silver section
    y = this.createTierSection('SILVER', SILVER_AUGMENTS, y, 0xc0c0c0);
    // Gold section
    y = this.createTierSection('GOLD', GOLD_AUGMENTS, y, 0xffd700);
    // Platinum section
    y = this.createTierSection('PLATINUM', PLATINUM_AUGMENTS, y, 0xe5e4e2);

    this.maxScrollY = Math.max(0, y - (GAME_CONFIG.HEIGHT - this.augmentListStartY - 80));

    // Scroll indicators
    this.createScrollIndicators();
  }

  private createTierSection(tierName: string, augments: Augment[], startY: number, color: number): number {
    let y = startY;

    // Tier header
    const header = this.add.text(140, y, `${tierName} (${augments.length})`, {
      font: 'bold 16px Arial',
      color: `#${color.toString(16).padStart(6, '0')}`,
    });
    header.setOrigin(0.5, 0);
    this.augmentListContainer.add(header);
    y += 30;

    // Augment buttons
    augments.forEach((augment) => {
      const btn = this.createAugmentButton(augment, y);
      this.augmentListContainer.add(btn);
      this.augmentButtons.set(augment.id, btn);
      y += 36;
    });

    y += 15; // Gap between sections
    return y;
  }

  private createAugmentButton(augment: Augment, y: number): Phaser.GameObjects.Container {
    const container = this.add.container(140, y);

    // Background
    const bg = this.add.rectangle(0, 0, 250, 32, 0x2a2a4e, 1);
    bg.setStrokeStyle(1, 0x444466);
    container.add(bg);

    // Name
    const name = this.add.text(-115, 0, augment.name, {
      font: '13px Arial',
      color: '#ffffff',
    });
    name.setOrigin(0, 0.5);
    container.add(name);

    // Short description
    const desc = this.add.text(115, 0, this.getShortDesc(augment), {
      font: '11px Arial',
      color: '#888888',
    });
    desc.setOrigin(1, 0.5);
    container.add(desc);

    // Make interactive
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
    const desc = augment.description;
    if (desc.length > 18) {
      return desc.substring(0, 16) + '..';
    }
    return desc;
  }

  private toggleAugment(augment: Augment, bg: Phaser.GameObjects.Rectangle, name: Phaser.GameObjects.Text): void {
    if (this.activeAugments.has(augment.id)) {
      // Deactivate
      this.activeAugments.delete(augment.id);
      gameState.removeAugment(augment.id);
      bg.setFillStyle(0x2a2a4e);
      bg.setStrokeStyle(1, 0x444466);
      name.setColor('#ffffff');

      // Remove visual effects
      this.removeAugmentEffects(augment);
    } else {
      // Activate
      this.activeAugments.add(augment.id);
      gameState.addAugment(augment);
      bg.setFillStyle(0x4a6a4a);
      bg.setStrokeStyle(2, 0x6a8a6a);
      name.setColor('#90ff90');

      // Setup visual effects
      this.setupAugmentEffects(augment);
    }

    // Update active count
    const countText = this.augmentPanel.getByName('activeCount') as Phaser.GameObjects.Text;
    if (countText) {
      countText.setText(`적용 중: ${this.activeAugments.size}개`);
    }
  }

  private setupAugmentEffects(_augment: Augment): void {
    // Visual effects are handled by systems now
    // Just trigger system setup
    this.secondaryWeaponSystem.setupAll();
  }

  private removeAugmentEffects(_augment: Augment): void {
    // Visual effects cleanup handled by systems
    this.secondaryWeaponSystem.reset();
  }

  private createScrollIndicators(): void {
    // Up arrow
    const upArrow = this.add.text(265, this.augmentListStartY + 5, '▲', {
      font: '16px Arial',
      color: '#666666',
    });
    upArrow.setOrigin(0.5, 0);
    upArrow.setInteractive({ useHandCursor: true });
    upArrow.on('pointerup', () => this.scroll(-100));
    this.augmentPanel.add(upArrow);

    // Down arrow
    const downArrow = this.add.text(265, GAME_CONFIG.HEIGHT - 65, '▼', {
      font: '16px Arial',
      color: '#666666',
    });
    downArrow.setOrigin(0.5, 0);
    downArrow.setInteractive({ useHandCursor: true });
    downArrow.on('pointerup', () => this.scroll(100));
    this.augmentPanel.add(downArrow);
  }

  private scroll(delta: number): void {
    this.scrollY = Phaser.Math.Clamp(this.scrollY + delta, 0, this.maxScrollY);
    // Set Y position relative to original starting position
    this.augmentListContainer.setY(this.augmentListStartY - this.scrollY);
  }

  private createStatAdjustmentUI(startY: number): number {
    let y = startY;

    // Section title
    const sectionTitle = this.add.text(140, y, '능력치 조절', {
      font: 'bold 14px Arial',
      color: '#ffcc66',
    });
    sectionTitle.setOrigin(0.5, 0);
    this.augmentPanel.add(sectionTitle);
    y += 25;

    // Level control
    y = this.createStatControl(y, '레벨', 'level', 1, 50, 1);

    // ATK control
    y = this.createStatControl(y, 'ATK', 'atk', 10, 1000, 10);

    // ATK Speed control
    y = this.createStatControl(y, 'ATK Speed', 'atkSpeed', 0.5, 5.0, 0.1);

    // Crit % control
    y = this.createStatControl(y, 'Crit %', 'critChance', 0, 1, 0.05);

    // Def control
    y = this.createStatControl(y, 'Def', 'def', 0, 100, 5);

    // Range control
    y = this.createStatControl(y, 'Range', 'range', 100, 1000, 50);

    return y;
  }

  private createStatControl(startY: number, label: string, stat: string, min: number, max: number, step: number): number {
    const y = startY;
    const container = this.add.container(0, y);
    this.augmentPanel.add(container);

    // Label
    const statLabel = this.add.text(20, 0, label, {
      font: '11px Arial',
      color: '#cccccc',
    });
    statLabel.setOrigin(0, 0.5);
    container.add(statLabel);

    // Value display
    const currentValue = this.getStatValue(stat);
    const displayValue = this.formatStatValue(stat, currentValue);
    const valueText = this.add.text(140, 0, displayValue, {
      font: 'bold 11px Arial',
      color: '#ffffff',
    });
    valueText.setOrigin(0.5, 0.5);
    valueText.setName(`${stat}Value`);
    container.add(valueText);

    // Minus button
    const minusBtn = this.createSmallButton(200, 0, '-', () => {
      this.adjustStat(stat, -step, min, max);
    });
    container.add(minusBtn);

    // Plus button
    const plusBtn = this.createSmallButton(240, 0, '+', () => {
      this.adjustStat(stat, step, min, max);
    });
    container.add(plusBtn);

    return y + 22;
  }

  private createSmallButton(x: number, y: number, text: string, callback: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.rectangle(0, 0, 30, 18, 0x4a4a6a, 1);
    bg.setStrokeStyle(1, 0x6a6a8a);
    container.add(bg);

    const label = this.add.text(0, 0, text, {
      font: 'bold 12px Arial',
      color: '#ffffff',
    });
    label.setOrigin(0.5, 0.5);
    container.add(label);

    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => {
      bg.setFillStyle(0x5a5a7a);
    });

    bg.on('pointerout', () => {
      bg.setFillStyle(0x4a4a6a);
    });

    bg.on('pointerup', () => {
      callback();
    });

    return container;
  }

  private getStatValue(stat: string): number {
    if (stat === 'level') {
      return gameState.getLevel();
    }

    const hero = gameState.getHero();
    switch (stat) {
      case 'atk':
        return hero.atk;
      case 'atkSpeed':
        return hero.atkSpeed;
      case 'critChance':
        return hero.critChance;
      case 'def':
        return hero.def;
      case 'range':
        return hero.range;
      default:
        return 0;
    }
  }

  private formatStatValue(stat: string, value: number): string {
    if (stat === 'critChance') {
      return `${(value * 100).toFixed(0)}%`;
    } else if (stat === 'atkSpeed') {
      return value.toFixed(1);
    } else {
      return Math.floor(value).toString();
    }
  }

  private adjustStat(stat: string, delta: number, min: number, max: number): void {
    const currentValue = this.getStatValue(stat);
    let newValue = currentValue + delta;
    newValue = Phaser.Math.Clamp(newValue, min, max);

    // Round to avoid floating point issues
    if (stat === 'atkSpeed') {
      newValue = Math.round(newValue * 10) / 10;
    } else if (stat === 'critChance') {
      newValue = Math.round(newValue * 100) / 100;
    } else {
      newValue = Math.round(newValue);
    }

    // Update game state directly
    if (stat === 'level') {
      // Level adjustment: directly manipulate state (practice mode only)
      // For practice mode, we simply show the level but actual damage is based on ATK
      // Level in practice mode is informational only
      console.log(`[Practice] Level display: ${newValue} (ATK determines actual damage)`);
    } else {
      // Direct stat update
      gameState.updateHeroStat(stat as keyof HeroStats, newValue);
      console.log(`[Practice] Updated ${stat}: ${currentValue} -> ${newValue}`);
    }

    // Update display
    this.updateStatDisplay(stat, newValue);
  }

  private updateStatDisplay(stat: string, value: number): void {
    const valueText = this.augmentPanel.getByName(`${stat}Value`) as Phaser.GameObjects.Text;
    if (valueText) {
      const displayValue = this.formatStatValue(stat, value);
      valueText.setText(displayValue);
    }
  }

  private createStatsDisplay(): void {
    const statsX = GAME_CONFIG.WIDTH - 150;

    // DPS
    this.dpsText = this.add.text(statsX, 20, 'DPS: 0', {
      font: 'bold 18px Arial',
      color: '#ff6666',
    });
    this.dpsText.setOrigin(0.5, 0);
    this.dpsText.setDepth(100);

    // Total damage
    this.totalDamageText = this.add.text(statsX, 45, '총 피해: 0', {
      font: '14px Arial',
      color: '#ffffff',
    });
    this.totalDamageText.setOrigin(0.5, 0);
    this.totalDamageText.setDepth(100);

    // Hit count
    this.hitCountText = this.add.text(statsX, 68, '타격: 0회', {
      font: '14px Arial',
      color: '#aaaaaa',
    });
    this.hitCountText.setOrigin(0.5, 0);
    this.hitCountText.setDepth(100);
  }

  private createControls(): void {
    const centerX = 280 + (GAME_CONFIG.WIDTH - 280) / 2;

    // Back button
    const backBtn = this.createButton(340, 30, '← 돌아가기', () => {
      this.scene.start('MenuScene');
    }, 120, 40);
    backBtn.setDepth(100);

    // Reset button
    const resetBtn = this.createButton(centerX, 30, '리셋', () => {
      this.resetStats();
    }, 80, 40);
    resetBtn.setDepth(100);

    // Clear all augments button
    const clearBtn = this.createButton(centerX + 100, 30, '전체 해제', () => {
      this.clearAllAugments();
    }, 100, 40);
    clearBtn.setDepth(100);

    // Lane control buttons (on the right side)
    this.createLaneControls();
  }

  private createButton(x: number, y: number, text: string, callback: () => void, width: number = 100, height: number = 40): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.rectangle(0, 0, width, height, 0x4a4a6a, 1);
    bg.setStrokeStyle(2, 0x6a6a8a);
    container.add(bg);

    const label = this.add.text(0, 0, text, {
      font: 'bold 14px Arial',
      color: '#ffffff',
    });
    label.setOrigin(0.5, 0.5);
    container.add(label);

    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => {
      bg.setFillStyle(0x5a5a7a);
    });

    bg.on('pointerout', () => {
      bg.setFillStyle(0x4a4a6a);
    });

    bg.on('pointerup', () => {
      callback();
    });

    return container;
  }

  private createLaneControls(): void {
    const x = GAME_CONFIG.WIDTH - 50;

    // Up button
    const upBtn = this.createButton(x, LANES['top'].y, '▲', () => {
      this.moveHeroUp();
    }, 50, 50);
    upBtn.setDepth(100);

    // Down button
    const downBtn = this.createButton(x, LANES['bottom'].y, '▼', () => {
      this.moveHeroDown();
    }, 50, 50);
    downBtn.setDepth(100);
  }

  protected setupInput(): void {
    // Call parent implementation for basic movement
    super.setupInput();

    // Practice-specific: ESC to menu
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MenuScene'));

    // Practice-specific: Mouse wheel for augment panel
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gameObjects: unknown[], _deltaX: number, deltaY: number) => {
      if (_pointer.x < 280) {
        this.scroll(deltaY > 0 ? 50 : -50);
      }
    });
  }

  private resetStats(): void {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;

    // Reset systems
    this.combatSystem.reset();

    // Reset dummy damage AND positions
    const dummyX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.7;
    this.dummies.forEach((dummy) => {
      dummy.totalDamageTaken = 0;
      dummy.damageText.setText('피해: 0');
      dummy.hitByProjectiles?.clear();

      // Reset position
      const laneY = LANES[dummy.lane].y;
      dummy.setPosition(dummyX, laneY);
      dummy.healthBar?.setPosition(0, 0);
      this.drawDummyHealthBar(dummy.healthBar!, dummyX, laneY - 50);
      dummy.damageText.setPosition(dummyX, laneY + 50);
    });

    this.updateStatsDisplay();
  }

  private clearAllAugments(): void {
    // Deactivate all
    this.activeAugments.forEach((id) => {
      const augment = ALL_AUGMENTS.find((a) => a.id === id);
      if (augment) {
        this.removeAugmentEffects(augment);
      }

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
    gameState.clearAllAugments();

    const countText = this.augmentPanel.getByName('activeCount') as Phaser.GameObjects.Text;
    if (countText) {
      countText.setText('적용 중: 0개');
    }
  }

  update(time: number, delta: number): void {
    // Combat (use parent implementation)
    this.updateCombat(time);

    // Secondary weapons and magic effects (use parent implementation)
    this.updateSecondaryWeapons(time, delta);
    this.updateMagicEffects(time, delta);

    // Practice-specific: Update DPS stats
    this.updateDPS(time);
  }

  protected updateCombat(time: number): void {
    // Override combat to target dummies instead of enemies
    const attackInterval = this.combatSystem.getAttackInterval();

    if (time - this.lastAttackTime >= attackInterval) {
      const dummy = this.dummies.find((d) => d.lane === this.currentLane);
      if (dummy) {
        this.lastAttackTime = time;
        this.attackDummy(dummy, time);
      }
    }
  }

  private attackDummy(dummy: DummyEnemy, _time: number): void {
    const result = this.combatSystem.calculateDamage(1.0); // Always full HP
    const damage = result.damage;
    const isCrit = result.isCrit;

    // 공격 카운터 (마법 효과용)
    const attackResult = this.combatSystem.onAttack();

    // Hero 인스턴스를 통해 영웅 타입별 공격 실행 (추상화 활용)
    const context = {
      damage,
      isCrit,
      attackCount: attackResult.attackCount,
      triggerLightningBrand: attackResult.triggerLightningBrand,
    };

    this.heroEntity.attack(dummy, context);
  }

  // ============================================
  // Abstract method implementations
  // ============================================

  protected killEnemy(_enemy: EnemySprite): void {
    // Dummies never die - they're invincible practice targets
    // No-op implementation
  }

  protected spawnEnemy(_lane: Lane, _type: string, _isElite: boolean): void {
    // Practice mode doesn't spawn enemies dynamically
    // Dummies are created once in createDummies()
    // No-op implementation
  }

  // ============================================
  // Practice-specific hit handling
  // ============================================

  protected onProjectileHit(enemy: EnemySprite, damage: number, isCrit: boolean): void {
    const dummy = enemy as DummyEnemy;
    if (!dummy.active) return;

    // Track damage for stats (dummies don't die)
    dummy.totalDamageTaken += damage;
    this.totalDamage += damage;
    this.hitCount++;

    // Track for DPS
    this.damageHistory.push({ time: this.time.now, damage });
    if (this.damageHistory.length > 1000) {
      this.damageHistory = this.damageHistory.slice(-500);
    }

    // Update dummy display
    dummy.damageText.setText(`피해: ${this.formatNumber(dummy.totalDamageTaken)}`);

    // Show damage number
    this.effectSystem.showDamageNumber(dummy.x, dummy.y - 30, damage, isCrit);

    // Apply hit feedback (visual only)
    this.applyHitFeedback(dummy, isCrit);
  }

  // ============================================
  // Override applyDirectDamage for dummy-specific behavior
  // ============================================

  /**
   * 더미 전용 피해 적용 - 더미는 죽지 않고 통계만 기록
   */
  protected applyDirectDamage(target: EnemySprite, damage: number, isCrit: boolean): void {
    const dummy = target as DummyEnemy;

    // 더미는 죽지 않음 - 데미지만 기록
    dummy.totalDamageTaken += damage;
    this.totalDamage += damage;
    this.hitCount++;

    this.damageHistory.push({ time: this.time.now, damage });
    if (this.damageHistory.length > 1000) {
      this.damageHistory = this.damageHistory.slice(-500);
    }

    // UI 업데이트
    if (dummy.damageText) {
      dummy.damageText.setText(`피해: ${this.formatNumber(dummy.totalDamageTaken)}`);
    }

    this.effectSystem.showDamageNumber(dummy.x, dummy.y - 30, damage, isCrit);
    this.applyHitFeedback(dummy, isCrit);
  }

  // ============================================
  // Helper methods for finding enemies (override for dummies)
  // ============================================

  protected findNearestEnemyInLane(): DummyEnemy | null {
    return this.dummies.find((d) => d.lane === this.currentLane) || null;
  }

  protected findNearestEnemy(): DummyEnemy | null {
    if (this.dummies.length === 0) return null;
    return this.dummies[0];
  }

  protected findEnemiesInRadius(x: number, y: number, radius: number): DummyEnemy[] {
    return this.dummies.filter((dummy) => {
      const dist = Phaser.Math.Distance.Between(x, y, dummy.x, dummy.y);
      return dist <= radius;
    });
  }

  protected findEnemiesInLane(lane: Lane): DummyEnemy[] {
    return this.dummies.filter((d) => d.lane === lane);
  }

  protected getAllActiveEnemies(): DummyEnemy[] {
    return this.dummies;
  }

  protected findNearestUnchainedEnemy(
    source: EnemySprite,
    chained: Set<string>,
    maxDist: number
  ): DummyEnemy | null {
    let nearest: DummyEnemy | null = null;
    let nearestDist = maxDist;

    this.dummies.forEach((dummy) => {
      const key = `${dummy.x}_${dummy.y}`;
      if (chained.has(key)) return;

      const dist = Phaser.Math.Distance.Between(source.x, source.y, dummy.x, dummy.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = dummy;
      }
    });

    return nearest;
  }

  // ============================================
  // Practice-specific stats and UI methods
  // ============================================

  private updateDPS(time: number): void {
    // Keep only last 5 seconds of damage
    const cutoff = time - 5000;
    this.damageHistory = this.damageHistory.filter((h) => h.time >= cutoff);

    // Calculate DPS
    const totalRecent = this.damageHistory.reduce((sum, h) => sum + h.damage, 0);
    const dps = Math.floor(totalRecent / 5);

    this.dpsText.setText(`DPS: ${this.formatNumber(dps)}`);
    this.totalDamageText.setText(`총 피해: ${this.formatNumber(this.totalDamage)}`);
    this.hitCountText.setText(`타격: ${this.hitCount}회`);
  }

  private updateStatsDisplay(): void {
    this.dpsText.setText('DPS: 0');
    this.totalDamageText.setText('총 피해: 0');
    this.hitCountText.setText('타격: 0회');
  }

  private formatNumber(num: number): string {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return Math.floor(num).toString();
  }

  private drawDummyHealthBar(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const width = 60;
    const height = 8;

    graphics.clear();
    // Background
    graphics.fillStyle(0x333333, 1);
    graphics.fillRect(x - width / 2, y, width, height);
    // Full health (always)
    graphics.fillStyle(0x888888, 1);
    graphics.fillRect(x - width / 2, y, width, height);
    // Border
    graphics.lineStyle(1, 0x000000, 1);
    graphics.strokeRect(x - width / 2, y, width, height);

    // "Invincible" label
    const label = this.add.text(x, y - 12, '무적', {
      font: '10px Arial',
      color: '#ffff00',
    });
    label.setOrigin(0.5, 0.5);
    label.setDepth(7);
  }

  // Cleanup event listeners on shutdown
  shutdown(): void {
    eventManager.removeAllListeners('hero:skill_used');
  }
}
