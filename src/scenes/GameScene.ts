// Game Scene - Main gameplay with Lane System

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, ENEMY_STATS, LANES, LANE_ORDER, LANE_DIVIDER_Y, SKILL_DATA, DIFFICULTY_SCALING, PROJECTILE_CONFIG, WAVE_CONFIG, LAYOUT } from '../config/Constants';
import { eventManager } from '../managers/EventManager';
import { gameState } from '../managers/GameStateManager';
import type { EnemyType, Lane } from '../types/GameTypes';

interface EnemySprite extends Phaser.GameObjects.Sprite {
  enemyType: EnemyType;
  lane: Lane;
  hp: number;
  maxHp: number;
  speed: number;
  baseSpeed: number; // Store original speed for slow effect
  atk: number;
  attackRange: number;
  isElite: boolean;
  isAttacking: boolean;
  lastAttackTime: number;
  healthBar: Phaser.GameObjects.Graphics;
  isFrozen: boolean;
  freezeEndTime: number;
  isSlowed: boolean;
  slowEndTime: number;
}

export default class GameScene extends Phaser.Scene {
  // Core game objects
  private hero!: Phaser.GameObjects.Sprite;
  private wall!: Phaser.GameObjects.Graphics;
  private wallX!: number;

  // Lane visuals
  private laneGraphics!: Phaser.GameObjects.Graphics;

  // Enemy group with pooling
  private enemies!: Phaser.Physics.Arcade.Group;

  // Hero state
  private currentLane: Lane = 'mid';
  private isMovingLane: boolean = false;

  // Combat
  private lastAttackTime: number = 0;

  // Spawning
  private spawnTimer: number = 0;
  private baseSpawnInterval: number = 1500;

  // Wave system
  private waveTimer: number = 0;

  // Input handled via event listeners in setupInput()

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    // Reset state
    gameState.reset();
    this.currentLane = 'mid';

    // Create background
    this.createBackground();

    // Draw lane dividers
    this.createLaneVisuals();

    // Create wall (full left side)
    this.createWall();

    // Create hero
    this.createHero();

    // Create enemy pool
    this.createEnemyPool();

    // Setup input (keyboard + touch)
    this.setupInput();

    // Setup visibility change handler
    this.setupVisibilityHandler();

    // Setup event listeners
    this.setupEventListeners();

    // Initialize wave
    this.waveTimer = 0;

    // Start game
    eventManager.emit('game:started', { timestamp: Date.now() });
    eventManager.emit('wave:started', { wave: 1 });
  }

  private createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI Area (top 30%) - dark sky/background
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    // Add gradient effect to UI area
    bg.fillStyle(0x16213e, 0.8);
    bg.fillRect(0, LAYOUT.UI_AREA_PX - 40, GAME_CONFIG.WIDTH, 40);

    // Game Area (bottom 70%) - grass-like background for each lane
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d]; // Green shades for each lane

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Add subtle grass texture pattern in game area
    bg.lineStyle(1, 0x2d5a2d, 0.3);
    for (let i = 0; i < GAME_CONFIG.WIDTH; i += 40) {
      for (let j = gameStartY + 20; j < GAME_CONFIG.HEIGHT - 20; j += 30) {
        const offset = (j % 60 === 0) ? 20 : 0;
        bg.lineBetween(i + offset, j, i + offset + 15, j - 8);
        bg.lineBetween(i + offset, j, i + offset + 10, j - 12);
      }
    }

    // Divider line between UI and game area
    bg.lineStyle(3, 0x444466, 0.8);
    bg.lineBetween(0, gameStartY, GAME_CONFIG.WIDTH, gameStartY);

    // Add decorative elements
    this.createDecorations();
  }

  private createDecorations(): void {
    // === UI Area (top 30%) - Clouds and distant background ===
    this.createClouds();

    // === Game Area Background - Houses, Trees, Rocks ===
    this.createBackgroundBuildings();
    this.createTrees();
    this.createRocks();
  }

  private createClouds(): void {
    // Place clouds in UI area (top 30%)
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
        cloud.setDepth(5); // Above background

        // Slow floating animation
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
    // Place houses ONLY in UI area (top 30%) - not in lanes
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
        house.setDepth(2); // Above background, below clouds
        house.setOrigin(0.5, 1); // Bottom center origin
      }
    });
  }

  private createTrees(): void {
    if (!this.textures.exists('bushes')) return;

    // Trees/bushes placed ONLY in UI area (along bottom edge of UI area)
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
    // Scatter rocks in lanes (no transparency)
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
        rock.setDepth(0); // Behind enemies but above background
        rock.setOrigin(0.5, 1);
      }
    });
  }

  private createLaneVisuals(): void {
    this.laneGraphics = this.add.graphics();
    this.laneGraphics.setDepth(0);

    // Draw lane divider lines (within game area)
    this.laneGraphics.lineStyle(2, 0x444466, 0.6);
    LANE_DIVIDER_Y.forEach((y) => {
      this.laneGraphics.lineBetween(0, y, GAME_CONFIG.WIDTH, y);
    });

    // Lane labels (subtle, on right side)
    const laneNames = ['TOP', 'MID', 'BOT'];
    LANE_ORDER.forEach((lane, index) => {
      const y = LANES[lane].y;
      const label = this.add.text(GAME_CONFIG.WIDTH - 50, y, laneNames[index], {
        font: 'bold 14px Arial',
        color: '#888888',
      });
      label.setOrigin(0.5, 0.5);
      label.setAlpha(0.6);
    });
  }

  private createWall(): void {
    this.wallX = GAME_CONFIG.WIDTH * 0.08; // Move wall further right for better visibility

    this.wall = this.add.graphics();
    this.wall.setDepth(1);

    // Add floor tiles for hero area
    this.createFloorTiles();

    // Add tower sprites for wall (same tower for all positions) - 1.5x bigger
    if (this.textures.exists('tower')) {
      // Tower at each lane (within game area)
      LANE_ORDER.forEach((lane) => {
        const y = LANES[lane].y;
        const tower = this.add.sprite(this.wallX + 50, y, 'tower');
        tower.setScale(0.525); // 0.35 * 1.5
        tower.setDepth(3);
        tower.setOrigin(0.5, 0.5);
      });
    }

    this.drawWall();
  }

  private createFloorTiles(): void {
    // Use floor tiles if available
    if (!this.textures.exists('floor_tiles')) return;

    const tileSize = 64;
    const heroAreaWidth = this.wallX + 60;
    const startY = LAYOUT.GAME_AREA_START_Y;
    const endY = GAME_CONFIG.HEIGHT;

    // Grass tile index (typically index 0 or center tile)
    const grassTileIndex = 0; // First tile is usually grass

    for (let x = 0; x < heroAreaWidth; x += tileSize) {
      for (let y = startY; y < endY; y += tileSize) {
        const tile = this.add.sprite(x + tileSize / 2, y + tileSize / 2, 'floor_tiles', grassTileIndex);
        tile.setDepth(0);
        tile.setScale(1);
      }
    }
  }

  private drawWall(): void {
    this.wall.clear();

    const gate = gameState.getGate();
    const healthPercent = gate.hp / gate.maxHp;
    const gameStartY = LAYOUT.GAME_AREA_START_Y;

    // Subtle wall zone indicator (semi-transparent) - only in game area
    this.wall.fillStyle(0x2a1a0a, 0.4);
    this.wall.fillRect(0, gameStartY, this.wallX + 60, LAYOUT.GAME_AREA_PX);

    // Health bar at the TOP (UI area)
    const barWidth = 200;
    const barHeight = 16;
    const barX = 10;
    const barY = 10;

    // Background
    this.wall.fillStyle(0x333333, 0.9);
    this.wall.fillRect(barX, barY, barWidth, barHeight);

    // Health fill
    const healthColor = healthPercent > 0.5 ? 0x4CAF50 : healthPercent > 0.25 ? 0xFFC107 : 0xF44336;
    this.wall.fillStyle(healthColor, 1);
    this.wall.fillRect(barX, barY, barWidth * healthPercent, barHeight);

    // Border
    this.wall.lineStyle(2, 0xffffff, 0.6);
    this.wall.strokeRect(barX, barY, barWidth, barHeight);

    // HP text (next to bar)
    const hpText = `GATE: ${Math.ceil(gate.hp)} / ${gate.maxHp}`;
    const existingText = this.children.getByName('wallHpText') as Phaser.GameObjects.Text;
    if (existingText) {
      existingText.setText(hpText);
    } else {
      const text = this.add.text(barX + barWidth + 10, barY + barHeight / 2, hpText, {
        font: 'bold 14px Arial',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2,
      });
      text.setOrigin(0, 0.5);
      text.setName('wallHpText');
      text.setDepth(10);
    }
  }

  private createHero(): void {
    // Position hero BEHIND the wall (to the left)
    const x = this.wallX - 30;
    const y = LANES[this.currentLane].y;

    // Use animated sprite if available, fallback to placeholder
    const textureKey = this.textures.exists('hero_idle') ? 'hero_idle' : 'hero';
    this.hero = this.add.sprite(x, y, textureKey);
    this.hero.setDepth(5);

    // Scale down the 192x192 sprites to fit game (0.5 * 1.5 = 0.75)
    if (this.textures.exists('hero_idle')) {
      this.hero.setScale(0.75);
      // Hero sprite faces left by default, so NO flip needed (enemies come from right, hero looks right at them)
      // The sprite sheet has hero facing left, so we DON'T flip
      // Play idle animation
      if (this.anims.exists('hero_idle')) {
        this.hero.play('hero_idle');
      }
    }

    // Hero indicator (shows which lane)
    this.updateHeroPosition();
  }

  private updateHeroPosition(): void {
    const targetY = LANES[this.currentLane].y;
    const targetX = this.wallX - 30; // Keep hero behind wall

    if (this.isMovingLane) {
      // Animate to new lane
      this.tweens.add({
        targets: this.hero,
        y: targetY,
        duration: 150,
        ease: 'Power2',
        onComplete: () => {
          this.isMovingLane = false;
        },
      });
    } else {
      this.hero.y = targetY;
    }
    this.hero.x = targetX;

    gameState.setHeroLane(this.currentLane);
  }

  private createEnemyPool(): void {
    this.enemies = this.physics.add.group({
      classType: Phaser.GameObjects.Sprite,
      maxSize: 100,
      runChildUpdate: false,
    });
  }

  private setupInput(): void {
    // Keyboard - using keydown events for lane movement
    if (this.input.keyboard) {
      this.input.keyboard.on('keydown-UP', () => this.moveHeroUp());
      this.input.keyboard.on('keydown-DOWN', () => this.moveHeroDown());
      this.input.keyboard.on('keydown-W', () => this.moveHeroUp());
      this.input.keyboard.on('keydown-S', () => this.moveHeroDown());
    }

    // Touch - swipe up/down or tap on lane
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.handleTouch(pointer);
    });
  }

  private handleTouch(pointer: Phaser.Input.Pointer): void {
    // Ignore if touching skill buttons area (bottom 120px)
    if (pointer.y > GAME_CONFIG.HEIGHT - 120) return;

    // Determine which lane was tapped
    const y = pointer.y;

    if (y < LANE_DIVIDER_Y[0]) {
      this.moveToLane('top');
    } else if (y < LANE_DIVIDER_Y[1]) {
      this.moveToLane('mid');
    } else {
      this.moveToLane('bottom');
    }
  }

  private moveHeroUp(): void {
    if (this.isMovingLane || gameState.isPaused()) return;

    const currentIndex = LANE_ORDER.indexOf(this.currentLane);
    if (currentIndex > 0) {
      this.isMovingLane = true;
      this.currentLane = LANE_ORDER[currentIndex - 1];
      this.updateHeroPosition();
      // Notify UI to update lane indicators
      eventManager.emit('hero:lane_changed', { lane: this.currentLane });
    }
  }

  private moveHeroDown(): void {
    if (this.isMovingLane || gameState.isPaused()) return;

    const currentIndex = LANE_ORDER.indexOf(this.currentLane);
    if (currentIndex < LANE_ORDER.length - 1) {
      this.isMovingLane = true;
      this.currentLane = LANE_ORDER[currentIndex + 1];
      this.updateHeroPosition();
      // Notify UI to update lane indicators
      eventManager.emit('hero:lane_changed', { lane: this.currentLane });
    }
  }

  private moveToLane(lane: Lane): void {
    if (this.isMovingLane || gameState.isPaused() || lane === this.currentLane) return;

    this.isMovingLane = true;
    this.currentLane = lane;
    this.updateHeroPosition();
    // Notify UI to update lane indicators
    eventManager.emit('hero:lane_changed', { lane: this.currentLane });
  }

  private setupVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !gameState.isPaused() && !gameState.isGameOver()) {
        this.pauseGame();
      }
    });
  }

  private setupEventListeners(): void {
    eventManager.on('gate:destroyed', () => {
      this.handleGameOver();
    });

    // Listen for lane changes from UI buttons
    eventManager.on('hero:lane_changed', ({ lane }) => {
      // Only update if lane actually changed (avoid loops)
      if (this.currentLane !== lane) {
        this.currentLane = lane;
        this.isMovingLane = true;
        this.updateHeroPosition();
      }
    });

    // Listen for skill usage from UI
    eventManager.on('hero:skill_used', ({ skillId }) => {
      this.executeSkill(skillId);
    });
  }

  update(time: number, delta: number): void {
    if (gameState.isPaused() || gameState.isGameOver()) {
      return;
    }

    // Update game time
    gameState.updateTime(delta);

    // Update wave
    this.updateWave(delta);

    // Update difficulty scaling
    this.updateDifficulty(delta);

    // Handle spawning
    this.updateSpawning(delta);

    // Handle hero auto-attack (only enemies in current lane)
    this.updateCombat(time);

    // Update enemies (movement and attacking wall)
    this.updateEnemies(time, delta);

    // Update wall visual
    this.drawWall();
  }

  private updateWave(delta: number): void {
    this.waveTimer += delta;

    // Check if wave duration passed
    if (this.waveTimer >= WAVE_CONFIG.DURATION) {
      this.waveTimer = 0;
      const currentWave = gameState.getWave();
      const newWave = currentWave + 1;
      gameState.setWave(newWave);
      eventManager.emit('wave:started', { wave: newWave });
    }
  }

  private updateDifficulty(_delta: number): void {
    const timeMs = gameState.getTime();
    const minutesElapsed = timeMs / 60000;

    const difficulty = gameState.getDifficulty();

    // Check for Phase 2 breakthrough at 10 minutes
    if (timeMs >= DIFFICULTY_SCALING.PHASE_1.DURATION && !difficulty.isBreakthroughReached) {
      gameState.updateDifficulty({ isBreakthroughReached: true });
      eventManager.emit('difficulty:breakthrough', { time: timeMs });
    }

    // Calculate difficulty multipliers based on phase
    let hpMultiplier: number;
    let spawnRateMultiplier: number;
    let eliteChance: number;

    if (timeMs < DIFFICULTY_SCALING.PHASE_1.DURATION) {
      // Phase 1: 0-10 minutes
      hpMultiplier = 1 + minutesElapsed * DIFFICULTY_SCALING.PHASE_1.HP_SCALE_PER_MINUTE;
      spawnRateMultiplier = 1 + minutesElapsed * DIFFICULTY_SCALING.PHASE_1.SPAWN_RATE_SCALE;
      eliteChance = DIFFICULTY_SCALING.PHASE_1.ELITE_CHANCE;
    } else {
      // Phase 2: 10+ minutes (breakthrough)
      const minutesInPhase2 = minutesElapsed - 10;
      hpMultiplier = 1 + 10 * DIFFICULTY_SCALING.PHASE_1.HP_SCALE_PER_MINUTE + minutesInPhase2 * DIFFICULTY_SCALING.PHASE_2.HP_SCALE_PER_MINUTE;
      spawnRateMultiplier = 1 + 10 * DIFFICULTY_SCALING.PHASE_1.SPAWN_RATE_SCALE + minutesInPhase2 * DIFFICULTY_SCALING.PHASE_2.SPAWN_RATE_SCALE;

      // Elite chance scales from 35% to 60% over time in Phase 2
      const eliteProgress = Math.min(1, minutesInPhase2 / 10); // Cap at 10 minutes
      eliteChance = DIFFICULTY_SCALING.PHASE_2.ELITE_CHANCE_MIN + eliteProgress * (DIFFICULTY_SCALING.PHASE_2.ELITE_CHANCE_MAX - DIFFICULTY_SCALING.PHASE_2.ELITE_CHANCE_MIN);
    }

    gameState.updateDifficulty({
      hpMultiplier,
      spawnRateMultiplier,
      eliteChance,
    });
  }

  private updateSpawning(delta: number): void {
    this.spawnTimer += delta;

    const difficulty = gameState.getDifficulty();
    const adjustedInterval = this.baseSpawnInterval / difficulty.spawnRateMultiplier;

    if (this.spawnTimer >= adjustedInterval) {
      this.spawnTimer = 0;
      this.spawnEnemy();
    }
  }

  private spawnEnemy(): void {
    // Random lane
    const lane = LANE_ORDER[Phaser.Math.Between(0, 2)];

    // Random enemy type
    const type = this.getRandomEnemyType();
    const isElite = Math.random() < gameState.getDifficulty().eliteChance;

    const x = GAME_CONFIG.WIDTH * GAME_CONFIG.ENEMY_SPAWN_X;
    const y = LANES[lane].y + Phaser.Math.Between(-30, 30); // Slight Y variation within lane

    // Use animated sprite if available
    const runKey = `enemy_${type}_run`;
    const textureKey = this.textures.exists(runKey) ? runKey : `enemy_${type}`;

    const enemy = this.enemies.get(x, y, textureKey) as EnemySprite;
    if (!enemy) return;

    // Explicitly set texture (important for pooled sprites)
    enemy.setTexture(textureKey);
    enemy.setActive(true);
    enemy.setVisible(true);

    // Set enemy data
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];
    const hpMult = gameState.getDifficulty().hpMultiplier;

    enemy.enemyType = type;
    enemy.lane = lane;
    enemy.maxHp = Math.floor(stats.HP * hpMult * (isElite ? 3 : 1));
    enemy.hp = enemy.maxHp;
    enemy.speed = stats.SPEED;
    enemy.baseSpeed = stats.SPEED;
    enemy.atk = stats.ATK;
    enemy.attackRange = stats.ATTACK_RANGE;
    enemy.isElite = isElite;
    enemy.isAttacking = false;
    enemy.lastAttackTime = 0;
    enemy.isFrozen = false;
    enemy.freezeEndTime = 0;
    enemy.isSlowed = false;
    enemy.slowEndTime = 0;

    // Create health bar if not exists
    if (!enemy.healthBar) {
      enemy.healthBar = this.add.graphics();
      enemy.healthBar.setDepth(15);
    }

    // Scale based on sprite type and elite status (1.5x bigger: 0.35 * 1.5 = 0.525)
    const useAnimatedSprite = this.textures.exists(runKey);
    const baseScale = useAnimatedSprite ? 0.525 : 1.5;

    if (isElite) {
      enemy.setTint(COLORS.ELITE_TINT);
      enemy.setScale(baseScale * 1.5);
    } else {
      enemy.clearTint();
      enemy.setScale(baseScale);
    }

    // Play run animation if available
    const animKey = `enemy_${type}_run`;
    if (this.anims.exists(animKey)) {
      enemy.play(animKey);
    }

    const body = enemy.body as Phaser.Physics.Arcade.Body;
    if (body) body.enable = true;

    eventManager.emit('enemy:spawned', {
      enemyId: enemy.name || `enemy_${Date.now()}`,
      type,
      isElite,
    });
  }

  private getRandomEnemyType(): EnemyType {
    const timeMs = gameState.getTime();
    const minutes = timeMs / 60000;
    const roll = Math.random();

    // Wave structure: early game basic enemies, later game mixes stronger enemies
    if (minutes < 2) {
      // Phase 1 (0-2 min): Mostly basic enemies
      // 85% basic, 15% rush
      if (roll < 0.85) return 'basic';
      return 'rush';
    } else if (minutes < 5) {
      // Phase 2 (2-5 min): Introduce tank
      // 60% basic, 25% rush, 15% tank
      if (roll < 0.60) return 'basic';
      if (roll < 0.85) return 'rush';
      return 'tank';
    } else if (minutes < 8) {
      // Phase 3 (5-8 min): Introduce split, balanced mix
      // 40% basic, 25% rush, 20% tank, 15% split
      if (roll < 0.40) return 'basic';
      if (roll < 0.65) return 'rush';
      if (roll < 0.85) return 'tank';
      return 'split';
    } else if (minutes < 10) {
      // Phase 4 (8-10 min): More challenging mix
      // 30% basic, 25% rush, 25% tank, 20% split
      if (roll < 0.30) return 'basic';
      if (roll < 0.55) return 'rush';
      if (roll < 0.80) return 'tank';
      return 'split';
    } else {
      // Breakthrough Phase (10+ min): Hardest mix
      // 20% basic, 25% rush, 30% tank, 25% split
      if (roll < 0.20) return 'basic';
      if (roll < 0.45) return 'rush';
      if (roll < 0.75) return 'tank';
      return 'split';
    }
  }

  private updateCombat(time: number): void {
    const hero = gameState.getHero();
    const attackInterval = 1000 / hero.atkSpeed;

    if (time - this.lastAttackTime < attackInterval) {
      return;
    }

    // Find nearest enemy IN CURRENT LANE (no range limit)
    const target = this.findNearestEnemyInLane();
    if (!target) return;

    this.lastAttackTime = time;
    this.attackEnemy(target);
  }

  private findNearestEnemyInLane(): EnemySprite | null {
    const heroX = this.hero.x;
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      // Only attack enemies in hero's current lane
      if (enemy.lane !== this.currentLane) return true;

      // Target enemies at any position (including those at wall)
      // Use absolute distance to find nearest
      const dist = Math.abs(enemy.x - heroX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  private attackEnemy(enemy: EnemySprite): void {
    const hero = gameState.getHero();

    // Calculate damage
    const isCrit = Math.random() < hero.critChance;
    let damage = hero.atk;
    if (isCrit) {
      damage *= hero.critDamage;
    }
    damage = Math.floor(damage);

    // Play hero attack animation if available
    if (this.anims.exists('hero_attack')) {
      this.hero.play('hero_attack');
      this.hero.once('animationcomplete', () => {
        if (this.anims.exists('hero_idle')) {
          this.hero.play('hero_idle');
        }
      });
    }

    // Show projectile that tracks enemy in real-time
    this.showTrackingProjectile(this.hero.x, this.hero.y, enemy, damage, isCrit);
  }

  private applyHitFeedback(enemy: EnemySprite, isCrit: boolean): void {
    // Flash white
    enemy.setTint(0xffffff);

    // Knockback effect (push enemy back)
    const knockbackDist = isCrit ? 25 : 12;

    this.tweens.add({
      targets: enemy,
      x: enemy.x + knockbackDist,
      duration: 80,
      ease: 'Power2',
      yoyo: true,
      onComplete: () => {
        // Restore tint after knockback
        if (enemy.active) {
          if (enemy.isFrozen) {
            enemy.setTint(0x00ffff);
          } else if (enemy.isSlowed) {
            enemy.setTint(0x888888);
          } else if (enemy.isElite) {
            enemy.setTint(COLORS.ELITE_TINT);
          } else {
            enemy.clearTint();
          }
        }
      },
    });

    // Shake effect for crits
    if (isCrit) {
      this.tweens.add({
        targets: enemy,
        y: enemy.y - 5,
        duration: 50,
        yoyo: true,
        repeat: 2,
      });
    }

    // Brief stagger (pause animation)
    if (enemy.anims && enemy.anims.isPlaying) {
      enemy.anims.pause();
      this.time.delayedCall(150, () => {
        if (enemy.active && enemy.anims) {
          enemy.anims.resume();
        }
      });
    }
  }

  private showTrackingProjectile(fromX: number, fromY: number, enemy: EnemySprite, damage: number, isCrit: boolean): void {
    // Main projectile - bright core
    const projectile = this.add.graphics();
    projectile.setDepth(20);
    projectile.fillStyle(0xffff00, 1);
    projectile.fillCircle(0, 0, 8);
    projectile.fillStyle(0xffffff, 1);
    projectile.fillCircle(0, 0, 4);
    projectile.x = fromX;
    projectile.y = fromY;

    // Trail particles
    const trailCount = 5;
    const trails: Phaser.GameObjects.Graphics[] = [];
    for (let i = 0; i < trailCount; i++) {
      const trail = this.add.graphics();
      trail.setDepth(19);
      trail.fillStyle(0xffaa00, 0.7 - i * 0.12);
      trail.fillCircle(0, 0, 5 - i * 0.8);
      trail.x = fromX;
      trail.y = fromY;
      trails.push(trail);
    }

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    // Update projectile position every frame to track enemy
    const updateEvent = this.time.addEvent({
      delay: 16, // ~60fps
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        // Get current target position (track enemy in real-time)
        const targetX = enemy.active ? enemy.x : projectile.x;
        const targetY = enemy.active ? enemy.y : projectile.y;

        // Calculate direction to target
        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Check if hit
        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          // Cleanup
          projectile.destroy();
          trails.forEach(t => t.destroy());

          // Show impact at current enemy position
          this.showImpactEffect(enemy.active ? enemy.x : targetX, enemy.active ? enemy.y : targetY);

          // Apply damage
          if (enemy.active) {
            enemy.hp -= damage;
            this.showDamageNumber(enemy.x, enemy.y - 30, damage, isCrit);
            this.applyHitFeedback(enemy, isCrit);

            eventManager.emit('enemy:damaged', {
              enemyId: enemy.name || 'enemy',
              damage,
              isCrit,
              remainingHp: enemy.hp,
            });

            if (enemy.hp <= 0) {
              this.killEnemy(enemy);
            }
          }
          return;
        }

        // Move towards target
        const moveSpeed = speed * (16 / 1000);
        const vx = (dx / dist) * moveSpeed;
        const vy = (dy / dist) * moveSpeed;

        projectile.x += vx;
        projectile.y += vy;

        // Update trails with delay effect
        for (let i = trailCount - 1; i > 0; i--) {
          trails[i].x = trails[i - 1].x;
          trails[i].y = trails[i - 1].y;
        }
        trails[0].x = projectile.x - vx * 2;
        trails[0].y = projectile.y - vy * 2;
      },
    });

    // Safety timeout - destroy after 3 seconds if not hit
    this.time.delayedCall(3000, () => {
      if (!hasHit) {
        hasHit = true;
        updateEvent.destroy();
        projectile.destroy();
        trails.forEach(t => t.destroy());
      }
    });
  }

  private showImpactEffect(x: number, y: number): void {
    // Use impact animation if available
    if (this.anims.exists('impact_anim')) {
      const impact = this.add.sprite(x, y, 'impact_0');
      impact.setDepth(21);
      impact.setScale(0.8);
      impact.play('impact_anim');
      impact.once('animationcomplete', () => impact.destroy());
    } else {
      // Fallback: Ring burst effect
      const ring = this.add.graphics();
      ring.setDepth(21);
      ring.lineStyle(3, 0xffff00, 1);
      ring.strokeCircle(0, 0, 5);
      ring.x = x;
      ring.y = y;

      this.tweens.add({
        targets: ring,
        scaleX: 3,
        scaleY: 3,
        alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => ring.destroy(),
      });
    }

    // Spark particles (always show for extra feedback)
    for (let i = 0; i < 5; i++) {
      const spark = this.add.graphics();
      spark.setDepth(21);
      spark.fillStyle(0xffff00, 1);
      spark.fillCircle(0, 0, 3);
      spark.x = x;
      spark.y = y;

      const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 18 + Math.random() * 8;

      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.5,
        duration: 180,
        ease: 'Power2',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private killEnemy(enemy: EnemySprite): void {
    const type = enemy.enemyType;
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];

    const xp = stats.XP * (enemy.isElite ? 2 : 1);
    const score = stats.SCORE * (enemy.isElite ? 2.5 : 1);

    gameState.addXP(xp);
    gameState.addScore(Math.floor(score));
    gameState.recordKill(type);

    eventManager.emit('enemy:killed', {
      enemyId: enemy.name || 'enemy',
      type,
      isElite: enemy.isElite,
      xpGained: xp,
    });

    // Handle split enemy
    if (type === 'split') {
      this.spawnSplitChildren(enemy.x, enemy.y, enemy.lane);
    }

    this.releaseEnemy(enemy);
  }

  private spawnSplitChildren(x: number, y: number, lane: Lane): void {
    const runKey = 'enemy_basic_run';
    const textureKey = this.textures.exists(runKey) ? runKey : 'enemy_basic';
    const useAnimatedSprite = this.textures.exists(runKey);

    for (let i = 0; i < 2; i++) {
      const offsetY = (i === 0 ? -20 : 20);
      const child = this.enemies.get(x + 30, y + offsetY, textureKey) as EnemySprite;

      if (!child) continue;

      child.setTexture(textureKey);
      child.setActive(true);
      child.setVisible(true);

      const stats = ENEMY_STATS.BASIC;
      child.enemyType = 'basic';
      child.lane = lane; // Same lane as parent
      child.maxHp = stats.HP;
      child.hp = stats.HP;
      child.speed = stats.SPEED;
      child.baseSpeed = stats.SPEED;
      child.atk = stats.ATK;
      child.attackRange = stats.ATTACK_RANGE;
      child.isElite = false;
      child.isAttacking = false;
      child.lastAttackTime = 0;
      child.isFrozen = false;
      child.freezeEndTime = 0;
      child.isSlowed = false;
      child.slowEndTime = 0;
      child.clearTint();
      child.setScale(useAnimatedSprite ? 0.525 : 1.5);

      // Play run animation
      if (this.anims.exists('enemy_basic_run')) {
        child.play('enemy_basic_run');
      }

      if (!child.healthBar) {
        child.healthBar = this.add.graphics();
        child.healthBar.setDepth(15);
      }

      const body = child.body as Phaser.Physics.Arcade.Body;
      if (body) body.enable = true;
    }
  }

  private releaseEnemy(enemy: EnemySprite): void {
    enemy.setActive(false);
    enemy.setVisible(false);

    // Reset all state for clean reuse
    enemy.isFrozen = false;
    enemy.isSlowed = false;
    enemy.freezeEndTime = 0;
    enemy.slowEndTime = 0;
    enemy.isAttacking = false;
    enemy.clearTint();

    if (enemy.healthBar) {
      enemy.healthBar.clear();
    }

    const body = enemy.body as Phaser.Physics.Arcade.Body;
    if (body) body.enable = false;
  }

  private updateEnemies(time: number, delta: number): void {
    const wallHitX = this.wallX + 20; // Right edge of wall

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      // Update status effects
      this.updateEnemyStatusEffects(enemy, time);

      // Check if wall is within attack range
      const distToWall = enemy.x - wallHitX;

      if (distToWall <= enemy.attackRange) {
        // Stop and attack wall
        enemy.isAttacking = true;
        this.enemyAttackWall(enemy, time);
      } else {
        // Move toward wall (if not frozen)
        enemy.isAttacking = false;
        if (!enemy.isFrozen) {
          const moveSpeed = enemy.speed * (delta / 1000);
          enemy.x -= moveSpeed;
        }
      }

      // Update health bar
      this.updateEnemyHealthBar(enemy);

      return true;
    });
  }

  private enemyAttackWall(enemy: EnemySprite, time: number): void {
    const attackInterval = 1000; // 1 attack per second

    if (time - enemy.lastAttackTime >= attackInterval) {
      enemy.lastAttackTime = time;

      // Damage the wall
      gameState.damageGate(enemy.atk);

      eventManager.emit('enemy:reached_gate', {
        enemyId: enemy.name || 'enemy',
        type: enemy.enemyType,
        damage: enemy.atk,
      });

      // Visual feedback - enemy "attacks"
      this.tweens.add({
        targets: enemy,
        x: enemy.x - 10,
        duration: 100,
        yoyo: true,
        ease: 'Power2',
      });

      // Wall flash
      this.wall.setAlpha(0.5);
      this.time.delayedCall(100, () => {
        this.wall.setAlpha(1);
      });
    }
  }

  private updateEnemyHealthBar(enemy: EnemySprite): void {
    if (!enemy.healthBar) return;

    const barWidth = 40;
    const barHeight = 4;
    const x = enemy.x - barWidth / 2;
    const y = enemy.y - 25;

    enemy.healthBar.clear();

    // Only show if damaged
    if (enemy.hp < enemy.maxHp) {
      enemy.healthBar.fillStyle(COLORS.HEALTH_BAR_BG, 1);
      enemy.healthBar.fillRect(x, y, barWidth, barHeight);

      const healthPercent = enemy.hp / enemy.maxHp;
      enemy.healthBar.fillStyle(COLORS.HEALTH_BAR_ENEMY, 1);
      enemy.healthBar.fillRect(x, y, barWidth * healthPercent, barHeight);
    }
  }

  private showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    const color = isCrit ? '#ffff00' : '#ffffff';
    const size = isCrit ? '24px' : '18px';

    const text = this.add.text(x, y, damage.toString(), {
      font: `bold ${size} Arial`,
      color,
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(100);

    this.tweens.add({
      targets: text,
      y: y - 40,
      alpha: 0,
      duration: 800,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  private pauseGame(): void {
    gameState.setPaused(true);
    this.scene.pause();
  }

  private executeSkill(skillId: number): void {
    const hero = gameState.getHero();
    const currentTime = Date.now();
    const gateX = this.wallX + 20;

    let targets: EnemySprite[] = [];
    let totalDamage = 0;
    let damageMult = 1;

    // Get skill data and find targets based on new skill types
    if (skillId === 1) {
      // Skill 1: Single target - nearest enemy in current lane
      damageMult = SKILL_DATA.SKILL_1.DAMAGE_MULT;
      const target = this.findNearestEnemyInLane();
      if (target) targets = [target];

      // Show single target effect
      if (targets.length > 0) {
        this.showSkill1Effect(targets[0]);
      }
    } else if (skillId === 2) {
      // Skill 2: Gate area - enemies near gate across ALL 3 lanes (vertical range)
      damageMult = SKILL_DATA.SKILL_2.DAMAGE_MULT;
      const gateRange = SKILL_DATA.SKILL_2.GATE_RANGE;

      this.enemies.children.each((child) => {
        const enemy = child as EnemySprite;
        if (enemy.active && enemy.x <= gateX + gateRange) {
          targets.push(enemy);
        }
        return true;
      });

      // Show gate area effect (vertical beam)
      this.showSkill2Effect(gateX, gateRange);
    } else if (skillId === 3) {
      // Skill 3: Lane wide - all enemies in CURRENT lane only
      damageMult = SKILL_DATA.SKILL_3.DAMAGE_MULT;

      this.enemies.children.each((child) => {
        const enemy = child as EnemySprite;
        if (enemy.active && enemy.lane === this.currentLane) {
          targets.push(enemy);
        }
        return true;
      });

      // Show lane-wide effect
      this.showSkill3Effect();
    } else {
      return;
    }

    if (targets.length === 0) return;

    // Calculate damage
    const baseDamage = Math.floor(hero.atk * damageMult);

    // Apply effects to each target
    targets.forEach((enemy) => {
      // Apply damage
      enemy.hp -= baseDamage;
      totalDamage += baseDamage;

      // Show damage number
      this.showDamageNumber(enemy.x, enemy.y - 20, baseDamage, false);

      // Apply status effects
      if (skillId === 2) {
        // Apply slow
        enemy.isSlowed = true;
        enemy.slowEndTime = currentTime + SKILL_DATA.SKILL_2.SLOW_DURATION;
        enemy.speed = enemy.baseSpeed * SKILL_DATA.SKILL_2.SLOW;
        enemy.setTint(0x888888);
      } else if (skillId === 3) {
        // Apply freeze
        enemy.isFrozen = true;
        enemy.freezeEndTime = currentTime + SKILL_DATA.SKILL_3.FREEZE_DURATION;
        enemy.speed = 0;
        enemy.setTint(0x00ffff);
      }

      // Check if enemy died
      if (enemy.hp <= 0) {
        this.killEnemy(enemy);
      }
    });

    // Emit skill used event
    eventManager.emit('hero:skill_used', {
      skillId,
      damage: totalDamage,
      targetsHit: targets.length,
    });
  }

  // Skill 1: Single target burst effect
  private showSkill1Effect(target: EnemySprite): void {
    const x = target.x;
    const y = target.y;

    // Use explosion animation if available
    if (this.anims.exists('explosion_anim')) {
      const explosion = this.add.sprite(x, y, 'explosion_0');
      explosion.setDepth(100);
      explosion.setScale(1.5);
      explosion.play('explosion_anim');
      explosion.once('animationcomplete', () => explosion.destroy());
    } else {
      // Fallback: Big slash effect
      const slash = this.add.graphics();
      slash.setDepth(100);
      slash.lineStyle(6, 0xffff00, 1);
      const size = 40;
      slash.lineBetween(x - size, y - size, x + size, y + size);
      slash.lineBetween(x + size, y - size, x - size, y + size);

      this.tweens.add({
        targets: slash,
        alpha: 0,
        scaleX: 1.5,
        scaleY: 1.5,
        duration: 300,
        ease: 'Power2',
        onComplete: () => slash.destroy(),
      });
    }

    // Screen shake for impact
    this.cameras.main.shake(100, 0.01);

    // Flash target
    target.setTint(0xffff00);
    this.time.delayedCall(200, () => {
      if (target.active) {
        if (target.isElite) target.setTint(COLORS.ELITE_TINT);
        else target.clearTint();
      }
    });
  }

  // Skill 2: Gate area vertical beam effect
  private showSkill2Effect(gateX: number, range: number): void {
    // Vertical beam from top to bottom near gate
    const beam = this.add.graphics();
    beam.setDepth(99);

    // Draw beam area with gradient effect
    beam.fillStyle(0xff6600, 0.5);
    beam.fillRect(gateX, 50, range, GAME_CONFIG.HEIGHT - 100);

    // Border glow
    beam.lineStyle(4, 0xff8800, 0.9);
    beam.strokeRect(gateX, 50, range, GAME_CONFIG.HEIGHT - 100);

    // Inner glow lines
    beam.lineStyle(2, 0xffaa00, 0.6);
    for (let i = 0; i < 5; i++) {
      const lineX = gateX + (range / 5) * i + range / 10;
      beam.lineBetween(lineX, 60, lineX, GAME_CONFIG.HEIGHT - 60);
    }

    // Animate beam
    this.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 600,
      ease: 'Power2',
      onComplete: () => beam.destroy(),
    });

    // Add explosion effects at multiple points
    const explosionPoints = [
      { x: gateX + range * 0.3, y: 180 },
      { x: gateX + range * 0.6, y: 360 },
      { x: gateX + range * 0.4, y: 540 },
    ];

    explosionPoints.forEach((point, index) => {
      this.time.delayedCall(index * 80, () => {
        if (this.anims.exists('explosion_anim')) {
          const explosion = this.add.sprite(point.x, point.y, 'explosion_0');
          explosion.setDepth(100);
          explosion.setScale(1.2);
          explosion.play('explosion_anim');
          explosion.once('animationcomplete', () => explosion.destroy());
        }
      });
    });

    // Screen shake
    this.cameras.main.shake(200, 0.015);

    // Add rising particles
    for (let i = 0; i < 15; i++) {
      const particle = this.add.graphics();
      particle.setDepth(100);
      particle.fillStyle(0xff6600, 1);
      particle.fillCircle(0, 0, 6 + Math.random() * 4);
      particle.x = gateX + Math.random() * range;
      particle.y = 100 + Math.random() * (GAME_CONFIG.HEIGHT - 200);

      this.tweens.add({
        targets: particle,
        y: particle.y - 60 - Math.random() * 40,
        alpha: 0,
        scale: 0,
        duration: 500 + Math.random() * 200,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  // Skill 3: Lane-wide freeze wave effect
  private showSkill3Effect(): void {
    const laneY = LANES[this.currentLane].y;

    // Ice crystal particles spreading across lane
    const numCrystals = 12;
    for (let i = 0; i < numCrystals; i++) {
      const startX = this.hero.x + 50;
      const targetX = this.wallX + 100 + (GAME_CONFIG.WIDTH - this.wallX - 100) * (i / numCrystals);
      const offsetY = (Math.random() - 0.5) * 60;

      this.time.delayedCall(i * 30, () => {
        // Ice crystal
        const crystal = this.add.graphics();
        crystal.setDepth(100);
        crystal.fillStyle(0x00ffff, 0.9);
        crystal.fillCircle(0, 0, 12);
        crystal.fillStyle(0xffffff, 0.8);
        crystal.fillCircle(0, 0, 6);
        crystal.x = startX;
        crystal.y = laneY + offsetY;

        this.tweens.add({
          targets: crystal,
          x: targetX,
          duration: 150,
          ease: 'Power2',
          onComplete: () => {
            // Burst effect at destination
            this.showIceburstEffect(targetX, laneY + offsetY);
            crystal.destroy();
          },
        });
      });
    }

    // Horizontal wave effect across the lane
    const wave = this.add.graphics();
    wave.setDepth(99);

    // Draw ice wave
    wave.fillStyle(0x00ffff, 0.4);
    wave.fillRect(this.wallX + 80, laneY - 70, GAME_CONFIG.WIDTH - this.wallX - 80, 140);

    // Ice pattern lines
    wave.lineStyle(2, 0x88ffff, 0.7);
    for (let i = 0; i < 8; i++) {
      const y = laneY - 50 + i * 15;
      wave.lineBetween(this.wallX + 80, y, GAME_CONFIG.WIDTH, y);
    }

    // Animate wave
    wave.setAlpha(0);
    this.tweens.add({
      targets: wave,
      alpha: 0.8,
      duration: 150,
      ease: 'Power2',
      onComplete: () => {
        this.tweens.add({
          targets: wave,
          alpha: 0,
          duration: 500,
          ease: 'Power2',
          onComplete: () => wave.destroy(),
        });
      },
    });

    // Screen flash
    const flash = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      laneY,
      GAME_CONFIG.WIDTH,
      180,
      0x00ffff,
      0.3
    );
    flash.setDepth(98);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 500,
      ease: 'Power2',
      onComplete: () => flash.destroy(),
    });

    // Camera shake
    this.cameras.main.shake(150, 0.01);
  }

  private showIceburstEffect(x: number, y: number): void {
    // Small ice burst
    for (let i = 0; i < 6; i++) {
      const shard = this.add.graphics();
      shard.setDepth(101);
      shard.fillStyle(0x88ffff, 0.9);
      shard.fillTriangle(0, -8, -4, 4, 4, 4);
      shard.x = x;
      shard.y = y;

      const angle = (i / 6) * Math.PI * 2;
      const dist = 20 + Math.random() * 15;

      this.tweens.add({
        targets: shard,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        rotation: Math.random() * Math.PI,
        duration: 250,
        ease: 'Power2',
        onComplete: () => shard.destroy(),
      });
    }
  }

  private updateEnemyStatusEffects(enemy: EnemySprite, _time: number): void {
    const currentTime = Date.now();

    // Check freeze expiration
    if (enemy.isFrozen && currentTime >= enemy.freezeEndTime) {
      enemy.isFrozen = false;
      enemy.speed = enemy.baseSpeed;

      // Restore tint
      if (enemy.isElite) {
        enemy.setTint(COLORS.ELITE_TINT);
      } else {
        enemy.clearTint();
      }
    }

    // Check slow expiration
    if (enemy.isSlowed && currentTime >= enemy.slowEndTime) {
      enemy.isSlowed = false;
      enemy.speed = enemy.baseSpeed;

      // Restore tint
      if (enemy.isElite) {
        enemy.setTint(COLORS.ELITE_TINT);
      } else {
        enemy.clearTint();
      }
    }
  }

  private handleGameOver(): void {
    const stats = gameState.getSessionStats();
    console.log('[Session Stats]', stats);

    this.scene.stop('UIScene');
    this.scene.start('GameOverScene');
  }

  shutdown(): void {
    eventManager.removeAllListeners('gate:destroyed');
    eventManager.removeAllListeners('hero:lane_changed');
    eventManager.removeAllListeners('hero:skill_used');
  }
}
