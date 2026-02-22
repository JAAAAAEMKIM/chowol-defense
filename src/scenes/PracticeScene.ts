// Practice Scene - Sandbox for testing augments

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, LANES, LANE_ORDER, LANE_DIVIDER_Y, LAYOUT } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { ALL_AUGMENTS, SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS } from '../data/AugmentData';
import type { Lane, Augment, AugmentEffect } from '../types/GameTypes';

interface DummyEnemy extends Phaser.GameObjects.Sprite {
  lane: Lane;
  totalDamageTaken: number;
  healthBar: Phaser.GameObjects.Graphics;
  damageText: Phaser.GameObjects.Text;
  // For burn effect visualization
  burnEffect?: { endTime: number; dps: number; spreadable: boolean };
  hitByProjectiles?: Set<string>;
}

export default class PracticeScene extends Phaser.Scene {
  // Core game objects
  private hero!: Phaser.GameObjects.Sprite;
  private currentLane: Lane = 'mid';

  // Dummies
  private dummies: DummyEnemy[] = [];

  // Augment UI
  private augmentPanel!: Phaser.GameObjects.Container;
  private activeAugments: Set<string> = new Set();
  private augmentButtons: Map<string, Phaser.GameObjects.Container> = new Map();

  // Stats
  private totalDamage: number = 0;
  private damageHistory: { time: number; damage: number }[] = [];
  private dpsText!: Phaser.GameObjects.Text;
  private totalDamageText!: Phaser.GameObjects.Text;
  private hitCountText!: Phaser.GameObjects.Text;
  private hitCount: number = 0;

  // Combat
  private lastAttackTime: number = 0;

  // Augment effects state
  private gateMeleeBlades: { sprite: Phaser.GameObjects.Sprite; damage: number; range: number; lastAttackTime: number; interval: number }[] = [];
  private attackDrones: { sprite: Phaser.GameObjects.Sprite; lastAttackTime: number; damage: number; interval: number }[] = [];
  private attackCounter: number = 0;
  private momentumStacks: number = 0;
  private projectileIdCounter: number = 0;
  private lastMeteorTime: number = 0; // 유성우 타이머
  private mirrorHero?: Phaser.GameObjects.Sprite; // 분신

  // Wall position for gate melee
  private wallX: number = 0;

  // Scroll
  private scrollY: number = 0;
  private maxScrollY: number = 0;
  private augmentListContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'PracticeScene' });
  }

  create(): void {
    // Reset game state for practice
    gameState.reset();
    this.resetPracticeState();

    // Create background
    this.createBackground();

    // Create lane visuals
    this.createLaneVisuals();

    // Create hero
    this.createHero();

    // Create dummies
    this.createDummies();

    // Create augment panel
    this.createAugmentPanel();

    // Create stats display
    this.createStatsDisplay();

    // Create controls
    this.createControls();

    // Setup input
    this.setupInput();
  }

  private resetPracticeState(): void {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;
    this.activeAugments.clear();
    this.lastAttackTime = 0;
    this.gateMeleeBlades = [];
    this.attackDrones = [];
    this.attackCounter = 0;
    this.momentumStacks = 0;
    this.projectileIdCounter = 0;
    this.lastMeteorTime = 0;
    if (this.mirrorHero) {
      this.mirrorHero.destroy();
      this.mirrorHero = undefined;
    }
    this.scrollY = 0;
    this.wallX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.08;
  }

  private createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI Area (top 30%)
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    // Game Area (bottom 70%)
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Grass pattern
    bg.lineStyle(1, 0x2d5a2d, 0.3);
    for (let i = 300; i < GAME_CONFIG.WIDTH; i += 40) {
      for (let j = gameStartY + 20; j < GAME_CONFIG.HEIGHT - 20; j += 30) {
        const offset = (j % 60 === 0) ? 20 : 0;
        bg.lineBetween(i + offset, j, i + offset + 15, j - 8);
      }
    }

    // Augment panel background (left side)
    bg.fillStyle(0x1a1a2e, 0.95);
    bg.fillRect(0, 0, 280, GAME_CONFIG.HEIGHT);

    // Panel border
    bg.lineStyle(2, 0x444466, 1);
    bg.lineBetween(280, 0, 280, GAME_CONFIG.HEIGHT);

    // Add decorations
    this.createDecorations();
  }

  private createDecorations(): void {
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

    // Houses in UI area
    const houseData = [
      { x: 500, y: LAYOUT.UI_AREA_PX - 5, key: 'house1', scale: 0.35 },
      { x: 800, y: LAYOUT.UI_AREA_PX - 8, key: 'house2', scale: 0.32 },
      { x: 1100, y: LAYOUT.UI_AREA_PX - 6, key: 'house3', scale: 0.34 },
    ];

    houseData.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const house = this.add.sprite(data.x, data.y, data.key);
        house.setScale(data.scale);
        house.setDepth(2);
        house.setOrigin(0.5, 1);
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

  private createLaneVisuals(): void {
    const graphics = this.add.graphics();
    graphics.setDepth(0);

    // Lane dividers
    graphics.lineStyle(2, 0x444466, 0.6);
    LANE_DIVIDER_Y.forEach((y) => {
      graphics.lineBetween(280, y, GAME_CONFIG.WIDTH, y);
    });
  }

  private createHero(): void {
    const heroX = 280 + (GAME_CONFIG.WIDTH - 280) * 0.15;
    const heroY = LANES[this.currentLane].y;

    // Use animated sprite if available
    const textureKey = this.textures.exists('hero_idle') ? 'hero_idle' : 'hero';
    this.hero = this.add.sprite(heroX, heroY, textureKey);
    this.hero.setDepth(10);

    if (this.textures.exists('hero_idle')) {
      this.hero.setScale(0.75);
      // Play idle animation
      if (this.anims.exists('hero_idle')) {
        this.hero.play('hero_idle');
      }
    } else if (this.textures.exists('hero')) {
      this.hero.setScale(0.5);
    } else {
      // Fallback to graphics circle
      const graphics = this.add.graphics();
      graphics.fillStyle(COLORS.HERO, 1);
      graphics.fillCircle(heroX, heroY, 30);
    }
  }

  private createDummies(): void {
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
      sprite.setFlipX(true); // Face left (toward hero)
      // Play idle animation if exists
      if (this.anims.exists('enemy_tank_idle')) {
        sprite.play('enemy_tank_idle');
      }
    } else if (this.textures.exists('enemy_tank')) {
      sprite = this.add.sprite(x, y, 'enemy_tank');
      sprite.setScale(0.8);
    } else {
      // Fallback to graphics
      sprite = this.add.sprite(x, y, '__DEFAULT');
      const graphics = this.add.graphics();
      graphics.fillStyle(0x8b4513, 1);
      graphics.fillCircle(x, y, 35);
    }

    sprite.setDepth(5);

    // Health bar (for visual - always full)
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

    const dummy = sprite as DummyEnemy;
    dummy.lane = lane;
    dummy.totalDamageTaken = 0;
    dummy.healthBar = healthBar;
    dummy.damageText = damageText;
    dummy.hitByProjectiles = new Set();

    return dummy;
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

  private createAugmentPanel(): void {
    this.augmentPanel = this.add.container(0, 0);
    this.augmentPanel.setDepth(100);

    // Title
    const title = this.add.text(140, 15, '증강 선택', {
      font: 'bold 20px Arial',
      color: '#ffffff',
    });
    title.setOrigin(0.5, 0);
    this.augmentPanel.add(title);

    // Active count
    const activeCount = this.add.text(140, 42, '적용 중: 0개', {
      font: '14px Arial',
      color: '#aaaaaa',
    });
    activeCount.setOrigin(0.5, 0);
    activeCount.setName('activeCount');
    this.augmentPanel.add(activeCount);

    // Create scrollable container for augment list
    this.augmentListContainer = this.add.container(0, 70);
    this.augmentPanel.add(this.augmentListContainer);

    // Create mask for scroll area
    const maskShape = this.add.graphics();
    maskShape.fillStyle(0xffffff);
    maskShape.fillRect(0, 70, 280, GAME_CONFIG.HEIGHT - 130);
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

    this.maxScrollY = Math.max(0, y - (GAME_CONFIG.HEIGHT - 150));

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

  private setupAugmentEffects(augment: Augment): void {
    const effect = augment.effect;

    switch (effect.type) {
      case 'secondary_melee':
        this.setupGateMelee(effect);
        break;
      case 'secondary_drone':
        this.setupAttackDrones(effect);
        break;
    }
  }

  private removeAugmentEffects(augment: Augment): void {
    const effect = augment.effect;

    switch (effect.type) {
      case 'secondary_melee':
        this.gateMeleeBlades.forEach((melee) => melee.sprite.destroy());
        this.gateMeleeBlades = [];
        break;
      case 'secondary_drone':
        this.attackDrones.forEach((drone) => drone.sprite.destroy());
        this.attackDrones = [];
        break;
    }
  }

  private createScrollIndicators(): void {
    // Up arrow
    const upArrow = this.add.text(265, 75, '▲', {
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
    this.augmentListContainer.setY(70 - this.scrollY);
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
      this.moveLane(-1);
    }, 50, 50);
    upBtn.setDepth(100);

    // Down button
    const downBtn = this.createButton(x, LANES['bottom'].y, '▼', () => {
      this.moveLane(1);
    }, 50, 50);
    downBtn.setDepth(100);
  }

  private moveLane(direction: number): void {
    const currentIndex = LANE_ORDER.indexOf(this.currentLane);
    const newIndex = Phaser.Math.Clamp(currentIndex + direction, 0, 2);

    if (newIndex !== currentIndex) {
      this.currentLane = LANE_ORDER[newIndex];
      this.tweens.add({
        targets: this.hero,
        y: LANES[this.currentLane].y,
        duration: 150,
        ease: 'Power2',
      });
    }
  }

  private setupInput(): void {
    // Keyboard
    this.input.keyboard?.on('keydown-W', () => this.moveLane(-1));
    this.input.keyboard?.on('keydown-UP', () => this.moveLane(-1));
    this.input.keyboard?.on('keydown-S', () => this.moveLane(1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveLane(1));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MenuScene'));

    // Mouse wheel for augment panel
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
    this.momentumStacks = 0;
    this.attackCounter = 0;

    // Reset dummy damage
    this.dummies.forEach((dummy) => {
      dummy.totalDamageTaken = 0;
      dummy.damageText.setText('피해: 0');
      dummy.hitByProjectiles?.clear();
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
    // Auto attack
    this.updateCombat(time);

    // Update augment effects
    this.updateGateMelee(time);
    this.updateAttackDrones(time);
    this.updateBurnEffects(delta);
    this.updateMirrorHero(time);
    this.updateMeteorShower(time);

    // Update DPS
    this.updateDPS(time);
  }

  private updateCombat(time: number): void {
    const hero = gameState.getHero();
    const attackInterval = 1000 / hero.atkSpeed;

    if (time - this.lastAttackTime >= attackInterval) {
      this.lastAttackTime = time;
      this.attackDummy(time);
    }
  }

  private attackDummy(time: number): void {
    // Find dummy in current lane
    const dummy = this.dummies.find((d) => d.lane === this.currentLane);
    if (!dummy) return;

    const hero = gameState.getHero();
    let baseDamage = hero.atk;

    // Apply momentum stacks
    if (this.momentumStacks > 0) {
      baseDamage *= 1 + this.momentumStacks * 0.03;
    }

    // Check for crit
    const isCrit = Math.random() < hero.critChance;
    if (isCrit) {
      baseDamage *= hero.critDamage;
    }

    // Check for projectile augments
    const augments = gameState.getAugments();
    let hasProjectileAugment = false;

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'projectile_multi') {
        hasProjectileAugment = true;
        this.fireMultiShot(dummy, baseDamage, effect, isCrit, time);
      } else if (effect.type === 'projectile_pierce') {
        hasProjectileAugment = true;
        this.firePiercingProjectile(dummy, baseDamage, effect, isCrit);
      } else if (effect.type === 'projectile_explosive') {
        hasProjectileAugment = true;
        this.fireExplosiveProjectile(dummy, baseDamage, effect, isCrit);
      } else if (effect.type === 'projectile_split') {
        hasProjectileAugment = true;
        this.fireSplitProjectile(dummy, baseDamage, effect, isCrit);
      }
    }

    if (!hasProjectileAugment) {
      this.fireBasicProjectile(dummy, baseDamage, isCrit, time);
    }
  }

  private fireBasicProjectile(target: DummyEnemy, damage: number, isCrit: boolean, time: number): void {
    // Use arrow sprite
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow');
    projectile.setScale(0.8);
    projectile.setDepth(8);
    // Rotate arrow to face target
    const angle = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, target.x, target.y);
    projectile.setRotation(angle);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 300,
      ease: 'Linear',
      onComplete: () => {
        // Show impact effect
        this.playImpactEffect(target.x, target.y);
        projectile.destroy();
        this.dealDamage(target, damage, isCrit, time);
      },
    });
  }

  private fireMultiShot(target: DummyEnemy, baseDamage: number, effect: AugmentEffect & { type: 'projectile_multi' }, isCrit: boolean, time: number): void {
    const count = effect.count;
    const damageRatio = effect.damageRatio;
    const spread = effect.spread || 0;

    for (let i = 0; i < count; i++) {
      const spreadAngle = spread > 0 ? (i - (count - 1) / 2) * (spread / count) : 0;
      const offsetY = Math.tan((spreadAngle * Math.PI) / 180) * (target.x - this.hero.x);

      // Use arrow sprite
      const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow');
      projectile.setScale(0.7);
      projectile.setDepth(8);

      const targetY = target.y + offsetY;
      // Rotate arrow to face target
      const angle = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, target.x, targetY);
      projectile.setRotation(angle);

      this.tweens.add({
        targets: projectile,
        x: target.x,
        y: targetY,
        duration: 300,
        ease: 'Linear',
        onComplete: () => {
          // Show impact effect
          this.playImpactEffect(target.x, targetY);
          projectile.destroy();
          // Check if close enough to any dummy
          const hitDummy = this.dummies.find((d) => Math.abs(d.y - targetY) < 60);
          if (hitDummy) {
            this.dealDamage(hitDummy, baseDamage * damageRatio, isCrit, time);
          }
        },
      });
    }
  }

  private firePiercingProjectile(_target: DummyEnemy, baseDamage: number, effect: AugmentEffect & { type: 'projectile_pierce' }, isCrit: boolean): void {
    const projectileId = `pierce_${++this.projectileIdCounter}`;
    let currentDamage = baseDamage;

    // Piercing projectile - use arrow with cyan tint
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow');
    projectile.setScale(1.2, 0.8);
    projectile.setTint(0x00ffff);
    projectile.setRotation(0); // Face right
    projectile.setDepth(8);

    this.tweens.add({
      targets: projectile,
      x: GAME_CONFIG.WIDTH + 50,
      duration: 800,
      ease: 'Linear',
      onUpdate: () => {
        // Check collision with dummies in same lane
        this.dummies.forEach((dummy) => {
          if (dummy.lane === this.currentLane &&
              !dummy.hitByProjectiles?.has(projectileId) &&
              Math.abs(projectile.x - dummy.x) < 30) {
            dummy.hitByProjectiles?.add(projectileId);
            this.dealDamage(dummy, currentDamage, isCrit, this.time.now);
            this.playPierceImpactEffect(dummy.x, dummy.y); // 관통 피격 이펙트
            currentDamage *= 1 - effect.damageDecay;
          }
        });
      },
      onComplete: () => {
        projectile.destroy();
      },
    });
  }

  private fireExplosiveProjectile(target: DummyEnemy, baseDamage: number, effect: AugmentEffect & { type: 'projectile_explosive' }, isCrit: boolean): void {
    // Use arrow with orange tint for explosive
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow_red');
    projectile.setScale(1.0);
    projectile.setTint(0xff6600);
    const angle = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, target.x, target.y);
    projectile.setRotation(angle);
    projectile.setDepth(8);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 350,
      ease: 'Linear',
      onComplete: () => {
        projectile.destroy();

        // Direct hit
        this.dealDamage(target, baseDamage, isCrit, this.time.now);

        // Explosion effect using sprite animation
        this.playExplosionEffect(target.x, target.y);

        // Splash damage to other dummies
        this.dummies.forEach((dummy) => {
          if (dummy !== target) {
            const dist = Phaser.Math.Distance.Between(target.x, target.y, dummy.x, dummy.y);
            if (dist <= effect.radius) {
              this.dealDamage(dummy, baseDamage * effect.splashRatio, false, this.time.now, true); // splash
            }
          }
        });
      },
    });
  }

  private fireSplitProjectile(target: DummyEnemy, baseDamage: number, effect: AugmentEffect & { type: 'projectile_split' }, isCrit: boolean): void {
    // Use purple arrow for split
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow_purple');
    projectile.setScale(1.0);
    const mainAngle = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, target.x, target.y);
    projectile.setRotation(mainAngle);
    projectile.setDepth(8);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 300,
      ease: 'Linear',
      onComplete: () => {
        projectile.destroy();
        this.dealDamage(target, baseDamage, isCrit, this.time.now);

        // Play sparkle effect at split point
        this.playSparkleEffect(target.x, target.y);

        // Split into multiple projectiles using spark sprites
        const splitCount = effect.splitCount;
        for (let i = 0; i < splitCount; i++) {
          const angle = (360 / splitCount) * i;
          const radians = (angle * Math.PI) / 180;

          // Use arrow sprite for split projectiles with proper rotation
          const splitProj = this.add.sprite(target.x, target.y, 'arrow');
          splitProj.setScale(0.6);
          splitProj.setTint(0xcc66ff);
          splitProj.setDepth(8);
          splitProj.setRotation(radians); // 화살표 방향 설정
          const hitDummies = new Set<DummyEnemy>(); // Prevent multiple hits

          const endX = target.x + Math.cos(radians) * 150;
          const endY = target.y + Math.sin(radians) * 150;

          this.tweens.add({
            targets: splitProj,
            x: endX,
            y: endY,
            duration: 200,
            ease: 'Linear',
            onUpdate: () => {
              // Check collision with other dummies (hit once only)
              this.dummies.forEach((dummy) => {
                if (dummy !== target && !hitDummies.has(dummy) &&
                    Math.abs(splitProj.x - dummy.x) < 25 && Math.abs(splitProj.y - dummy.y) < 25) {
                  hitDummies.add(dummy);
                  this.dealDamage(dummy, baseDamage * effect.splitRatio, false, this.time.now, true);
                }
              });
            },
            onComplete: () => splitProj.destroy(),
          });
        }
      },
    });
  }

  private dealDamage(dummy: DummyEnemy, damage: number, isCrit: boolean, time: number, isChainDamage: boolean = false): void {
    const finalDamage = Math.floor(damage);

    // Apply damage
    dummy.totalDamageTaken += finalDamage;
    this.totalDamage += finalDamage;
    this.hitCount++;

    // Track for DPS (limit to last 1000 entries to prevent memory buildup)
    this.damageHistory.push({ time, damage: finalDamage });
    if (this.damageHistory.length > 1000) {
      this.damageHistory = this.damageHistory.slice(-500);
    }

    // Update dummy display
    dummy.damageText.setText(`피해: ${this.formatNumber(dummy.totalDamageTaken)}`);

    // Show damage number
    this.showDamageNumber(dummy.x, dummy.y - 30, finalDamage, isCrit);

    // Apply magic effects (skip for chain/secondary damage to prevent infinite recursion)
    if (!isChainDamage) {
      this.applyMagicEffects(dummy, finalDamage, time);
    }
  }

  private applyMagicEffects(dummy: DummyEnemy, _damage: number, _time: number): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'magic_chain') {
        const chance = effect.chance ?? 1.0;
        if (Math.random() < chance) {
          this.applyChainLightning(dummy, effect);
        }
      } else if (effect.type === 'magic_burn') {
        this.applyBurnEffect(dummy, effect);
      } else if (effect.type === 'magic_periodic') {
        this.attackCounter++;
        if (effect.interval && this.attackCounter % effect.interval === 0) {
          const hero = gameState.getHero();
          const periodicDamage = hero.atk * effect.damage;
          this.dealDamage(dummy, periodicDamage, false, this.time.now, true); // isChainDamage = true
          this.showLightningEffect(dummy.x, dummy.y);
        }
      }
    }
  }

  private applyChainLightning(source: DummyEnemy, effect: AugmentEffect & { type: 'magic_chain' }): void {
    const hero = gameState.getHero();
    const chainDamage = hero.atk * effect.chainRatio;
    let chainsRemaining = effect.chainCount;

    // Find other dummies to chain to
    const targets = this.dummies.filter((d) => d !== source);

    targets.slice(0, chainsRemaining).forEach((target, index) => {
      this.time.delayedCall(index * 100, () => {
        // Draw lightning using sprites
        const midX = (source.x + target.x) / 2;
        const midY = (source.y + target.y) / 2;
        const angle = Math.atan2(target.y - source.y, target.x - source.x);
        const distance = Phaser.Math.Distance.Between(source.x, source.y, target.x, target.y);

        // Use lightning_burst or spark sprites along the path
        const numParticles = Math.ceil(distance / 40);
        const particles: Phaser.GameObjects.Sprite[] = [];

        for (let i = 0; i < numParticles; i++) {
          const t = i / (numParticles - 1 || 1);
          const px = source.x + (target.x - source.x) * t;
          const py = source.y + (target.y - source.y) * t + (Math.random() - 0.5) * 10;

          let particle: Phaser.GameObjects.Sprite;
          if (this.textures.exists('lightning_burst')) {
            particle = this.add.sprite(px, py, 'lightning_burst');
            particle.setScale(0.3);
          } else if (this.textures.exists('spark')) {
            particle = this.add.sprite(px, py, 'spark');
            particle.setScale(0.4);
          } else {
            particle = this.add.sprite(px, py, 'sparkle_0');
            particle.setScale(0.4);
          }
          particle.setTint(0x00ffff);
          particle.setDepth(9);
          particle.setRotation(angle);
          particles.push(particle);
        }

        // Lightning burst at midpoint
        if (this.textures.exists('lightning_burst')) {
          const burst = this.add.sprite(midX, midY, 'lightning_burst');
          burst.setScale(0.5);
          burst.setTint(0x88ffff);
          burst.setDepth(10);
          particles.push(burst);
        }

        this.time.delayedCall(150, () => {
          particles.forEach((p) => p.destroy());
        });

        this.dealDamage(target, chainDamage, false, this.time.now, true); // isChainDamage = true
      });
    });
  }

  private applyBurnEffect(dummy: DummyEnemy, effect: AugmentEffect & { type: 'magic_burn' }): void {
    dummy.burnEffect = {
      endTime: this.time.now + effect.duration,
      dps: effect.dps,
      spreadable: effect.spreadable || false,
    };

    // Visual indicator
    dummy.setTint(0xff6600);
  }

  private updateBurnEffects(_delta: number): void {
    const now = this.time.now;

    this.dummies.forEach((dummy) => {
      if (dummy.burnEffect) {
        if (now >= dummy.burnEffect.endTime) {
          dummy.clearTint();
          delete dummy.burnEffect;
        } else {
          // Apply DPS
          const burnDamage = dummy.burnEffect.dps * (_delta / 1000);
          dummy.totalDamageTaken += burnDamage;
          this.totalDamage += burnDamage;
        }
      }
    });
  }

  private showLightningEffect(x: number, y: number): void {
    // Use lightning sprite animation
    if (this.textures.exists('lightning_0')) {
      const lightning = this.add.sprite(x, y, 'lightning_0');
      lightning.setScale(1.5);
      lightning.setDepth(10);
      if (this.anims.exists('lightning_anim')) {
        lightning.play('lightning_anim');
        lightning.on('animationcomplete', () => lightning.destroy());
      } else {
        this.tweens.add({
          targets: lightning,
          alpha: 0,
          scale: 2,
          duration: 200,
          onComplete: () => lightning.destroy(),
        });
      }
    } else {
      // Fallback to lightning_burst
      const lightning = this.add.sprite(x, y, 'lightning_burst_0');
      lightning.setScale(1.5);
      lightning.setDepth(10);
      if (this.anims.exists('lightning_burst_anim')) {
        lightning.play('lightning_burst_anim');
        lightning.on('animationcomplete', () => lightning.destroy());
      } else {
        this.tweens.add({
          targets: lightning,
          alpha: 0,
          duration: 200,
          onComplete: () => lightning.destroy(),
        });
      }
    }
  }

  private showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    const color = isCrit ? '#ffff00' : '#ffffff';
    const text = this.add.text(x, y, `${damage}${isCrit ? '!' : ''}`, {
      font: isCrit ? 'bold 20px Arial' : '16px Arial',
      color: color,
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(20);

    this.tweens.add({
      targets: text,
      y: y - 30,
      alpha: 0,
      duration: 800,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  private setupGateMelee(effect: AugmentEffect & { type: 'secondary_melee' }): void {
    const count = effect.count;
    const damage = gameState.getHero().atk * effect.damage;
    const range = effect.range;
    const interval = effect.interval || 1000;

    for (let i = 0; i < count; i++) {
      // 성문 앞에 수비유닛 배치 (각 레인에)
      const laneIndex = i % 3;
      const lane = LANE_ORDER[laneIndex];
      const y = LANES[lane].y;

      // Use Lancer unit as gate defender
      const blade = this.add.sprite(this.wallX + 80, y, 'gate_defender');
      blade.setScale(0.5);
      blade.setFlipX(true); // Face left toward enemies
      blade.setDepth(9);
      if (this.anims.exists('gate_defender_idle')) {
        blade.play('gate_defender_idle');
      }

      this.gateMeleeBlades.push({
        sprite: blade,
        damage,
        range,
        lastAttackTime: 0,
        interval,
      });
    }
  }

  private updateGateMelee(time: number): void {
    if (this.gateMeleeBlades.length === 0) return;

    this.gateMeleeBlades.forEach((melee) => {
      // 공격 간격 체크
      if (time - melee.lastAttackTime < melee.interval) return;

      // 범위 내 더미 찾기
      this.dummies.forEach((dummy) => {
        // 성문으로부터의 거리 체크
        const distFromGate = dummy.x - this.wallX;
        if (distFromGate > 0 && distFromGate <= melee.range) {
          // 같은 레인인지 체크
          if (Math.abs(dummy.y - melee.sprite.y) < 80) {
            melee.lastAttackTime = time;

            // 공격 이펙트 using spark sprites
            const angle = Math.atan2(dummy.y - melee.sprite.y, dummy.x - melee.sprite.x);

            // Slash effect using multiple sparks
            const slashParticles: Phaser.GameObjects.Sprite[] = [];
            for (let j = 0; j < 4; j++) {
              const t = j / 3;
              const px = melee.sprite.x + (dummy.x - melee.sprite.x) * t;
              const py = melee.sprite.y + (dummy.y - melee.sprite.y) * t;

              const sparkKey = this.textures.exists('spark') ? 'spark' : 'sparkle_0';
              const spark = this.add.sprite(px, py, sparkKey);
              spark.setScale(0.4);
              spark.setTint(0xff8800);
              spark.setRotation(angle);
              spark.setDepth(15);
              slashParticles.push(spark);
            }

            // Impact burst at target
            if (this.textures.exists('lightning_burst')) {
              const impact = this.add.sprite(dummy.x, dummy.y, 'lightning_burst');
              impact.setScale(0.4);
              impact.setTint(0xff8800);
              impact.setDepth(15);
              slashParticles.push(impact);
            }

            this.tweens.add({
              targets: slashParticles,
              alpha: 0,
              scaleX: 0.6,
              scaleY: 0.6,
              duration: 150,
              onComplete: () => slashParticles.forEach((p) => p.destroy()),
            });

            // 피해 적용
            this.dealDamage(dummy, melee.damage, false, this.time.now, true);
          }
        }
      });
    });
  }

  private setupAttackDrones(effect: AugmentEffect & { type: 'secondary_drone' }): void {
    const count = effect.count;
    const damage = gameState.getHero().atk * effect.damage;
    const interval = effect.interval;

    for (let i = 0; i < count; i++) {
      const offsetX = (i - (count - 1) / 2) * 50;
      // Use spark sprite for drones
      const droneSprite = this.add.sprite(this.hero.x + offsetX, this.hero.y - 40, 'spark_0');
      droneSprite.setScale(0.6);
      droneSprite.setTint(0x6666ff);
      droneSprite.setDepth(9);

      this.attackDrones.push({
        sprite: droneSprite,
        lastAttackTime: 0,
        damage,
        interval,
      });
    }
  }

  private updateAttackDrones(time: number): void {
    for (let index = 0; index < this.attackDrones.length; index++) {
      const drone = this.attackDrones[index];

      // Follow hero
      const offsetX = (index - (this.attackDrones.length - 1) / 2) * 50;
      drone.sprite.x = this.hero.x + offsetX;
      drone.sprite.y = this.hero.y - 40;

      // Attack
      if (time - drone.lastAttackTime >= drone.interval) {
        drone.lastAttackTime = time;

        // Find closest dummy
        let closestDummy: DummyEnemy | null = null;
        let closestDist = Infinity;

        for (const dummy of this.dummies) {
          const dist = Phaser.Math.Distance.Between(drone.sprite.x, drone.sprite.y, dummy.x, dummy.y);
          if (dist < closestDist) {
            closestDist = dist;
            closestDummy = dummy;
          }
        }

        if (closestDummy) {
          // Capture target for callback
          const target = closestDummy;

          // Fire projectile using spark sprite
          const proj = this.add.sprite(drone.sprite.x, drone.sprite.y, 'spark_0');
          proj.setScale(0.4);
          proj.setTint(0x6666ff);
          proj.setDepth(8);

          this.tweens.add({
            targets: proj,
            x: target.x,
            y: target.y,
            duration: 200,
            ease: 'Linear',
            onComplete: () => {
              proj.destroy();
              this.playImpactEffect(target.x, target.y, 0.5);
              this.dealDamage(target, drone.damage, false, this.time.now, true); // isChainDamage = true (drone)
            },
          });
        }
      }
    }
  }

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

  // ============================================
  // Effect Helper Methods (실제 스프라이트 사용)
  // ============================================

  private playImpactEffect(x: number, y: number, scale: number = 1.0): void {
    if (this.textures.exists('impact_0')) {
      const impact = this.add.sprite(x, y, 'impact_0');
      impact.setScale(scale * 2.0); // 2x scale
      impact.setDepth(15);
      if (this.anims.exists('impact_anim')) {
        impact.play('impact_anim');
        impact.on('animationcomplete', () => impact.destroy());
      } else {
        // Fallback animation using frames
        let frame = 0;
        const maxFrames = 7;
        const timer = this.time.addEvent({
          delay: 50,
          callback: () => {
            frame++;
            if (frame < maxFrames && this.textures.exists(`impact_${frame}`)) {
              impact.setTexture(`impact_${frame}`);
            } else {
              timer.destroy();
              impact.destroy();
            }
          },
          repeat: maxFrames - 1,
        });
      }
    }
  }

  private playPierceImpactEffect(x: number, y: number): void {
    // Main impact with cyan tint (2x scale)
    if (this.textures.exists('impact_0')) {
      const impact = this.add.sprite(x, y, 'impact_0');
      impact.setScale(2.0);
      impact.setDepth(15);
      impact.setTint(0x00ffff);
      if (this.anims.exists('impact_anim')) {
        impact.play('impact_anim');
        impact.on('animationcomplete', () => impact.destroy());
      } else {
        this.tweens.add({
          targets: impact,
          alpha: 0,
          duration: 200,
          onComplete: () => impact.destroy(),
        });
      }
    }

    // Directional impact for pierce effect
    if (this.textures.exists('directional_impact_0')) {
      const dirImpact = this.add.sprite(x, y, 'directional_impact_0');
      dirImpact.setDepth(16);
      dirImpact.setScale(2.5);
      dirImpact.setTint(0x00ffff);
      if (this.anims.exists('directional_impact_anim')) {
        dirImpact.play('directional_impact_anim');
        dirImpact.on('animationcomplete', () => dirImpact.destroy());
      } else {
        this.tweens.add({
          targets: dirImpact,
          alpha: 0,
          duration: 200,
          onComplete: () => dirImpact.destroy(),
        });
      }
    }

    // Cyan spark particles (2x scale)
    for (let i = 0; i < 6; i++) {
      if (this.textures.exists('spark_0')) {
        const spark = this.add.sprite(x, y, 'spark_0');
        spark.setDepth(16);
        spark.setScale(0.8);
        spark.setTint(0x88ffff);

        const angle = (i / 6) * Math.PI * 2;
        const dist = 25 + Math.random() * 15;

        this.tweens.add({
          targets: spark,
          x: x + Math.cos(angle) * dist,
          y: y + Math.sin(angle) * dist,
          alpha: 0,
          scale: 0.3,
          duration: 250,
          ease: 'Power2',
          onComplete: () => spark.destroy(),
        });
      }
    }
  }

  private playExplosionEffect(x: number, y: number, scale: number = 1.5): void {
    // Use Tiny Swords explosion sprites
    const explosionKey = Math.random() > 0.5 ? 'explosion_ts_01' : 'explosion_ts_02';
    if (this.textures.exists(explosionKey)) {
      const explosion = this.add.sprite(x, y, explosionKey);
      explosion.setScale(scale * 3.0); // 2x scale (was 1.5)
      explosion.setDepth(15);
      explosion.setAlpha(0.9);

      // Scale up and fade out animation
      this.tweens.add({
        targets: explosion,
        scaleX: scale * 5.0, // 2x scale (was 2.5)
        scaleY: scale * 5.0, // 2x scale (was 2.5)
        alpha: 0,
        duration: 400,
        ease: 'Power2',
        onComplete: () => explosion.destroy(),
      });

      // Add fire particles around the explosion
      for (let i = 0; i < 6; i++) {
        const fireKey = `fire_0${(i % 3) + 1}`;
        if (this.textures.exists(fireKey)) {
          const angle = (i / 6) * Math.PI * 2;
          const distance = 30 + Math.random() * 20;
          const fireX = x + Math.cos(angle) * distance;
          const fireY = y + Math.sin(angle) * distance;

          const fire = this.add.sprite(fireX, fireY, fireKey);
          fire.setScale(scale * 1.6); // 2x scale (was 0.8)
          fire.setDepth(14);
          fire.setAlpha(0.8);

          this.tweens.add({
            targets: fire,
            x: fireX + Math.cos(angle) * 40,
            y: fireY + Math.sin(angle) * 40 - 20,
            alpha: 0,
            scaleX: scale * 0.6, // 2x scale (was 0.3)
            scaleY: scale * 0.6, // 2x scale (was 0.3)
            duration: 500 + Math.random() * 200,
            ease: 'Power2',
            onComplete: () => fire.destroy(),
          });
        }
      }
    } else if (this.textures.exists('explosion_0')) {
      // Fallback to old explosion if Tiny Swords not loaded
      const explosion = this.add.sprite(x, y, 'explosion_0');
      explosion.setScale(scale * 2.0); // 2x scale
      explosion.setDepth(15);
      if (this.anims.exists('explosion_anim')) {
        explosion.play('explosion_anim');
        explosion.on('animationcomplete', () => explosion.destroy());
      } else {
        let frame = 0;
        const maxFrames = 9;
        const timer = this.time.addEvent({
          delay: 50,
          callback: () => {
            frame++;
            if (frame < maxFrames && this.textures.exists(`explosion_${frame}`)) {
              explosion.setTexture(`explosion_${frame}`);
            } else {
              timer.destroy();
              explosion.destroy();
            }
          },
          repeat: maxFrames - 1,
        });
      }
    }
  }

  private playSparkleEffect(x: number, y: number, scale: number = 1.0): void {
    if (this.textures.exists('sparkle_0')) {
      const sparkle = this.add.sprite(x, y, 'sparkle_0');
      sparkle.setScale(scale * 2.0); // 2x scale
      sparkle.setDepth(15);
      if (this.anims.exists('sparkle_anim')) {
        sparkle.play('sparkle_anim');
        sparkle.on('animationcomplete', () => sparkle.destroy());
      } else {
        // Fallback animation using frames
        let frame = 0;
        const maxFrames = 10;
        const timer = this.time.addEvent({
          delay: 40,
          callback: () => {
            frame++;
            if (frame < maxFrames && this.textures.exists(`sparkle_${frame}`)) {
              sparkle.setTexture(`sparkle_${frame}`);
            } else {
              timer.destroy();
              sparkle.destroy();
            }
          },
          repeat: maxFrames - 1,
        });
      }
    } else if (this.textures.exists('spark_0')) {
      // Use spark as fallback
      const spark = this.add.sprite(x, y, 'spark_0');
      spark.setScale(scale * 2.0); // 2x scale
      spark.setDepth(15);
      this.tweens.add({
        targets: spark,
        alpha: 0,
        scale: scale * 4.0, // 2x scale (was 2.0)
        duration: 300,
        onComplete: () => spark.destroy(),
      });
    }
  }

  // ============================================
  // 분신 (Mirror Image) 시스템
  // ============================================
  private setupMirrorHero(): void {
    if (this.mirrorHero) return;

    // 분신 생성 - 영웅과 동일한 스프라이트
    const heroX = this.hero.x;
    const heroY = this.hero.y;

    if (this.textures.exists('hero_idle')) {
      this.mirrorHero = this.add.sprite(heroX - 60, heroY, 'hero_idle');
      this.mirrorHero.setScale(0.7);
      this.mirrorHero.setAlpha(0.6);
      this.mirrorHero.setTint(0x8888ff);
      this.mirrorHero.setDepth(9);

      if (this.anims.exists('hero_idle')) {
        this.mirrorHero.play('hero_idle');
      }
    } else {
      this.mirrorHero = this.add.sprite(heroX - 60, heroY, 'hero');
      this.mirrorHero.setScale(0.8);
      this.mirrorHero.setAlpha(0.6);
      this.mirrorHero.setTint(0x8888ff);
      this.mirrorHero.setDepth(9);
    }

    this.mirrorHero.setData('lastAttack', 0);
  }

  private updateMirrorHero(time: number): void {
    // 분신 증강 확인
    const augments = gameState.getAugments();
    const mirrorAugment = augments.find(a => a.effect.type === 'secondary_mirror');

    if (!mirrorAugment) {
      if (this.mirrorHero) {
        this.mirrorHero.destroy();
        this.mirrorHero = undefined;
      }
      return;
    }

    // 분신이 없으면 생성
    if (!this.mirrorHero) {
      this.setupMirrorHero();
    }

    if (!this.mirrorHero) return;

    const effect = mirrorAugment.effect;
    if (effect.type !== 'secondary_mirror') return;

    const hero = gameState.getHero();

    // 영웅 따라다니기
    this.mirrorHero.y = this.hero.y;

    // 분신 공격 (영웅 공격 속도의 일정 비율)
    const mirrorAttackInterval = 1000 / (hero.atkSpeed * effect.atkSpeedRatio);
    const lastMirrorAttack = (this.mirrorHero.getData('lastAttack') as number) || 0;

    if (time - lastMirrorAttack >= mirrorAttackInterval) {
      this.mirrorHero.setData('lastAttack', time);

      // 같은 레인의 더미 찾기
      const dummy = this.dummies.find(d => d.lane === this.currentLane);
      if (dummy) {
        const damage = Math.floor(hero.atk * effect.damageRatio);

        // 분신도 투사체 증강 적용
        const projectileAugment = augments.find(a =>
          a.effect.type === 'projectile_multi' ||
          a.effect.type === 'projectile_pierce' ||
          a.effect.type === 'projectile_explosive' ||
          a.effect.type === 'projectile_split'
        );

        if (projectileAugment) {
          this.fireMirrorAugmentedProjectile(dummy, damage, projectileAugment);
        } else {
          this.fireMirrorBasicProjectile(dummy, damage);
        }
      }
    }
  }

  private fireMirrorBasicProjectile(target: DummyEnemy, damage: number): void {
    if (!this.mirrorHero) return;

    const projectile = this.add.sprite(this.mirrorHero.x, this.mirrorHero.y, 'arrow');
    projectile.setScale(0.6);
    projectile.setDepth(8);
    projectile.setAlpha(0.7);
    projectile.setTint(0x8888ff);

    const angle = Phaser.Math.Angle.Between(this.mirrorHero.x, this.mirrorHero.y, target.x, target.y);
    projectile.setRotation(angle);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 300,
      ease: 'Linear',
      onComplete: () => {
        this.playImpactEffect(target.x, target.y);
        projectile.destroy();
        this.dealDamage(target, damage, false, this.time.now);
      },
    });
  }

  private fireMirrorAugmentedProjectile(target: DummyEnemy, damage: number, augment: { effect: AugmentEffect }): void {
    if (!this.mirrorHero) return;

    const effect = augment.effect;
    const mirrorX = this.mirrorHero.x;
    const mirrorY = this.mirrorHero.y;

    switch (effect.type) {
      case 'projectile_multi':
        {
          const adjustedDamage = Math.floor(damage * effect.damageRatio);
          for (let i = 0; i < effect.count; i++) {
            const offsetY = effect.spread ? (i - (effect.count - 1) / 2) * 15 : 0;
            this.time.delayedCall(i * 50, () => {
              const proj = this.add.sprite(mirrorX, mirrorY + offsetY, 'arrow');
              proj.setScale(0.5);
              proj.setDepth(8);
              proj.setAlpha(0.7);
              proj.setTint(0x8888ff);
              const angle = Phaser.Math.Angle.Between(mirrorX, mirrorY + offsetY, target.x, target.y);
              proj.setRotation(angle);

              this.tweens.add({
                targets: proj,
                x: target.x,
                y: target.y,
                duration: 300,
                ease: 'Linear',
                onComplete: () => {
                  this.playImpactEffect(target.x, target.y);
                  proj.destroy();
                  this.dealDamage(target, adjustedDamage, false, this.time.now);
                },
              });
            });
          }
        }
        break;

      case 'projectile_pierce':
        this.fireMirrorPiercingProjectile(mirrorX, mirrorY, damage, effect);
        break;

      case 'projectile_explosive':
        this.fireMirrorExplosiveProjectile(mirrorX, mirrorY, target, damage, effect);
        break;

      case 'projectile_split':
        this.fireMirrorSplitProjectile(mirrorX, mirrorY, target, damage, effect);
        break;

      default:
        this.fireMirrorBasicProjectile(target, damage);
    }
  }

  private fireMirrorPiercingProjectile(startX: number, startY: number, damage: number, effect: AugmentEffect): void {
    if (effect.type !== 'projectile_pierce') return;

    const projectile = this.add.sprite(startX, startY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.7);
    projectile.setTint(0x00ffff);
    projectile.setAlpha(0.8);

    let currentDamage = damage;
    let remainingPierces = effect.pierceCount;
    const hitDummies = new Set<DummyEnemy>();

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!projectile.active) {
          updateEvent.destroy();
          return;
        }

        projectile.x += 400 * (16 / 1000);

        if (projectile.x > GAME_CONFIG.WIDTH) {
          projectile.destroy();
          updateEvent.destroy();
          return;
        }

        for (const dummy of this.dummies) {
          if (hitDummies.has(dummy)) continue;

          const dist = Math.sqrt(Math.pow(projectile.x - dummy.x, 2) + Math.pow(projectile.y - dummy.y, 2));
          if (dist < 30) {
            hitDummies.add(dummy);
            this.playPierceImpactEffect(dummy.x, dummy.y);
            this.dealDamage(dummy, currentDamage, false, this.time.now);

            remainingPierces--;
            currentDamage = Math.floor(currentDamage * (1 - effect.damageDecay));

            if (remainingPierces <= 0) {
              projectile.destroy();
              updateEvent.destroy();
              return;
            }
          }
        }
      },
    });

    this.time.delayedCall(2000, () => {
      if (projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  private fireMirrorExplosiveProjectile(startX: number, startY: number, target: DummyEnemy, damage: number, effect: AugmentEffect): void {
    if (effect.type !== 'projectile_explosive') return;

    const projectile = this.add.sprite(startX, startY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.7);
    projectile.setTint(0xff6600);
    projectile.setAlpha(0.8);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 350,
      ease: 'Linear',
      onComplete: () => {
        const hitX = projectile.x;
        const hitY = projectile.y;
        projectile.destroy();

        this.playExplosionEffect(hitX, hitY);

        // 범위 내 모든 더미에게 피해
        for (const dummy of this.dummies) {
          const dist = Math.sqrt(Math.pow(hitX - dummy.x, 2) + Math.pow(hitY - dummy.y, 2));
          if (dist <= effect.radius) {
            const finalDamage = dummy === target ? damage : Math.floor(damage * effect.splashRatio);
            this.dealDamage(dummy, finalDamage, false, this.time.now);
          }
        }
      },
    });
  }

  private fireMirrorSplitProjectile(startX: number, startY: number, target: DummyEnemy, damage: number, effect: AugmentEffect): void {
    if (effect.type !== 'projectile_split') return;

    const projectile = this.add.sprite(startX, startY, 'arrow_purple');
    projectile.setDepth(20);
    projectile.setScale(0.7);
    projectile.setAlpha(0.8);

    const angle = Phaser.Math.Angle.Between(startX, startY, target.x, target.y);
    projectile.setRotation(angle);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 350,
      ease: 'Linear',
      onComplete: () => {
        const hitX = projectile.x;
        const hitY = projectile.y;
        projectile.destroy();

        this.dealDamage(target, damage, false, this.time.now);
        this.playImpactEffect(hitX, hitY);

        // 분열 투사체 생성
        this.createMirrorSplitProjectiles(hitX, hitY, damage, effect.splitCount, effect.splitRatio);
      },
    });
  }

  private createMirrorSplitProjectiles(x: number, y: number, baseDamage: number, count: number, ratio: number): void {
    const splitDamage = Math.floor(baseDamage * ratio);

    // 분열 이펙트
    if (this.textures.exists('magic_burst_red_0')) {
      const burst = this.add.sprite(x, y, 'magic_burst_red_0');
      burst.setDepth(21);
      burst.setScale(1.5);
      if (this.anims.exists('magic_burst_red_anim')) {
        burst.play('magic_burst_red_anim');
        burst.once('animationcomplete', () => burst.destroy());
      } else {
        this.tweens.add({
          targets: burst,
          alpha: 0,
          scale: 2.5,
          duration: 300,
          onComplete: () => burst.destroy(),
        });
      }
    }

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;

      const proj = this.add.sprite(x, y, 'arrow');
      proj.setDepth(20);
      proj.setScale(0.5);
      proj.setTint(0xcc66ff);
      proj.setRotation(angle);

      const endX = x + Math.cos(angle) * 150;
      const endY = y + Math.sin(angle) * 150;

      this.tweens.add({
        targets: proj,
        x: endX,
        y: endY,
        duration: 300,
        ease: 'Linear',
        onUpdate: () => {
          for (const dummy of this.dummies) {
            const dist = Math.sqrt(Math.pow(proj.x - dummy.x, 2) + Math.pow(proj.y - dummy.y, 2));
            if (dist < 25) {
              this.playImpactEffect(dummy.x, dummy.y);
              this.dealDamage(dummy, splitDamage, false, this.time.now);
              proj.destroy();
            }
          }
        },
        onComplete: () => {
          if (proj.active) proj.destroy();
        },
      });
    }
  }

  // ============================================
  // 유성우 (Meteor Shower) 시스템
  // ============================================
  private updateMeteorShower(time: number): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'magic_periodic' && effect.effect === 'meteor') {
        const interval = effect.interval; // 10000ms (10초)

        if (time - this.lastMeteorTime >= interval) {
          this.lastMeteorTime = time;
          this.spawnMeteors(effect.damage);
        }
      }
    }
  }

  private spawnMeteors(damageMultiplier: number): void {
    const meteorCount = 5;
    const hero = gameState.getHero();
    const damage = Math.floor(hero.atk * damageMultiplier);

    for (let i = 0; i < meteorCount; i++) {
      this.time.delayedCall(i * 200, () => {
        // 더미들 근처에 유성 낙하
        const targetDummy = this.dummies[Math.floor(Math.random() * this.dummies.length)];
        const targetX = targetDummy.x + (Math.random() - 0.5) * 100;
        const targetY = targetDummy.y;
        const startX = targetX - 100;
        const startY = -50;

        // 유성 스프라이트
        const fireKey = `fire_0${(i % 3) + 1}`;
        let meteor: Phaser.GameObjects.Sprite;
        if (this.textures.exists(fireKey)) {
          meteor = this.add.sprite(startX, startY, fireKey);
          meteor.setScale(2.0);
        } else if (this.textures.exists('spark_0')) {
          meteor = this.add.sprite(startX, startY, 'spark_0');
          meteor.setScale(1.5);
          meteor.setTint(0xff6600);
        } else {
          return;
        }
        meteor.setDepth(100);
        meteor.setRotation(Math.PI / 4);

        // 낙하 애니메이션
        this.tweens.add({
          targets: meteor,
          x: targetX,
          y: targetY,
          duration: 400,
          ease: 'Power2',
          onComplete: () => {
            meteor.destroy();

            // 폭발 효과
            this.playExplosionEffect(targetX, targetY, 1.5);

            // 범위 내 더미에게 피해
            const radius = 80;
            for (const dummy of this.dummies) {
              const dist = Math.sqrt(Math.pow(targetX - dummy.x, 2) + Math.pow(targetY - dummy.y, 2));
              if (dist <= radius) {
                this.dealDamage(dummy, damage, false, this.time.now);
                this.showDamageNumber(dummy.x, dummy.y - 30, damage, false);
              }
            }

            // 카메라 쉐이크
            this.cameras.main.shake(80, 0.008);
          },
        });
      });
    }
  }

}
