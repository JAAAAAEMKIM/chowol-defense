// GamePhaserScene - Full-featured presentation layer over domain GameController
// Includes all visuals from old GameScene, BaseGameScene, and UIScene (inline HUD)

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, COLORS, LANES, LANE_ORDER, LANE_DIVIDER_Y, LAYOUT } from '../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT, STAT_UPGRADES, AUGMENT_CONFIG } from '../domain/constants/BalanceConstants';
import { EffectSystem } from '../systems/EffectSystem';
import { audioManager } from '../managers/AudioManager';
import { getSkill, getSkillsForHero } from '../data/SkillData';
import { getAugmentsByTier } from '../data/AugmentData';
import type { SkillKey } from '../data/SkillData';
import type { Lane, AugmentTier, StatUpgrade, Augment } from '../domain/interfaces/types';

// ==============================
// Skill button type
// ==============================
interface SkillButton {
  key: SkillKey;
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Image;
  cooldownOverlay: Phaser.GameObjects.Graphics;
  cooldownText: Phaser.GameObjects.Text;
  keyLabel: Phaser.GameObjects.Text;
}

export class GamePhaserScene extends Phaser.Scene {
  // Domain
  protected gameController!: GameController;

  // Visual Systems
  protected effectSystem!: EffectSystem;

  // Sprites
  protected heroSprite!: Phaser.GameObjects.Sprite;
  protected enemySprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  protected enemyHealthBars: Map<string, Phaser.GameObjects.Graphics> = new Map();

  // Wall
  private wallGraphics!: Phaser.GameObjects.Graphics;

  // HUD Elements
  private hudTexts!: {
    time: Phaser.GameObjects.Text;
    level: Phaser.GameObjects.Text;
    score: Phaser.GameObjects.Text;
    kills: Phaser.GameObjects.Text;
  };
  private heroHpBarGraphics!: Phaser.GameObjects.Graphics;
  private xpBarGraphics!: Phaser.GameObjects.Graphics;
  private skillButtons: SkillButton[] = [];
  private bottomBar!: Phaser.GameObjects.Graphics;

  // (Lane indicator graphics removed)

  // Augment slot graphics
  private augmentSlotGraphics: Phaser.GameObjects.Graphics[] = [];

  // Pause state
  private isPaused: boolean = false;
  private pauseModalElements: Phaser.GameObjects.GameObject[] = [];

  // Kill counter
  private totalKills: number = 0;

  // Phase tracking for announcements
  private lastPhase: number = 0;
  private lastCycle: number = 0;

  // Breakthrough tracking
  private breakthroughShown: boolean = false;

  // R skill lock text
  private rSkillLockText: Phaser.GameObjects.Text | null = null;

  // Knight W buff aura
  private buffAura: Phaser.GameObjects.Graphics | null = null;

  // Hero movement animation tracking
  private isMovingLane: boolean = false;

  constructor() {
    super({ key: 'GamePhaserScene' });
  }

  init(data: { heroType?: 'knight' | 'archer' }) {
    this.gameController = new GameController({ heroType: data.heroType || 'knight' });
    // Reset all state for scene restart
    this.isPaused = false;
    this.totalKills = 0;
    this.breakthroughShown = false;
    this.lastPhase = 0;
    this.lastCycle = 0;
    this.enemySprites = new Map();
    this.enemyHealthBars = new Map();
    this.skillButtons = [];
    this.pauseModalElements = [];
    this.augmentSlotGraphics = [];
    this.isMovingLane = false;
  }

  create() {
    // Initialize effect system
    this.effectSystem = new EffectSystem(this);

    // Create background with decorations
    this.createBackground();
    this.createDecorations();

    // Lane visuals
    this.createLaneVisuals();

    // Wall
    this.createWall();

    // Floor tiles in hero area
    this.createFloorTiles();

    // Tower sprites at wall
    this.createTowers();

    // Hero
    this.createHero();

    // HUD (inline, no separate UIScene)
    this.createHUD();

    // Lane controls (mobile)
    this.createLaneControls();

    // Input
    this.setupInput();

    // Visibility handler
    this.setupVisibilityHandler();

    // Audio
    audioManager.init(this);
    audioManager.playBGM();

    // Pause button
    this.createPauseButton();

    // Stats button
    this.createStatsButton();

    // Initial augment selection (like old GameScene)
    this.time.delayedCall(500, () => {
      this.showAugmentModal(1);
    });
  }

  update(_time: number, delta: number) {
    if (!this.gameController || this.gameController.isGameOver() || this.isPaused) return;

    const result = this.gameController.tick(delta);
    this.processEvents(result.events);
    this.syncEnemies();
    this.syncHero();
    this.updateHUD();
    this.updateWallVisual();
  }

  // =============================================
  // BACKGROUND (from old GameScene + BaseGameScene)
  // =============================================

  protected createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI Area (top 30%)
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    bg.fillStyle(0x16213e, 0.8);
    bg.fillRect(0, LAYOUT.UI_AREA_PX - 40, GAME_CONFIG.WIDTH, 40);

    // Game Area (bottom 70%) - 3 lane colors
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Grass texture lines
    bg.lineStyle(1, 0x2d5a2d, 0.3);
    for (let i = 0; i < GAME_CONFIG.WIDTH; i += 40) {
      for (let j = gameStartY + 20; j < GAME_CONFIG.HEIGHT - 20; j += 30) {
        const offset = (j % 60 === 0) ? 20 : 0;
        bg.lineBetween(i + offset, j, i + offset + 15, j - 8);
        bg.lineBetween(i + offset, j, i + offset + 10, j - 12);
      }
    }

    // Divider line between UI area and game area
    bg.lineStyle(3, 0x444466, 0.8);
    bg.lineBetween(0, gameStartY, GAME_CONFIG.WIDTH, gameStartY);
  }

  private createDecorations(): void {
    this.createClouds();
    this.createBackgroundBuildings();
    this.createTrees();
    this.createRocks();
  }

  private createClouds(): void {
    const cloudData = [
      { x: 150, y: 80, key: 'cloud1', scale: 0.35 },
      { x: 450, y: 50, key: 'cloud2', scale: 0.3 },
      { x: 750, y: 100, key: 'cloud3', scale: 0.4 },
      { x: 1050, y: 60, key: 'cloud1', scale: 0.32 },
    ];

    cloudData.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const cloud = this.add.sprite(data.x, data.y, data.key);
        cloud.setScale(data.scale);
        cloud.setDepth(5);

        this.tweens.add({
          targets: cloud,
          x: cloud.x + 40,
          duration: 10000 + Math.random() * 5000,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    });
  }

  private createBackgroundBuildings(): void {
    const houseData = [
      { x: 200, y: LAYOUT.UI_AREA_PX - 10, key: 'house1', scale: 0.4 },
      { x: 400, y: LAYOUT.UI_AREA_PX - 5, key: 'house2', scale: 0.35 },
      { x: 650, y: LAYOUT.UI_AREA_PX - 8, key: 'house3', scale: 0.38 },
      { x: 950, y: LAYOUT.UI_AREA_PX - 12, key: 'house1', scale: 0.36 },
      { x: 1150, y: LAYOUT.UI_AREA_PX - 6, key: 'house2', scale: 0.32 },
    ];

    houseData.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const house = this.add.sprite(data.x, data.y, data.key);
        house.setScale(data.scale);
        house.setDepth(2);
        house.setOrigin(0.5, 1);
      }
    });
  }

  private createTrees(): void {
    if (!this.textures.exists('bushes')) return;

    const treePositions = [
      { x: 80, y: LAYOUT.UI_AREA_PX + 20, frame: 0, scale: 0.5 },
      { x: 280, y: LAYOUT.UI_AREA_PX + 15, frame: 1, scale: 0.45 },
      { x: 520, y: LAYOUT.UI_AREA_PX + 25, frame: 2, scale: 0.48 },
      { x: 780, y: LAYOUT.UI_AREA_PX + 18, frame: 3, scale: 0.42 },
      { x: 1000, y: LAYOUT.UI_AREA_PX + 22, frame: 0, scale: 0.46 },
      { x: 1200, y: LAYOUT.UI_AREA_PX + 20, frame: 1, scale: 0.44 },
    ];

    treePositions.forEach((data) => {
      const tree = this.add.sprite(data.x, data.y, 'bushes', data.frame);
      tree.setScale(data.scale);
      tree.setDepth(1);
      tree.setOrigin(0.5, 1);
    });
  }

  private createRocks(): void {
    const rockPositions = [
      { x: 350, y: LANES['top'].y + 50, key: 'rock1', scale: 0.5 },
      { x: 750, y: LANES['top'].y + 45, key: 'rock2', scale: 0.45 },
      { x: 500, y: LANES['mid'].y + 55, key: 'rock1', scale: 0.48 },
      { x: 950, y: LANES['mid'].y + 50, key: 'rock2', scale: 0.42 },
      { x: 400, y: LANES['bottom'].y + 60, key: 'rock2', scale: 0.46 },
      { x: 850, y: LANES['bottom'].y + 52, key: 'rock1', scale: 0.44 },
    ];

    rockPositions.forEach((data) => {
      if (this.textures.exists(data.key)) {
        const rock = this.add.sprite(data.x, data.y, data.key);
        rock.setScale(data.scale);
        rock.setDepth(0);
        rock.setOrigin(0.5, 1);
      }
    });
  }

  // =============================================
  // LANE VISUALS (from old BaseGameScene)
  // =============================================

  private createLaneVisuals(): void {
    const graphics = this.add.graphics();
    graphics.setDepth(1);

    graphics.lineStyle(2, 0x555555, 0.5);
    graphics.lineBetween(0, LANES.top.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.top.y + LAYOUT.GAME_AREA_PX / 6);
    graphics.lineBetween(0, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, LANES.mid.y + LAYOUT.GAME_AREA_PX / 6);

    // Lane labels
    const laneNames = ['TOP', 'MID', 'BOT'];
    LANE_ORDER.forEach((lane, index) => {
      const y = LANES[lane].y;
      const label = this.add.text(GAME_CONFIG.WIDTH - 50, y, laneNames[index], {
        font: 'bold 14px NeoDGM',
        color: '#888888',
      });
      label.setOrigin(0.5, 0.5);
      label.setAlpha(0.6);
    });
  }

  // =============================================
  // WALL (from old BaseGameScene + GameScene)
  // =============================================

  protected createWall(): void {
    const wallX = DOMAIN_LAYOUT.wallX;

    const wall = this.add.graphics();
    wall.setDepth(5);

    // Main wall
    wall.fillStyle(0x8b4513, 1);
    wall.fillRect(0, LAYOUT.GAME_AREA_START_Y, wallX, LAYOUT.GAME_AREA_PX);

    // Border
    wall.lineStyle(3, 0x654321, 1);
    wall.strokeRect(0, LAYOUT.GAME_AREA_START_Y, wallX, LAYOUT.GAME_AREA_PX);

    // Decorative horizontal lines
    wall.lineStyle(2, 0x654321, 0.5);
    for (let y = LAYOUT.GAME_AREA_START_Y + 40; y < GAME_CONFIG.HEIGHT; y += 40) {
      wall.lineBetween(5, y, wallX - 5, y);
    }

    // Wall overlay graphics (for HP bar updates)
    this.wallGraphics = this.add.graphics();
    this.wallGraphics.setDepth(10);
  }

  private createFloorTiles(): void {
    if (!this.textures.exists('floor_tiles')) return;

    const tileSize = 64;
    const heroAreaWidth = DOMAIN_LAYOUT.wallX + 60;
    const startY = LAYOUT.GAME_AREA_START_Y;
    const endY = GAME_CONFIG.HEIGHT;

    for (let x = 0; x < heroAreaWidth; x += tileSize) {
      for (let y = startY; y < endY; y += tileSize) {
        const tile = this.add.sprite(x + tileSize / 2, y + tileSize / 2, 'floor_tiles', 0);
        tile.setDepth(0);
        tile.setScale(1);
      }
    }
  }

  private createTowers(): void {
    if (!this.textures.exists('tower')) return;

    const wallX = DOMAIN_LAYOUT.wallX;
    LANE_ORDER.forEach((lane) => {
      const y = LANES[lane].y;
      const tower = this.add.sprite(wallX + 50, y, 'tower');
      tower.setScale(0.525);
      tower.setDepth(3);
      tower.setOrigin(0.5, 0.5);
    });
  }

  private updateWallVisual(): void {
    this.wallGraphics.clear();

    const gate = this.gameController.getGate();
    const healthPercent = gate.getHp() / gate.getMaxHp();
    const wallX = DOMAIN_LAYOUT.wallX;
    const gameStartY = LAYOUT.GAME_AREA_START_Y;

    // Subtle wall zone indicator
    this.wallGraphics.fillStyle(0x2a1a0a, 0.4);
    this.wallGraphics.fillRect(0, gameStartY, wallX + 60, LAYOUT.GAME_AREA_PX);

    // Gate HP bar at top
    const barWidth = 200;
    const barHeight = 16;
    const barX = 10;
    const barY = 10;

    if (this.textures.exists('ui_bar_fill_purple')) {
      // Image-based gate bar: create once, update via named reference
      let gateBg = this.children.getByName('gateBarBg') as Phaser.GameObjects.Image | null;
      let gateFill = this.children.getByName('gateBarFill') as Phaser.GameObjects.Image | null;
      if (!gateBg) {
        gateBg = this.add.image(barX + barWidth / 2, barY + barHeight / 2, 'ui_bar_bg');
        gateBg.setDisplaySize(barWidth, barHeight).setOrigin(0.5, 0.5).setDepth(11).setName('gateBarBg');
        gateFill = this.add.image(barX, barY, 'ui_bar_fill_purple');
        gateFill.setDisplaySize(barWidth, barHeight).setOrigin(0, 0).setDepth(11).setName('gateBarFill');
      }
      if (gateFill) {
        gateFill.setCrop(0, 0, gateFill.width * healthPercent, gateFill.height);
      }
    } else {
      this.wallGraphics.fillStyle(0x333333, 0.9);
      this.wallGraphics.fillRect(barX, barY, barWidth, barHeight);

      const healthColor = healthPercent > 0.5 ? 0x4CAF50 : healthPercent > 0.25 ? 0xFFC107 : 0xF44336;
      this.wallGraphics.fillStyle(healthColor, 1);
      this.wallGraphics.fillRect(barX, barY, barWidth * healthPercent, barHeight);

      this.wallGraphics.lineStyle(2, 0xffffff, 0.6);
      this.wallGraphics.strokeRect(barX, barY, barWidth, barHeight);
    }

    // HP text
    const hpText = `GATE: ${Math.ceil(gate.getHp())} / ${gate.getMaxHp()}`;
    const existingText = this.children.getByName('wallHpText') as Phaser.GameObjects.Text;
    if (existingText) {
      existingText.setText(hpText);
    } else {
      const text = this.add.text(barX + barWidth + 10, barY + barHeight / 2, hpText, {
        font: 'bold 14px NeoDGM',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2,
      });
      text.setOrigin(0, 0.5);
      text.setName('wallHpText');
      text.setDepth(10);
    }
  }

  // =============================================
  // HERO (from old BaseGameScene + GameScene)
  // =============================================

  private createHero(): void {
    const heroType = this.gameController.getHeroType();
    const heroTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
    const heroX = DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset;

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
  // INPUT (from old BaseGameScene + GameScene)
  // =============================================

  protected setupInput(): void {
    // Lane movement (keyboard)
    this.input.keyboard?.on('keydown-UP', () => this.moveHeroUp());
    this.input.keyboard?.on('keydown-DOWN', () => this.moveHeroDown());

    // Skills (keyboard)
    this.input.keyboard?.on('keydown-Q', () => this.tryUseSkill('Q'));
    this.input.keyboard?.on('keydown-W', () => this.tryUseSkill('W'));
    this.input.keyboard?.on('keydown-E', () => this.tryUseSkill('E'));
    this.input.keyboard?.on('keydown-R', () => this.tryUseSkill('R'));

    // ESC to toggle pause
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.isPaused && this.pauseModalElements.length > 0) {
        this.resumeGame();
      } else if (!this.isPaused) {
        this.showPauseModal();
      }
    });

    // Touch/click lane movement
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Ignore bottom UI area
      if (pointer.y > LAYOUT.BOTTOM_UI_START_Y - 10) return;

      const y = pointer.y;
      if (y < LANE_DIVIDER_Y[0]) {
        this.moveToLane('top');
      } else if (y < LANE_DIVIDER_Y[1]) {
        this.moveToLane('mid');
      } else if (y < LAYOUT.BOTTOM_UI_START_Y - 10) {
        this.moveToLane('bottom');
      }
    });
  }

  private moveHeroUp(): void {
    if (this.isMovingLane) return;
    this.gameController.moveHeroUp();
    this.animateHeroMove();
  }

  private moveHeroDown(): void {
    if (this.isMovingLane) return;
    this.gameController.moveHeroDown();
    this.animateHeroMove();
  }

  private moveToLane(lane: Lane): void {
    if (this.isMovingLane) return;
    const currentLane = this.gameController.getHeroLane();
    if (lane === currentLane) return;

    const lanes: Lane[] = ['top', 'mid', 'bottom'];
    const currentIdx = lanes.indexOf(currentLane);
    const targetIdx = lanes.indexOf(lane);

    if (targetIdx < currentIdx) {
      for (let i = 0; i < currentIdx - targetIdx; i++) {
        this.gameController.moveHeroUp();
      }
    } else {
      for (let i = 0; i < targetIdx - currentIdx; i++) {
        this.gameController.moveHeroDown();
      }
    }
    this.animateHeroMove();
  }

  private animateHeroMove(): void {
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;

    this.isMovingLane = true;
    this.tweens.add({
      targets: this.heroSprite,
      y: targetY,
      duration: 150,
      ease: 'Power2',
      onComplete: () => {
        this.isMovingLane = false;
      },
    });

    this.updateLaneIndicators();
  }

  private setupVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.isPaused) {
        this.showPauseModal();
      }
    });
  }

  // =============================================
  // SKILL USAGE
  // =============================================

  private tryUseSkill(key: SkillKey): void {
    // R skill locked until level 6
    if (key === 'R' && this.gameController.getLevel() < 6) return;

    const events = this.gameController.useSkill(key);
    if (events !== null && (Array.isArray(events) ? events.length >= 0 : events)) {
      // useSkill returns [] for self_buff (no damage events) — still show effect if skill was used
      // We detect "skill was used" by checking if cooldown was started (cd > 0 now)
      const hero = this.gameController.getHero();
      const cd = hero.getCooldown(key);
      if (cd > 0) {
        this.showSkillEffect(key);
        if (events.length > 0) {
          this.processEvents(events);
        }
      }
    }
  }

  private showSkillEffect(key: SkillKey): void {
    const heroType = this.gameController.getHeroType();
    const heroX = this.heroSprite.x;
    const heroY = this.heroSprite.y;
    const lane = this.gameController.getHeroLane();

    if (heroType === 'knight') {
      switch (key) {
        case 'Q': this.effectSystem.showKnightQEffect(heroX, heroY, lane); break;
        case 'W': {
          this.effectSystem.showKnightWEffect(heroX, heroY);
          // Create multiple layers for stronger effect
          if (this.buffAura) this.buffAura.destroy();
          this.buffAura = this.add.graphics();
          this.buffAura.setDepth(9);

          // Outer glow - large, semi-transparent
          this.buffAura.fillStyle(0xffd700, 0.15);
          this.buffAura.fillCircle(0, 0, 60);

          // Middle glow
          this.buffAura.fillStyle(0xffd700, 0.25);
          this.buffAura.fillCircle(0, 0, 40);

          // Inner glow - bright
          this.buffAura.fillStyle(0xffff00, 0.4);
          this.buffAura.fillCircle(0, 0, 20);

          this.buffAura.setPosition(this.heroSprite.x, this.heroSprite.y);

          // Strong pulsating animation
          this.tweens.add({
            targets: this.buffAura,
            alpha: { from: 1.0, to: 0.4 },
            scale: { from: 1.0, to: 1.5 },
            duration: 400,
            yoyo: true,
            repeat: 7,
            onUpdate: () => {
              if (this.buffAura) this.buffAura.setPosition(this.heroSprite.x, this.heroSprite.y);
            },
            onComplete: () => {
              if (this.buffAura) { this.buffAura.destroy(); this.buffAura = null; }
            },
          });

          // Tint the hero sprite golden during buff
          this.heroSprite.setTint(0xffd700);
          this.time.delayedCall(3000, () => {
            this.heroSprite.clearTint();
          });
          break;
        }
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

  // =============================================
  // EVENT PROCESSING
  // =============================================

  protected processEvents(events: GameEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'enemy_spawned':
          this.onEnemySpawned(event);
          break;
        case 'enemy_damaged':
          this.onEnemyDamaged(event);
          break;
        case 'enemy_killed':
          this.totalKills++;
          this.onEnemyKilled(event);
          break;
        case 'gate_damaged':
          this.onGateDamaged();
          break;
        case 'hero_attack':
          this.playHeroAttack(event.targetId);
          break;
        case 'level_up':
          this.onLevelUp(event.newLevel, event.isMilestone);
          break;
        case 'game_over':
          this.scene.start('GameOverScene', {
            score: event.finalScore,
            timeSurvived: event.timeSurvivedMs,
          });
          break;
        case 'enemy_split':
          // Children already in domain, will appear via syncEnemies
          break;
        case 'lane_shift':
          // Sprite position synced each frame
          break;
        case 'berserk':
          this.onBerserk(event.enemyId);
          break;
        case 'clone_spawned':
          this.onCloneSpawned(event.cloneId);
          break;
        case 'reflect_start':
          this.onReflectStart(event.enemyId);
          break;
        case 'reflect_end':
          this.onReflectEnd(event.enemyId);
          break;
        case 'portal_created':
          this.onPortalCreated(event.position, event.lane);
          break;
      }
    }
  }

  // =============================================
  // ENEMY SPAWN (from old GameScene.spawnEnemy)
  // =============================================

  private onEnemySpawned(event: { enemyId: string; enemyType: string; isElite: boolean; x: number; y: number }): void {
    const runKeyMap: Record<string, string> = {
      basic: 'enemy_basic_run',
      rush: 'enemy_rush_run',
      tank: 'enemy_tank_run',
      split: 'enemy_split_run',
      split_child: 'enemy_basic_run',
      shifter: 'enemy_basic_run',
      berserker: 'enemy_tank_run',
      phantom: 'enemy_split_run',
      reflector: 'enemy_rush_run',
      tunneler: 'enemy_tank_run',
    };

    const runKey = runKeyMap[event.enemyType] || 'enemy_basic_run';
    const fallbackKey = `enemy_${event.enemyType}`;
    const textureKey = this.textures.exists(runKey) ? runKey : (this.textures.exists(fallbackKey) ? fallbackKey : 'enemy_basic_run');

    const sprite = this.add.sprite(event.x, event.y, textureKey);
    sprite.setDepth(5);
    sprite.setFlipX(true);
    sprite.setOrigin(0.5, 0.75); // lower-body at lane center

    // Scale: 1.575 for animated sprites, 4.5 for fallback (3x bigger)
    const useAnimated = this.textures.exists(runKey);
    const baseScale = useAnimated ? 1.575 : 4.5;

    if (event.isElite) {
      sprite.setTint(COLORS.ELITE_TINT);
      sprite.setScale(baseScale * 1.5);
    } else {
      sprite.setScale(baseScale);
    }

    // Play run animation
    if (this.anims.exists(runKey)) {
      sprite.play(runKey);
    }

    this.enemySprites.set(event.enemyId, sprite);

    // Health bar
    const healthBar = this.add.graphics();
    healthBar.setDepth(15);
    this.enemyHealthBars.set(event.enemyId, healthBar);
  }

  // =============================================
  // ENEMY DAMAGED (from old BaseGameScene)
  // =============================================

  private onEnemyDamaged(event: { enemyId: string; damage: number; isCrit: boolean }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite) return;

    // Damage number via EffectSystem
    this.effectSystem.showDamageNumber(sprite.x, sprite.y - 30, event.damage, event.isCrit);

    // Hit feedback: white flash + knockback
    sprite.setTint(0xffffff);
    const knockbackDist = event.isCrit ? 25 : 12;

    this.tweens.add({
      targets: sprite,
      x: sprite.x + knockbackDist,
      duration: 80,
      ease: 'Power2',
      yoyo: true,
      onComplete: () => {
        if (sprite.active) {
          this.restoreEnemyTint(event.enemyId);
        }
      },
    });

    // Extra bounce on crit
    if (event.isCrit) {
      this.tweens.add({
        targets: sprite,
        y: sprite.y - 5,
        duration: 50,
        yoyo: true,
        repeat: 2,
      });
    }

    // Archer projectile trail
    if (this.gameController.getHeroType() === 'archer') {
      this.showProjectileTrail(sprite.x, sprite.y);
    }
  }

  private showProjectileTrail(targetX: number, targetY: number): void {
    const heroX = this.heroSprite.x;
    const heroY = this.heroSprite.y;

    // Main projectile
    if (this.textures.exists('arrow')) {
      const proj = this.add.sprite(heroX, heroY, 'arrow');
      proj.setDepth(20);
      proj.setScale(2.4);  // 3x bigger
      const angle = Math.atan2(targetY - heroY, targetX - heroX);
      proj.setRotation(angle);

      this.tweens.add({
        targets: proj,
        x: targetX,
        y: targetY,
        duration: 150,
        onComplete: () => {
          this.effectSystem.showImpact(targetX, targetY, { scale: 0.8 });
          proj.destroy();
        },
      });

      // Trail sparks
      const trailCount = 3;
      for (let i = 0; i < trailCount; i++) {
        if (this.textures.exists('spark_0')) {
          const trail = this.add.sprite(heroX, heroY, 'spark_0');
          trail.setDepth(19);
          trail.setScale(0.9 - i * 0.15);  // 3x bigger
          trail.setAlpha(0.7 - i * 0.15);
          trail.setTint(0xffaa00);

          this.tweens.add({
            targets: trail,
            x: targetX,
            y: targetY,
            duration: 150 + i * 30,
            onComplete: () => trail.destroy(),
          });
        }
      }
    }
  }

  private restoreEnemyTint(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (!sprite) return;

    // Find the enemy model to check status
    const enemies = this.gameController.getEnemies();
    const enemy = enemies.find(e => e.id === enemyId);
    if (!enemy) {
      sprite.clearTint();
      return;
    }

    if (enemy.isFrozen()) {
      sprite.setTint(0x00ffff);
    } else if (enemy.isSlowed()) {
      sprite.setTint(0x888888);
    } else if (enemy.hasBurn()) {
      sprite.setTint(0xff6600);
    } else if (enemy.isElite) {
      sprite.setTint(COLORS.ELITE_TINT);
    } else {
      sprite.clearTint();
    }
  }

  // =============================================
  // ENEMY KILLED
  // =============================================

  private onEnemyKilled(event: { enemyId: string }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (sprite && sprite.active) {
      // Remove from map immediately so syncEnemies doesn't interfere
      this.enemySprites.delete(event.enemyId);

      // Death effect
      this.effectSystem.showImpact(sprite.x, sprite.y, { scale: 1.0 });

      // Death animation
      sprite.setTint(0xff0000);
      this.tweens.add({
        targets: sprite,
        alpha: 0,
        scaleX: sprite.scaleX * 0.3,
        scaleY: sprite.scaleY * 0.3,
        y: sprite.y + 10,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          sprite.destroy();
        },
      });
    } else {
      this.enemySprites.delete(event.enemyId);
    }

    // Remove health bar immediately
    const healthBar = this.enemyHealthBars.get(event.enemyId);
    if (healthBar) {
      healthBar.destroy();
      this.enemyHealthBars.delete(event.enemyId);
    }
  }

  // =============================================
  // GATE DAMAGED
  // =============================================

  private onGateDamaged(): void {
    // Flash wall red
    if (this.wallGraphics) {
      this.wallGraphics.setAlpha(0.5);
      this.time.delayedCall(100, () => {
        if (this.wallGraphics) this.wallGraphics.setAlpha(1);
      });
    }
  }

  // =============================================
  // HERO ATTACK (from old GameScene)
  // =============================================

  private playHeroAttack(targetId: string): void {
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
      const targetSprite = this.enemySprites.get(targetId);
      if (targetSprite) {
        this.effectSystem.showSlash(
          { x: this.heroSprite.x, y: this.heroSprite.y },
          { x: targetSprite.x, y: targetSprite.y },
        );
      }
    }
  }

  // =============================================
  // SPECIAL EVENTS
  // =============================================

  private onBerserk(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      sprite.setTint(0xff0000);
      // Pulse animation
      this.tweens.add({
        targets: sprite,
        scaleX: sprite.scaleX * 1.2,
        scaleY: sprite.scaleY * 1.2,
        duration: 200,
        yoyo: true,
        repeat: 2,
      });
    }
  }

  private onCloneSpawned(cloneId: string): void {
    // Clone will appear via syncEnemies; make it transparent
    this.time.delayedCall(50, () => {
      const sprite = this.enemySprites.get(cloneId);
      if (sprite) {
        sprite.setAlpha(0.5);
      }
    });
  }

  private onReflectStart(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      sprite.setTint(0xc0c0c0); // Silver tint for reflect shield
    }
  }

  private onReflectEnd(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      this.restoreEnemyTint(enemyId);
    }
  }

  private onPortalCreated(position: { x: number; y: number }, _lane: Lane): void {
    // Purple portal visual
    const portal = this.add.graphics();
    portal.setDepth(4);
    portal.fillStyle(0x9b59b6, 0.6);
    portal.fillCircle(position.x, position.y, 25);
    portal.lineStyle(3, 0xbb77dd, 1);
    portal.strokeCircle(position.x, position.y, 25);

    // Pulse animation
    this.tweens.add({
      targets: portal,
      scaleX: 1.2,
      scaleY: 1.2,
      alpha: 0.4,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // =============================================
  // LEVEL UP (from old UIScene)
  // =============================================

  private onLevelUp(newLevel: number, isMilestone: boolean): void {
    // Level-up text effect
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2 - 100;
    const text = this.add.text(centerX, centerY, `LEVEL ${newLevel}!`, {
      font: 'bold 48px NeoDGM',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 4,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(200);
    text.setAlpha(0);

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

    // Show stat selection modal
    this.showLevelUpModal(newLevel, isMilestone);
  }

  private showLevelUpModal(level: number, isMilestone: boolean): void {
    this.isPaused = true;

    // Pick 3 random upgrades
    const allUpgrades = [...STAT_UPGRADES];
    const choices: StatUpgrade[] = [];
    for (let i = 0; i < 3 && allUpgrades.length > 0; i++) {
      const idx = Math.floor(Math.random() * allUpgrades.length);
      choices.push(allUpgrades.splice(idx, 1)[0]);
    }

    // Dark overlay
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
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

    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, 'Choose a stat upgrade', {
      font: '24px NeoDGM', color: '#ffffff',
    });
    subtitle.setOrigin(0.5, 0.5);
    subtitle.setDepth(502);
    subtitle.setName('levelUpSubtitle');

    // Choice cards
    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    const statIcons: Record<string, string> = {
      atk: '⚔', atkSpeed: '⚡', critChance: '🎯', critDamage: '💥',
      maxHp: '❤', hp: '❤', def: '🛡', gateHp: '🏰', xpGain: '✨',
    };

    choices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      const container = this.add.container(x, cardY);
      container.setDepth(502);
      container.setName(`levelUpChoice${index}`);

      // Card background: prefer ui_frame image, fall back to Graphics
      let cardBgImage: Phaser.GameObjects.Image | undefined;
      const bg = this.add.graphics();
      if (this.textures.exists('ui_frame')) {
        cardBgImage = this.add.image(0, 0, 'ui_frame');
        cardBgImage.setDisplaySize(cardWidth, cardHeight);
        container.add(cardBgImage);
      } else {
        bg.fillStyle(0x2c3e50, 1);
        bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        bg.lineStyle(3, 0x7f8c8d, 1);
        bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
      }

      const iconBg = this.add.graphics();
      iconBg.fillStyle(0x34495e, 1);
      iconBg.fillRoundedRect(-cardWidth / 2 + 20, -cardHeight / 2 + 20, cardWidth - 40, 120, 12);

      const icon = this.add.text(0, -cardHeight / 2 + 80, statIcons[choice.stat] || '📈', { font: '48px NeoDGM' });
      icon.setOrigin(0.5, 0.5);

      const nameText = this.add.text(0, -cardHeight / 2 + 180, choice.name, { font: 'bold 28px NeoDGM', color: '#ffffff' });
      nameText.setOrigin(0.5, 0.5);

      const descText = this.add.text(0, -cardHeight / 2 + 230, choice.description, { font: '22px NeoDGM', color: '#3498db' });
      descText.setOrigin(0.5, 0.5);

      // Selection button: prefer ui_btn_2, fall back to graphics
      let lvlSelectBtnImage: Phaser.GameObjects.Image | undefined;
      const btnBg = this.add.graphics();
      if (this.textures.exists('ui_btn_2')) {
        lvlSelectBtnImage = this.add.image(0, cardHeight / 2 - 55, 'ui_btn_2');
        lvlSelectBtnImage.setDisplaySize(140, 45);
      } else {
        btnBg.fillStyle(0x27ae60, 1);
        btnBg.fillRoundedRect(-80, cardHeight / 2 - 80, 160, 50, 10);
      }

      const btnText = this.add.text(0, cardHeight / 2 - 55, 'SELECT', { font: 'bold 24px NeoDGM', color: '#1a1a2e' });
      btnText.setOrigin(0.5, 0.5);

      const lvlContainerItems: Phaser.GameObjects.GameObject[] = [bg, iconBg, icon, nameText, descText, btnBg, btnText];
      if (lvlSelectBtnImage) lvlContainerItems.splice(lvlContainerItems.length - 1, 0, lvlSelectBtnImage);
      container.add(lvlContainerItems);

      // Interactive hit area
      const hitArea = this.add.rectangle(x, cardY, cardWidth, cardHeight);
      hitArea.setDepth(503);
      hitArea.setInteractive({ useHandCursor: true });
      hitArea.setName(`levelUpChoiceHit${index}`);

      hitArea.on('pointerover', () => {
        if (cardBgImage) {
          cardBgImage.setTint(0xffd700);
        } else {
          bg.clear();
          bg.fillStyle(0x34495e, 1);
          bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
          bg.lineStyle(4, 0xffd700, 1);
          bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        }
        container.setScale(1.02);
      });

      hitArea.on('pointerout', () => {
        if (cardBgImage) {
          cardBgImage.clearTint();
        } else {
          bg.clear();
          bg.fillStyle(0x2c3e50, 1);
          bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
          bg.lineStyle(3, 0x7f8c8d, 1);
          bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        }
        container.setScale(1);
      });

      hitArea.on('pointerup', () => {
        this.selectStatUpgrade(choice, level, isMilestone);
      });
    });
  }

  private selectStatUpgrade(upgrade: StatUpgrade, level: number, isMilestone: boolean): void {
    // Apply upgrade via domain
    const hero = this.gameController.getHero();
    if (upgrade.stat === 'gateHp') {
      this.gameController.getGate().addMaxHp(upgrade.value);
    } else if (upgrade.stat !== 'xpGain') {
      hero.applyStat(upgrade.stat, upgrade.value, upgrade.isPercent);
    }

    // Close level up modal
    this.closeLevelUpModal();

    // If milestone, show augment selection (keep paused)
    if (isMilestone) {
      this.showAugmentModal(level);
    } else {
      this.isPaused = false;
    }
  }

  private closeLevelUpModal(): void {
    ['levelUpOverlay', 'levelUpTitle', 'levelUpSubtitle'].forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });

    for (let i = 0; i < 3; i++) {
      const choice = this.children.getByName(`levelUpChoice${i}`);
      const hitArea = this.children.getByName(`levelUpChoiceHit${i}`);
      if (choice) choice.destroy();
      if (hitArea) hitArea.destroy();
    }
  }

  // =============================================
  // AUGMENT SELECTION (from old UIScene)
  // =============================================

  private showAugmentModal(level: number): void {
    this.isPaused = true;

    const probConfig = AUGMENT_CONFIG.probabilities;
    const probs = probConfig[level as keyof typeof probConfig];
    if (!probs) return;

    const choices = this.selectRandomAugments(probs as Record<AugmentTier, number>);
    if (choices.length === 0) return;

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
    );
    overlay.setDepth(500);
    overlay.setName('augmentOverlay');

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, 'Augment Select!', {
      font: 'bold 56px NeoDGM', color: '#e5e4e2', stroke: '#000000', strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);
    title.setDepth(502);
    title.setName('augmentTitle');

    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, `Level ${level} reached - Choose an augment`, {
      font: '24px NeoDGM', color: '#ffffff',
    });
    subtitle.setOrigin(0.5, 0.5);
    subtitle.setDepth(502);
    subtitle.setName('augmentSubtitle');

    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    const tierColors: Record<string, number> = { silver: 0xc0c0c0, gold: 0xffd700, platinum: 0xe5e4e2 };

    choices.forEach((augment: Augment, index: number) => {
      const x = startX + index * (cardWidth + cardSpacing);
      const tierColor = tierColors[augment.tier] || 0xffffff;

      const container = this.add.container(x, cardY);
      container.setDepth(502);
      container.setName(`augmentChoice${index}`);

      // Card background: prefer ui_frame image, fall back to Graphics
      let cardBgImage: Phaser.GameObjects.Image | undefined;
      const bg = this.add.graphics();
      if (this.textures.exists('ui_frame')) {
        cardBgImage = this.add.image(0, 0, 'ui_frame');
        cardBgImage.setDisplaySize(cardWidth, cardHeight);
        container.add(cardBgImage);
      } else {
        bg.fillStyle(0x2c3e50, 1);
        bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        bg.lineStyle(3, tierColor, 1);
        bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
      }

      const tierBadgeBg = this.add.graphics();
      tierBadgeBg.fillStyle(tierColor, 0.3);
      tierBadgeBg.fillRoundedRect(-cardWidth / 2 + 20, -cardHeight / 2 + 20, cardWidth - 40, 50, 12);

      const tierLabel = augment.tier === 'platinum' ? 'PLATINUM' : augment.tier === 'gold' ? 'GOLD' : 'SILVER';
      const tierText = this.add.text(0, -cardHeight / 2 + 45, tierLabel, {
        font: 'bold 24px NeoDGM', color: '#ffffff',
      });
      tierText.setOrigin(0.5, 0.5);

      const iconBg = this.add.graphics();
      iconBg.fillStyle(0x34495e, 1);
      iconBg.fillRoundedRect(-cardWidth / 2 + 20, -cardHeight / 2 + 90, cardWidth - 40, 100, 12);

      const icon = this.add.text(0, -cardHeight / 2 + 140, '⚡', { font: '48px NeoDGM' });
      icon.setOrigin(0.5, 0.5);

      const nameText = this.add.text(0, -cardHeight / 2 + 220, augment.name, {
        font: 'bold 26px NeoDGM', color: '#ffffff',
      });
      nameText.setOrigin(0.5, 0.5);

      const descText = this.add.text(0, -cardHeight / 2 + 280, augment.description, {
        font: '18px NeoDGM', color: '#bdc3c7', wordWrap: { width: cardWidth - 40 }, align: 'center',
      });
      descText.setOrigin(0.5, 0);

      // Selection button: prefer ui_btn_2, fall back to graphics
      let selectBtnImage: Phaser.GameObjects.Image | undefined;
      const btnBg = this.add.graphics();
      if (this.textures.exists('ui_btn_2')) {
        selectBtnImage = this.add.image(0, cardHeight / 2 - 55, 'ui_btn_2');
        selectBtnImage.setDisplaySize(140, 45);
      } else {
        btnBg.fillStyle(tierColor, 0.8);
        btnBg.fillRoundedRect(-80, cardHeight / 2 - 80, 160, 50, 10);
      }

      const btnText = this.add.text(0, cardHeight / 2 - 55, 'SELECT', {
        font: 'bold 24px NeoDGM', color: '#1a1a2e',
      });
      btnText.setOrigin(0.5, 0.5);

      const containerItems: Phaser.GameObjects.GameObject[] = [bg, tierBadgeBg, tierText, iconBg, icon, nameText, descText, btnBg, btnText];
      if (selectBtnImage) containerItems.splice(containerItems.length - 1, 0, selectBtnImage);
      container.add(containerItems);

      const hitArea = this.add.rectangle(x, cardY, cardWidth, cardHeight);
      hitArea.setDepth(503);
      hitArea.setInteractive({ useHandCursor: true });
      hitArea.setName(`augmentChoiceHit${index}`);

      hitArea.on('pointerover', () => {
        if (cardBgImage) {
          cardBgImage.setTint(0xffd700);
        } else {
          bg.clear();
          bg.fillStyle(0x34495e, 1);
          bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
          bg.lineStyle(4, tierColor, 1);
          bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        }
        container.setScale(1.02);
      });

      hitArea.on('pointerout', () => {
        if (cardBgImage) {
          cardBgImage.clearTint();
        } else {
          bg.clear();
          bg.fillStyle(0x2c3e50, 1);
          bg.fillRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
          bg.lineStyle(3, tierColor, 1);
          bg.strokeRoundedRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 16);
        }
        container.setScale(1);
      });

      hitArea.on('pointerup', () => {
        this.selectAugment(augment);
      });
    });
  }

  private selectRandomAugments(probs: Record<AugmentTier, number>): Augment[] {
    const choices: Augment[] = [];
    const existingIds = new Set<string>();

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

      const tierAugments = getAugmentsByTier(tier).filter(a => !existingIds.has(a.id));
      if (tierAugments.length > 0) {
        const augment = tierAugments[Math.floor(Math.random() * tierAugments.length)];
        choices.push(augment as any);
        existingIds.add(augment.id);
      }
    }

    return choices;
  }

  private selectAugment(augment: Augment): void {
    this.gameController.addAugment(augment as any);
    this.closeAugmentModal();
    this.isPaused = false;
  }

  private closeAugmentModal(): void {
    ['augmentOverlay', 'augmentTitle', 'augmentSubtitle'].forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });

    for (let i = 0; i < 3; i++) {
      const choice = this.children.getByName(`augmentChoice${i}`);
      const hitArea = this.children.getByName(`augmentChoiceHit${i}`);
      if (choice) choice.destroy();
      if (hitArea) hitArea.destroy();
    }
  }

  // =============================================
  // SYNC (enemy positions + health bars)
  // =============================================

  private syncEnemies(): void {
    const enemies = this.gameController.getEnemies();
    const enemyMap = new Map(enemies.map(e => [e.id, e]));

    // Update existing sprites or remove stale ones
    for (const [id, sprite] of this.enemySprites) {
      const enemy = enemyMap.get(id);
      if (!enemy || !enemy.isAlive()) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      const pos = enemy.getPosition();
      sprite.x = pos.x;
      sprite.y = pos.y;

      // Update tints for status effects
      if (enemy.isFrozen()) {
        sprite.setTint(0x00ffff);
      } else if (enemy.isSlowed()) {
        sprite.setTint(0x888888);
      } else if (enemy.hasBurn()) {
        sprite.setTint(0xff6600);
      }

      // Update health bar
      this.updateEnemyHealthBar(id, enemy.getHp(), enemy.getMaxHp(), pos.x, pos.y, enemy.isElite);
    }

    // Create sprites for newly appeared enemies (from splits etc.)
    for (const enemy of enemies) {
      if (!this.enemySprites.has(enemy.id) && enemy.isAlive()) {
        const pos = enemy.getPosition();
        this.onEnemySpawned({
          enemyId: enemy.id,
          enemyType: enemy.type,
          isElite: enemy.isElite,
          x: pos.x,
          y: pos.y,
        });
      }
    }
  }

  private updateEnemyHealthBar(id: string, hp: number, maxHp: number, x: number, y: number, isElite: boolean): void {
    const bar = this.enemyHealthBars.get(id);
    if (!bar) return;

    bar.clear();
    const barWidth = 40;
    const barHeight = 5;
    const bx = x - barWidth / 2;
    const sprite = this.enemySprites.get(id);
    const spriteHeight = sprite ? sprite.displayHeight : 35;
    const by = y - spriteHeight * 0.75 - 5; // above sprite head (origin 0.75)

    bar.fillStyle(0x333333, 0.8);
    bar.fillRect(bx, by, barWidth, barHeight);

    const ratio = Math.max(0, hp / maxHp);
    bar.fillStyle(isElite ? COLORS.ELITE_TINT : 0x00ff00, 1);
    bar.fillRect(bx, by, barWidth * ratio, barHeight);
  }

  private syncHero(): void {
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;
    // If not animating, snap position
    if (!this.isMovingLane && Math.abs(this.heroSprite.y - targetY) > 1) {
      this.heroSprite.y = targetY;
    }
  }

  // =============================================
  // HUD (from old UIScene, built inline)
  // =============================================

  private createHUD(): void {
    const barY = LAYOUT.BOTTOM_UI_START_Y;
    const barHeight = LAYOUT.BOTTOM_UI_HEIGHT;

    // Bottom bar background - solid fill, high depth to cover game elements
    this.bottomBar = this.add.graphics();
    this.bottomBar.fillStyle(0x1a1a2e, 1);
    this.bottomBar.fillRect(0, barY, GAME_CONFIG.WIDTH, barHeight);
    this.bottomBar.lineStyle(2, 0x444466, 1);
    this.bottomBar.lineBetween(0, barY, GAME_CONFIG.WIDTH, barY);
    this.bottomBar.setDepth(100);

    // Left section: HP bar + XP bar
    const leftPadding = 20;
    const barStartY = barY + 15;

    // HP Bar
    const hpBarWidth = 200;
    const hpBarHeight = 18;
    this.heroHpBarGraphics = this.add.graphics().setDepth(102);
    if (this.textures.exists('ui_bar_bg') && this.textures.exists('ui_bar_fill_green')) {
      const hpBg = this.add.image(leftPadding + hpBarWidth / 2, barStartY + hpBarHeight / 2, 'ui_bar_bg');
      hpBg.setDisplaySize(hpBarWidth, hpBarHeight).setOrigin(0.5, 0.5).setDepth(102).setName('hpBarBg');
      const hpFill = this.add.image(leftPadding, barStartY, 'ui_bar_fill_green');
      hpFill.setDisplaySize(hpBarWidth, hpBarHeight).setOrigin(0, 0).setDepth(102).setName('hpBarFill');
    }
    const hpLabel = this.add.text(leftPadding + 5, barStartY + 2, 'HP', {
      font: 'bold 12px NeoDGM', color: '#ffffff',
    });
    hpLabel.setDepth(103);

    // XP Bar
    const xpBarY = barStartY + 30;
    const xpBarWidth = 200;
    const xpBarHeight = 18;
    this.xpBarGraphics = this.add.graphics().setDepth(102);
    if (this.textures.exists('ui_bar_bg') && this.textures.exists('ui_bar_fill_blue')) {
      const xpBg = this.add.image(leftPadding + xpBarWidth / 2, xpBarY + xpBarHeight / 2, 'ui_bar_bg');
      xpBg.setDisplaySize(xpBarWidth, xpBarHeight).setOrigin(0.5, 0.5).setDepth(102).setName('xpBarBg');
      const xpFill = this.add.image(leftPadding, xpBarY, 'ui_bar_fill_blue');
      xpFill.setDisplaySize(xpBarWidth, xpBarHeight).setOrigin(0, 0).setDepth(102).setName('xpBarFill');
    }
    const xpLabel = this.add.text(leftPadding + 5, xpBarY + 2, 'XP', {
      font: 'bold 12px NeoDGM', color: '#ffffff',
    });
    xpLabel.setDepth(103);

    // Separator after bars
    const separator1 = this.add.graphics();
    separator1.lineStyle(2, 0x444444, 1);
    separator1.lineBetween(250, barY + 10, 250, barY + barHeight - 10);
    separator1.setDepth(101);

    // Center section: Skill buttons
    this.createSkillButtons();

    // Separator after skills
    const separator2 = this.add.graphics();
    separator2.lineStyle(2, 0x444444, 1);
    separator2.lineBetween(GAME_CONFIG.WIDTH - 300, barY + 10, GAME_CONFIG.WIDTH - 300, barY + barHeight - 10);
    separator2.setDepth(101);

    // Right section: Level, Score, Time, Wave
    const rightX = GAME_CONFIG.WIDTH - 280;

    // Time (top of UI area)
    const padding = 20;
    const topY = 30;

    this.hudTexts = {
      time: this.add.text(padding, topY, '00:00', {
        font: 'bold 28px NeoDGM', color: '#ffffff',
      }).setDepth(100),
      level: this.add.text(rightX, barY + 20, 'Lv. 1', {
        font: 'bold 24px NeoDGM', color: '#ffd700',
      }).setDepth(103),
      score: this.add.text(rightX, barY + 50, 'Score: 0', {
        font: '20px NeoDGM', color: '#ffffff',
      }).setDepth(103),
      kills: this.add.text(rightX + 180, barY + 20, 'Kills: 0', {
        font: '16px NeoDGM', color: '#aaaaaa',
      }).setDepth(103),
    };

    // Gate HP bar (graphics created but managed via separate hpBarFill image)
    this.add.graphics().setDepth(100);

    // Augment slot indicators (Fix 7)
    const slotStartX = GAME_CONFIG.WIDTH / 2 - 60;
    const slotY = LAYOUT.BOTTOM_UI_START_Y - 25;
    const useSlotImage = this.textures.exists('ui_slot_1a');
    for (let i = 0; i < 5; i++) {
      if (useSlotImage) {
        // Place a background slot image (always visible as empty slot)
        const slotImg = this.add.image(slotStartX + i * 28 + 12, slotY + 12, 'ui_slot_1a');
        slotImg.setDisplaySize(24, 24).setDepth(100).setAlpha(0.5);
      }
      const slot = this.add.graphics().setDepth(101);
      if (!useSlotImage) {
        slot.fillStyle(0x333333, 0.6);
        slot.fillRect(slotStartX + i * 28, slotY, 24, 24);
        slot.lineStyle(1, 0x666666);
        slot.strokeRect(slotStartX + i * 28, slotY, 24, 24);
      }
      this.augmentSlotGraphics.push(slot);
    }
  }

  private createSkillButtons(): void {
    const skillKeys: SkillKey[] = ['Q', 'W', 'E', 'R'];
    const heroType = this.gameController.getHeroType();

    const buttonSize = 60;
    const spacing = 15;
    const totalWidth = skillKeys.length * buttonSize + (skillKeys.length - 1) * spacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + buttonSize / 2;
    const y = LAYOUT.BOTTOM_UI_START_Y + LAYOUT.BOTTOM_UI_HEIGHT / 2;

    skillKeys.forEach((key, index) => {
      const x = startX + index * (buttonSize + spacing);
      const skill = getSkill(heroType, key);

      const container = this.add.container(x, y);
      container.setDepth(103);

      // Background button — prefer ui_btn_2 (blue), fall back to old button
      const bgTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2'
        : (this.textures.exists('btn_blue_square') ? 'btn_blue_square' : '__DEFAULT');
      const bg = this.add.image(0, 0, bgTexture);
      bg.setDisplaySize(70, 60);
      bg.setInteractive({ useHandCursor: true });

      // Skill icon
      const iconKeys: Record<SkillKey, string> = { Q: 'icon_01', W: 'icon_02', E: 'icon_03', R: 'icon_01' };
      let icon: Phaser.GameObjects.Image | undefined;
      if (this.textures.exists(iconKeys[key])) {
        icon = this.add.image(0, -5, iconKeys[key]);
        icon.setScale(0.5);
      }

      // Key label (Q/W/E/R) - top of button
      const keyLabel = this.add.text(0, -18, key, {
        font: 'bold 14px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 3,
      });
      keyLabel.setOrigin(0.5, 0.5);

      // Skill name - bottom of button
      const nameLabel = this.add.text(0, 20, skill.name.substring(0, 2), {
        font: 'bold 9px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      });
      nameLabel.setOrigin(0.5, 0.5);

      // Cooldown overlay
      const cooldownOverlay = this.add.graphics();

      // Cooldown text - center
      const cooldownText = this.add.text(0, 0, '', {
        font: 'bold 16px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
      });
      cooldownText.setOrigin(0.5, 0.5);
      cooldownText.setVisible(false);

      const items: Phaser.GameObjects.GameObject[] = [bg, keyLabel, nameLabel, cooldownOverlay, cooldownText];
      if (icon) items.splice(1, 0, icon);
      container.add(items);

      const button: SkillButton = {
        key,
        container,
        background: bg,
        cooldownOverlay,
        cooldownText,
        keyLabel,
      };

      // Touch handler
      bg.on('pointerdown', () => {
        if (this.textures.exists('ui_btn_4')) {
          bg.setTexture('ui_btn_4');
        } else if (this.textures.exists('btn_blue_square_pressed')) {
          bg.setTexture('btn_blue_square_pressed');
        }
        this.tryUseSkill(key);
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

      this.skillButtons.push(button);
    });
  }

  private createLaneControls(): void {
    const x = GAME_CONFIG.WIDTH - 80;

    // Up button
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 - 80, '▲', () => this.moveHeroUp());
    // Down button
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 + 80, '▼', () => this.moveHeroDown());

    // Lane indicators removed (no blue rectangles)
  }

  private createLaneButton(x: number, y: number, symbol: string, onClick: () => void): void {
    const container = this.add.container(x, y);
    container.setDepth(100);

    const isDown = symbol === '▼';
    const useArrow = this.textures.exists('ui_btn_arrow');

    let bg: Phaser.GameObjects.Image;
    if (useArrow) {
      bg = this.add.image(0, 0, 'ui_btn_arrow');
      bg.setDisplaySize(60, 60);
      // Rotate arrow: -90 for UP, +90 for DOWN
      bg.setAngle(isDown ? 90 : -90);
    } else {
      const fallbackTexture = this.textures.exists('btn_blue_square') ? 'btn_blue_square' : '__DEFAULT';
      bg = this.add.image(0, 0, fallbackTexture);
      bg.setScale(1.4);
    }
    bg.setInteractive({ useHandCursor: true });

    const items: Phaser.GameObjects.GameObject[] = [bg];

    // Only show text label when not using the arrow image asset
    if (!useArrow) {
      const text = this.add.text(0, 0, symbol, {
        font: 'bold 28px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      });
      text.setOrigin(0.5, 0.5);
      items.push(text);
    }

    container.add(items);

    bg.on('pointerdown', () => {
      bg.setAlpha(0.7);
    });

    bg.on('pointerup', () => {
      bg.setAlpha(1);
      onClick();
    });

    bg.on('pointerout', () => {
      bg.setAlpha(1);
    });
  }

  private updateLaneIndicators(): void {
    // Blue lane indicator rectangles removed
  }

  private updateHUD(): void {
    const ctrl = this.gameController;
    const elapsed = ctrl.getElapsedMs();
    const min = Math.floor(elapsed / 60000);
    const sec = Math.floor((elapsed % 60000) / 1000);

    this.hudTexts.time.setText(`${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`);
    this.hudTexts.level.setText(`Lv. ${ctrl.getLevel()}`);
    this.hudTexts.score.setText(`Score: ${ctrl.getScore().toLocaleString()}`);

    // Cycle/Phase (console only)
    const cycle = Math.floor(elapsed / 120000) + 1;
    const phase = Math.floor((elapsed % 120000) / 20000) + 1;

    // Kill count (Fix 9: use totalKills instead of live enemy count)
    this.hudTexts.kills.setText(`Kills: ${this.totalKills}`);

    // HP bar
    {
      const hero = ctrl.getHero();
      const hpRatio = Math.max(0, Math.min(1, hero.getStats().hp / hero.getStats().maxHp));
      const hpBarX = 20;
      const hpBarY = LAYOUT.BOTTOM_UI_START_Y + 15;
      const barWidth = 200;
      const barHeight = 18;
      if (this.textures.exists('ui_bar_fill_green')) {
        // Image-based bar: update via object reference set in createHUD
        const hpBgImg = this.children.getByName('hpBarBg') as Phaser.GameObjects.Image | null;
        const hpFillImg = this.children.getByName('hpBarFill') as Phaser.GameObjects.Image | null;
        if (hpFillImg) {
          hpFillImg.setCrop(0, 0, hpFillImg.width * hpRatio, hpFillImg.height);
        }
        void hpBgImg; // used for presence only
        this.heroHpBarGraphics.clear();
      } else {
        this.heroHpBarGraphics.clear();
        this.heroHpBarGraphics.fillStyle(0x333333, 0.8);
        this.heroHpBarGraphics.fillRect(hpBarX, hpBarY, barWidth, barHeight);
        this.heroHpBarGraphics.fillStyle(0x2ecc71, 1);
        this.heroHpBarGraphics.fillRect(hpBarX, hpBarY, barWidth * hpRatio, barHeight);
      }
    }

    // XP bar
    {
      const xp = ctrl.getXP();
      const xpToNext = ctrl.getXPToNext();
      const xpRatio = Math.min(1, xp / xpToNext);
      const xpBarX = 20;
      const xpBarY = LAYOUT.BOTTOM_UI_START_Y + 45;
      const barWidth = 200;
      const barHeight = 18;
      if (this.textures.exists('ui_bar_fill_blue')) {
        const xpFillImg = this.children.getByName('xpBarFill') as Phaser.GameObjects.Image | null;
        if (xpFillImg) {
          xpFillImg.setCrop(0, 0, xpFillImg.width * xpRatio, xpFillImg.height);
        }
        this.xpBarGraphics.clear();
      } else {
        this.xpBarGraphics.clear();
        this.xpBarGraphics.fillStyle(0x333333, 0.8);
        this.xpBarGraphics.fillRect(xpBarX, xpBarY, barWidth, barHeight);
        this.xpBarGraphics.fillStyle(0x3498db, 1);
        this.xpBarGraphics.fillRect(xpBarX, xpBarY, barWidth * xpRatio, barHeight);
      }
    }

    // Skill cooldowns
    const hero = ctrl.getHero();
    for (const button of this.skillButtons) {
      const cd = hero.getCooldown(button.key);
      if (cd > 0) {
        button.cooldownText.setText(Math.ceil(cd / 1000).toString());
        button.cooldownText.setVisible(true);
        // Switch to gray (disabled) variant when on cooldown
        if (this.textures.exists('ui_btn_4')) {
          button.background.setTexture('ui_btn_4');
          button.background.clearTint();
        } else {
          button.background.setTint(0x666666);
        }

        // Radial cooldown overlay
        const skills = getSkillsForHero(ctrl.getHeroType());
        const skill = skills[button.key];
        const totalCd = skill ? skill.cooldown * ctrl.getCooldownMultiplier() : 10000;
        const percent = cd / totalCd;
        button.cooldownOverlay.clear();
        button.cooldownOverlay.fillStyle(0x000000, 0.6);
        button.cooldownOverlay.slice(0, 0, 40, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + 360 * percent), true);
        button.cooldownOverlay.fillPath();
      } else {
        button.cooldownText.setVisible(false);
        // Restore blue (ready) variant
        if (this.textures.exists('ui_btn_2')) {
          button.background.setTexture('ui_btn_2');
          button.background.clearTint();
        } else {
          button.background.clearTint();
        }
        button.cooldownOverlay.clear();
      }
    }

    // R skill lock state (Fix 8)
    const rButton = this.skillButtons.find(b => b.key === 'R');
    if (rButton) {
      if (ctrl.getLevel() < 6) {
        if (this.textures.exists('ui_btn_4')) {
          rButton.background.setTexture('ui_btn_4');
          rButton.background.clearTint();
        } else {
          rButton.background.setTint(0x444444);
        }
        if (!this.rSkillLockText) {
          const rPos = rButton.container;
          this.rSkillLockText = this.add.text(rPos.x, rPos.y + 12, 'Lv.6', {
            fontSize: '10px', color: '#ff6666',
          }).setOrigin(0.5).setDepth(104);
        }
      } else if (this.rSkillLockText) {
        this.rSkillLockText.destroy();
        this.rSkillLockText = null;
      }
    }

    // Augment slot display (Fix 7)
    const augments = ctrl.getAugmentService().getAugments();
    const slotStartX = GAME_CONFIG.WIDTH / 2 - 60;
    const slotY = LAYOUT.BOTTOM_UI_START_Y - 25;
    const tierColors: Record<string, number> = { silver: 0xc0c0c0, gold: 0xffd700, platinum: 0x00ffff };
    for (let i = 0; i < 5; i++) {
      const slot = this.augmentSlotGraphics[i];
      if (!slot) continue;
      slot.clear();
      if (i < augments.length) {
        const color = tierColors[augments[i].tier] || 0x333333;
        slot.fillStyle(color, 0.8);
      } else {
        slot.fillStyle(0x333333, 0.4);
      }
      slot.fillRect(slotStartX + i * 28, slotY, 24, 24);
      slot.lineStyle(1, 0x666666);
      slot.strokeRect(slotStartX + i * 28, slotY, 24, 24);
    }

    // Phase tracking (console only)
    if (phase !== this.lastPhase || cycle !== this.lastCycle) {
      if (this.lastPhase !== 0) {
        console.log(`[Cycle ${cycle} Phase ${phase}]`);
      }
      this.lastPhase = phase;
      this.lastCycle = cycle;
    }

    // Breakthrough announcement (Fix 11)
    if (ctrl.getElapsedMs() > 600000 && !this.breakthroughShown) {
      this.breakthroughShown = true;
      this.showBreakthroughAnnouncement();
    }

    // Lane indicators
    this.updateLaneIndicators();
  }

  // =============================================
  // PAUSE (Fix 3)
  // =============================================

  private createPauseButton(): void {
    const btn = this.add.text(GAME_CONFIG.WIDTH - 50, 15, '⏸', {
      fontSize: '28px', color: '#ffffff',
    }).setDepth(200).setInteractive({ useHandCursor: true });

    btn.on('pointerdown', () => this.showPauseModal());
  }

  private createStatsButton(): void {
    const btn = this.add.text(GAME_CONFIG.WIDTH - 90, 15, '\ud83d\udcca', {
      fontSize: '24px', color: '#ffffff',
    }).setDepth(200).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => this.showStatsModal());
  }

  private showStatsModal(): void {
    this.isPaused = true;

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      400, 500, 0x000000, 0.85,
    ).setDepth(300);

    const hero = this.gameController.getHero();
    const stats = hero.getStats();
    const augments = this.gameController.getAugmentService().getAugments();

    const lines = [
      `${this.gameController.getHeroType() === 'knight' ? '\uae30\uc0ac' : '\uad81\uc218'} Lv.${this.gameController.getLevel()}`,
      '',
      `ATK: ${stats.atk.toFixed(1)}`,
      `ATK Speed: ${stats.atkSpeed.toFixed(2)}`,
      `Crit: ${(stats.critChance * 100).toFixed(0)}% / ${(stats.critDamage * 100).toFixed(0)}%`,
      `DEF: ${stats.def}`,
      `Range: ${stats.range}px`,
      `HP: ${stats.hp}/${stats.maxHp}`,
      '',
      `\uc99d\uac15 (${augments.length}/5):`,
      ...augments.map(a => `  [${a.tier}] ${a.name}`),
    ];

    const text = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 200, lines.join('\n'), {
      fontSize: '16px', color: '#ffffff', lineSpacing: 8, align: 'center',
    }).setOrigin(0.5, 0).setDepth(301);

    const closeBtn = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 220, '\ub2eb\uae30', {
      fontSize: '20px', color: '#ffff00', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(301).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      overlay.destroy();
      text.destroy();
      closeBtn.destroy();
      this.isPaused = false;
    });
  }

  private showPauseModal(): void {
    if (this.isPaused) return;
    this.isPaused = true;
    audioManager.pauseBGM();

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.7,
    ).setDepth(600);
    this.pauseModalElements.push(overlay);

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 80, 'PAUSED', {
      font: 'bold 48px NeoDGM', color: '#ffffff',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(601);
    this.pauseModalElements.push(title);

    // Resume button - green (ui_btn_3)
    const resumeBtnTexture = this.textures.exists('ui_btn_3') ? 'ui_btn_3' : null;
    if (resumeBtnTexture) {
      const resumeBgImg = this.add.image(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 15, resumeBtnTexture);
      resumeBgImg.setDisplaySize(200, 50).setDepth(601).setInteractive({ useHandCursor: true });
      resumeBgImg.on('pointerdown', () => this.resumeGame());
      this.pauseModalElements.push(resumeBgImg);
    } else {
      const resumeBg = this.add.graphics().setDepth(601);
      resumeBg.fillStyle(0x27ae60, 1);
      resumeBg.fillRoundedRect(GAME_CONFIG.WIDTH / 2 - 100, GAME_CONFIG.HEIGHT / 2 - 10, 200, 50, 10);
      this.pauseModalElements.push(resumeBg);
    }

    const resumeBtn = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 15, 'RESUME', {
      font: 'bold 24px NeoDGM', color: '#1a1a2e',
    }).setOrigin(0.5).setDepth(602).setInteractive({ useHandCursor: true });
    resumeBtn.on('pointerdown', () => this.resumeGame());
    this.pauseModalElements.push(resumeBtn);

    // Menu button - orange (ui_btn_1)
    const menuBtnTexture = this.textures.exists('ui_btn_1') ? 'ui_btn_1' : null;
    if (menuBtnTexture) {
      const menuBgImg = this.add.image(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 85, menuBtnTexture);
      menuBgImg.setDisplaySize(200, 50).setDepth(601).setInteractive({ useHandCursor: true });
      menuBgImg.on('pointerdown', () => {
        audioManager.stopAll();
        this.scene.start('MenuScene');
      });
      this.pauseModalElements.push(menuBgImg);
    } else {
      const menuBg = this.add.graphics().setDepth(601);
      menuBg.fillStyle(0xe74c3c, 1);
      menuBg.fillRoundedRect(GAME_CONFIG.WIDTH / 2 - 100, GAME_CONFIG.HEIGHT / 2 + 60, 200, 50, 10);
      this.pauseModalElements.push(menuBg);
    }

    const menuBtn = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 85, 'MENU', {
      font: 'bold 24px NeoDGM', color: '#1a1a2e',
    }).setOrigin(0.5).setDepth(602).setInteractive({ useHandCursor: true });
    menuBtn.on('pointerdown', () => {
      audioManager.stopAll();
      this.scene.start('MenuScene');
    });
    this.pauseModalElements.push(menuBtn);
  }

  private resumeGame(): void {
    this.pauseModalElements.forEach(el => el.destroy());
    this.pauseModalElements = [];
    this.isPaused = false;
    audioManager.resumeBGM();
  }

  // =============================================
  // ANNOUNCEMENTS (Fix 10, 11)
  // =============================================

  private showBreakthroughAnnouncement(): void {
    const text = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 80, 'BREAKTHROUGH!', {
      font: 'bold 56px NeoDGM', color: '#ffd700',
      stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(300).setAlpha(0);

    const sub = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 30, '10분 돌파! 난이도가 급격히 상승합니다!', {
      font: '24px NeoDGM', color: '#ffffff',
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(300).setAlpha(0);

    this.tweens.add({
      targets: [text, sub],
      alpha: 1,
      scale: { from: 0.5, to: 1.2 },
      duration: 500,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: [text, sub],
          alpha: 0,
          duration: 1000,
          delay: 2000,
          onComplete: () => { text.destroy(); sub.destroy(); },
        });
      },
    });
  }

  // =============================================
  // CLEANUP
  // =============================================

  shutdown(): void {
    this.enemySprites.forEach(s => s.destroy());
    this.enemySprites.clear();
    this.enemyHealthBars.forEach(h => h.destroy());
    this.enemyHealthBars.clear();
  }
}
