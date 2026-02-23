// Game Scene - Main gameplay with Lane System

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, ENEMY_STATS, LANES, LANE_ORDER, LANE_DIVIDER_Y, SKILL_DATA, DIFFICULTY_SCALING, PROJECTILE_CONFIG, WAVE_CONFIG, LAYOUT } from '../config/Constants';
import { eventManager } from '../managers/EventManager';
import { gameState } from '../managers/GameStateManager';
import { audioManager } from '../managers/AudioManager';
import type { EnemyType, Lane, AugmentEffect } from '../types/GameTypes';
import { BaseGameScene, EnemySprite } from './BaseGameScene';
import { getSkill, getSkillById, type SkillKey } from '../data/SkillData';

export default class GameScene extends BaseGameScene {
  // Lane visuals
  private laneGraphics!: Phaser.GameObjects.Graphics;
  private wall!: Phaser.GameObjects.Graphics;

  // Spawning
  private spawnTimer: number = 0;
  private baseSpawnInterval: number = 1500;

  // Wave system
  private waveTimer: number = 0;

  // 증강 시스템 상태
  private gateMeleeBlades: { sprite: Phaser.GameObjects.Sprite; damage: number; range: number; lastAttackTime: number; interval: number }[] = [];
  private attackDrones: { sprite: Phaser.GameObjects.Sprite; lastAttackTime: number; damage: number; interval: number }[] = [];
  private gateTurret?: { lastFireTime: number; damage: number; interval: number; knockback?: boolean };
  private attackCounter: number = 0; // 번개 낙인용
  private momentumStacks: number = 0; // 기세 스택
  private projectileIdCounter: number = 0; // 관통 투사체 ID
  private lastMeteorTime: number = 0; // 유성우 타이머
  private mirrorHero?: Phaser.GameObjects.Sprite; // 분신

  // Archer skill buffs
  private rapidFireBuffEndTime: number = 0;
  private rapidFireBuffMultiplier: number = 1;

  // Selected hero from scene data
  private selectedHeroFromData: 'knight' | 'archer' = 'knight';

  constructor() {
    super('GameScene');
  }

  init(data: { selectedHero?: 'knight' | 'archer' }): void {
    // Store selected hero to set after reset
    this.selectedHeroFromData = data?.selectedHero || 'knight';
  }

  // Helper method to use effectSystem from BaseGameScene
  private showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    this.effectSystem.showDamageNumber(x, y, damage, isCrit);
  }

  create(): void {
    // Reset state
    gameState.reset();
    // Set the selected hero type after reset
    gameState.setSelectedHeroType(this.selectedHeroFromData);
    this.currentLane = 'mid';

    // Initialize systems (from BaseGameScene)
    this.initializeSystems();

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

    // Start BGM
    audioManager.playBGM();

    // Show initial augment selection
    this.showInitialAugmentSelection();
  }

  private showInitialAugmentSelection(): void {
    // Use setTimeout to ensure UIScene has registered its listeners
    // (scene.pause would block delayedCall, so use native setTimeout)
    setTimeout(() => {
      // Pause game for initial augment selection
      gameState.setPaused(true);
      this.scene.pause('GameScene');

      // Trigger augment modal with level 1 probabilities
      eventManager.emit('game:initial_augment', { level: 1 });
    }, 100);
  }

  protected createBackground(): void {
    // Call parent implementation
    super.createBackground();

    // Add GameScene-specific decorative elements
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

  protected createLaneVisuals(): void {
    // Call parent implementation
    super.createLaneVisuals();

    // Store reference for GameScene-specific use
    this.laneGraphics = this.add.graphics();
    this.laneGraphics.setDepth(0);

    // Add lane labels (GameScene-specific)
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

  protected createWall(): void {
    // Call parent implementation
    super.createWall();

    // GameScene-specific: Store wall graphics reference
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

  protected createHero(): void {
    // Call parent implementation
    super.createHero();

    // GameScene-specific: Override scale for hero
    if (this.textures.exists('hero_idle')) {
      this.hero.setScale(0.75);
    }
  }

  protected setupInput(): void {
    // Call parent implementation
    super.setupInput();

    // GameScene-specific: Add touch handler for lanes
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

  protected moveHeroUp(): void {
    if (gameState.isPaused()) return;
    super.moveHeroUp();
    // Notify UI to update lane indicators
    eventManager.emit('hero:lane_changed', { lane: this.currentLane });
  }

  protected moveHeroDown(): void {
    if (gameState.isPaused()) return;
    super.moveHeroDown();
    // Notify UI to update lane indicators
    eventManager.emit('hero:lane_changed', { lane: this.currentLane });
  }

  private moveToLane(lane: Lane): void {
    if (this.isMovingLane || gameState.isPaused() || lane === this.currentLane) return;

    this.isMovingLane = true;
    this.currentLane = lane;
    this.animateHeroMove();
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
        this.animateHeroMove();
      }
    });

    // Listen for skill usage from UI
    eventManager.on('hero:skill_used', ({ skillKey }) => {
      // Get skill ID based on hero type and skill key
      const heroType = gameState.getSelectedHeroType();
      const skill = getSkill(heroType, skillKey as SkillKey);
      this.executeSkill(skill.id);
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

    // Update secondary weapons (from BaseGameScene)
    this.updateSecondaryWeapons(time, delta);

    // Update magic effects (from BaseGameScene)
    this.updateMagicEffects(time, delta);

    // GameScene-specific augment systems
    this.updateGateTurret(time);
    this.setupGateMelee();
    this.updateGateMelee(time);
    this.setupAttackDrones();
    this.updateAttackDrones(time);
    this.setupMirrorHero();
    this.updateMirrorHero(time);

    // Gate regen effect
    this.updateGateRegen(delta);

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
      // Random lane
      const lane = LANE_ORDER[Phaser.Math.Between(0, 2)];
      // Random enemy type
      const type = this.getRandomEnemyType();
      const isElite = Math.random() < gameState.getDifficulty().eliteChance;
      this.spawnEnemy(lane, type, isElite);
    }
  }

  protected spawnEnemy(lane: Lane, type: string, isElite: boolean): void {
    const enemyType = type as EnemyType;

    const x = GAME_CONFIG.WIDTH * GAME_CONFIG.ENEMY_SPAWN_X;
    const y = LANES[lane].y + Phaser.Math.Between(-30, 30); // Slight Y variation within lane

    // Use animated sprite if available
    const runKey = `enemy_${enemyType}_run`;
    const textureKey = this.textures.exists(runKey) ? runKey : `enemy_${enemyType}`;

    const enemy = this.enemies.get(x, y, textureKey) as EnemySprite;
    if (!enemy) return;

    // Explicitly set texture (important for pooled sprites)
    enemy.setTexture(textureKey);
    enemy.setActive(true);
    enemy.setVisible(true);

    // Set enemy data
    const stats = ENEMY_STATS[enemyType.toUpperCase() as keyof typeof ENEMY_STATS];
    const hpMult = gameState.getDifficulty().hpMultiplier;

    enemy.enemyType = enemyType;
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
    const animKey = `enemy_${enemyType}_run`;
    if (this.anims.exists(animKey)) {
      enemy.play(animKey);
    }

    const body = enemy.body as Phaser.Physics.Arcade.Body;
    if (body) body.enable = true;

    eventManager.emit('enemy:spawned', {
      enemyId: enemy.name || `enemy_${Date.now()}`,
      type: enemyType,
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

  protected updateCombat(time: number): void {
    // Apply rapid fire buff to attack interval
    let attackInterval = this.combatSystem.getAttackInterval();

    // Check if rapid fire buff is active
    if (this.rapidFireBuffEndTime > Date.now()) {
      attackInterval = attackInterval / this.rapidFireBuffMultiplier;
    }

    if (time - this.lastAttackTime >= attackInterval) {
      const target = this.findNearestEnemyInLane();
      if (target) {
        this.lastAttackTime = time;
        this.attackEnemy(target, time);
      }
    }
  }

  protected attackEnemy(enemy: EnemySprite, _time: number): void {
    // GameScene-specific: Apply momentum stacks and executioner
    let damageMultiplier = 1;

    // 기세 스택 적용
    if (this.momentumStacks > 0) {
      damageMultiplier *= (1 + this.momentumStacks * 0.03);
    }

    // Store original damage calculation from combat system
    const result = this.combatSystem.calculateDamage(enemy.hp / enemy.maxHp);
    let damage = result.damage * damageMultiplier;
    const isCrit = result.isCrit;

    // 처형자 효과
    if (result.isExecute) {
      damage = this.combatSystem.applyExecutioner(damage);
    }

    // 공격 카운터 증가 (번개 낙인용)
    this.attackCounter++;
    const attackResult = this.combatSystem.onAttack();

    // Get selected hero type
    const heroType = gameState.getSelectedHeroType();

    // Play hero attack animation based on hero type
    const attackAnim = heroType === 'archer' ? 'archer_shoot' : 'hero_attack';
    const idleAnim = heroType === 'archer' ? 'archer_idle' : 'hero_idle';

    if (this.anims.exists(attackAnim)) {
      this.hero.play(attackAnim);
      this.hero.once('animationcomplete', () => {
        if (this.anims.exists(idleAnim)) {
          this.hero.play(idleAnim);
        }
      });
    }

    if (heroType === 'knight') {
      // Knight: Melee AOE attack (no projectile)
      // Use hero range stat from game state
      const meleeRange = gameState.getHero().range;
      const targets: EnemySprite[] = [];

      // Find all enemies in melee range in current lane
      this.enemies.children.each((child) => {
        const e = child as EnemySprite;
        if (!e.active || e.lane !== this.currentLane) return true;

        const dist = Math.abs(e.x - this.hero.x);
        if (dist <= meleeRange) {
          targets.push(e);
        }
        return true;
      });

      // Apply damage to all targets in range
      targets.forEach((target) => {
        target.hp -= damage;
        this.showDamageNumber(target.x, target.y - 30, damage, isCrit);
        this.applyHitFeedback(target, isCrit);

        eventManager.emit('enemy:damaged', {
          enemyId: target.name || 'enemy',
          damage,
          isCrit,
          remainingHp: target.hp,
        });

        // 마법 효과 적용
        this.magicEffectSystem.applyMagicEffectsOnAttack(target, damage, isCrit, attackResult.attackCount);

        if (target.hp <= 0) {
          this.killEnemy(target);
        }
      });

      // Show melee slash effect at hero position
      if (targets.length > 0) {
        this.effectSystem.showSlash(
          { x: this.hero.x, y: this.hero.y },
          { x: this.hero.x + 80, y: this.hero.y }
        );
      }

      // 번개 낙인 트리거 (첫 번째 타겟에만)
      if (attackResult.triggerLightningBrand && targets.length > 0) {
        this.effectSystem.showLightning(targets[0].x, targets[0].y);
      }
    } else {
      // Archer: Ranged single-target attack (projectile)
      const projectileAugment = this.getProjectileAugment();
      if (projectileAugment) {
        this.fireAugmentedProjectile(enemy, damage, isCrit, projectileAugment);
      } else {
        // Use projectile system from base class
        const hasProjectileAugment = this.projectileSystem.fireWithAugment(
          this.hero.x,
          this.hero.y,
          enemy,
          enemy.lane,
          damage,
          isCrit
        );

        if (!hasProjectileAugment) {
          this.projectileSystem.fireBasic(this.hero.x, this.hero.y, enemy, damage, isCrit);
        }
      }

      // 마법 효과 적용 (use magicEffectSystem from base)
      this.magicEffectSystem.applyMagicEffectsOnAttack(enemy, damage, isCrit, attackResult.attackCount);

      // 번개 낙인 트리거
      if (attackResult.triggerLightningBrand) {
        this.effectSystem.showLightning(enemy.x, enemy.y);
      }
    }
  }

  private showTrackingProjectile(fromX: number, fromY: number, enemy: EnemySprite, damage: number, isCrit: boolean): void {
    // Main projectile - use arrow sprite
    const projectile = this.add.sprite(fromX, fromY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.8);

    // Trail particles using spark sprites
    const trailCount = 3;
    const trails: Phaser.GameObjects.Sprite[] = [];
    for (let i = 0; i < trailCount; i++) {
      const trail = this.add.sprite(fromX, fromY, 'spark_0');
      trail.setDepth(19);
      trail.setScale(0.3 - i * 0.05);
      trail.setAlpha(0.7 - i * 0.15);
      trail.setTint(0xffaa00);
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

        // Rotate arrow to face direction
        projectile.setRotation(Math.atan2(dy, dx));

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
      impact.setScale(1.6); // 2x scale (was 0.8)
      impact.play('impact_anim');
      impact.once('animationcomplete', () => impact.destroy());
    } else {
      // Fallback: Ring burst effect using sparkle sprite
      const sparkleKey = this.textures.exists('sparkle_0') ? 'sparkle_0' : 'spark';
      if (this.textures.exists(sparkleKey)) {
        const ring = this.add.sprite(x, y, sparkleKey);
        ring.setDepth(21);
        ring.setScale(1.0); // 2x scale (was 0.5)
        ring.setTint(0xffff00);

        this.tweens.add({
          targets: ring,
          scaleX: 3.0, // 2x scale (was 1.5)
          scaleY: 3.0, // 2x scale (was 1.5)
          alpha: 0,
          duration: 200,
          ease: 'Power2',
          onComplete: () => ring.destroy(),
        });
      }
    }

    // Spark particles using sprite
    for (let i = 0; i < 5; i++) {
      const spark = this.add.sprite(x, y, 'spark_0');
      spark.setDepth(21);
      spark.setScale(0.6); // 2x scale (was 0.3)
      spark.setTint(0xffff00);

      const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 18 + Math.random() * 8;

      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.15,
        duration: 180,
        ease: 'Power2',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private showPierceImpactEffect(x: number, y: number): void {
    // Main impact effect with cyan tint (2x scale)
    if (this.anims.exists('impact_anim')) {
      const impact = this.add.sprite(x, y, 'impact_0');
      impact.setDepth(21);
      impact.setScale(1.6);
      impact.setTint(0x00ffff);
      impact.play('impact_anim');
      impact.once('animationcomplete', () => impact.destroy());
    }

    // Directional impact for pierce effect
    if (this.textures.exists('directional_impact_0')) {
      const dirImpact = this.add.sprite(x, y, 'directional_impact_0');
      dirImpact.setDepth(22);
      dirImpact.setScale(2.5); // 2x scale (was ~1.25)
      dirImpact.setTint(0x00ffff);
      if (this.anims.exists('directional_impact_anim')) {
        dirImpact.play('directional_impact_anim');
        dirImpact.once('animationcomplete', () => dirImpact.destroy());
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
      const spark = this.add.sprite(x, y, 'spark_0');
      spark.setDepth(22);
      spark.setScale(0.8); // 2x scale (was ~0.4)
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

  protected killEnemy(enemy: EnemySprite): void {
    const type = enemy.enemyType;
    const stats = ENEMY_STATS[type.toUpperCase() as keyof typeof ENEMY_STATS];

    const xp = stats.XP * (enemy.isElite ? 2 : 1);
    const score = stats.SCORE * (enemy.isElite ? 2.5 : 1);

    gameState.addXP(xp);
    gameState.addScore(Math.floor(score));
    gameState.recordKill(type);

    // 기세 스택 처리
    this.onEnemyKilled();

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

      // 가시 성벽 등 문 방어 효과 적용
      this.applyGateDefenseEffects(enemy);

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
    } else if (skillId === 4) {
      // Skill 4: Field DoT - all enemies take damage over time
      damageMult = SKILL_DATA.SKILL_4.DAMAGE_MULT;
      const duration = SKILL_DATA.SKILL_4.DURATION;
      const tickInterval = SKILL_DATA.SKILL_4.TICK_INTERVAL;
      const tickCount = Math.floor(duration / tickInterval);

      // Show field-wide effect
      this.showSkill4Effect();

      // Apply DoT to all enemies
      for (let tick = 0; tick < tickCount; tick++) {
        this.time.delayedCall(tickInterval * (tick + 1), () => {
          this.enemies.children.each((child) => {
            const enemy = child as EnemySprite;
            if (enemy.active) {
              const tickDamage = Math.floor(hero.atk * damageMult);
              enemy.hp -= tickDamage;
              totalDamage += tickDamage;

              // Show small damage number
              this.showDamageNumber(enemy.x, enemy.y - 20, tickDamage, false);

              // Check if enemy died
              if (enemy.hp <= 0) {
                this.killEnemy(enemy);
              }
            }
            return true;
          });
        });
      }

      // Skill 4 doesn't use the normal targets array
      console.log(`[Skill] Executed skill 4: Field DoT for ${duration}ms`);
      return;
    } else if (skillId === 5) {
      // Archer Skill 5: Multi-shot - 5 projectiles to nearest enemy
      const skillData = getSkillById(5);
      if (!skillData) return;
      damageMult = skillData.damageMult;
      const projectileCount = skillData.projectileCount || 5;

      const target = this.findNearestEnemy();
      if (!target) return;

      // Fire multiple projectiles with slight delay
      for (let i = 0; i < projectileCount; i++) {
        this.time.delayedCall(i * 100, () => {
          if (target.active) {
            const damage = Math.floor(hero.atk * damageMult);
            this.projectileSystem.fireWithAugment(
              this.hero.x, this.hero.y, target, target.lane, damage, false
            );
          }
        });
      }

      console.log(`[Skill] Executed skill 5: Multi-shot ${projectileCount} projectiles`);
      return;
    } else if (skillId === 6) {
      // Archer Skill 6: Rapid Fire - attack speed buff
      const skillData = getSkillById(6);
      if (!skillData) return;
      const duration = skillData.duration || 3000;
      const atkSpeedBonus = skillData.atkSpeedBonus || 1.5;

      // Store buff state for combat system
      this.rapidFireBuffEndTime = Date.now() + duration;
      this.rapidFireBuffMultiplier = 1 + atkSpeedBonus;

      // Show buff visual effect on hero
      const buffEffect = this.add.graphics();
      buffEffect.fillStyle(0xffaa00, 0.3);
      buffEffect.fillCircle(0, 0, 40);
      buffEffect.x = this.hero.x;
      buffEffect.y = this.hero.y;

      this.tweens.add({
        targets: buffEffect,
        alpha: 0,
        scale: 1.5,
        duration: duration,
        onComplete: () => {
          buffEffect.destroy();
          this.rapidFireBuffEndTime = 0;
          this.rapidFireBuffMultiplier = 1;
        }
      });

      console.log(`[Skill] Executed skill 6: Rapid Fire +${atkSpeedBonus * 100}% attack speed for ${duration}ms`);
      return;
    } else if (skillId === 7) {
      // Archer Skill 7: Piercing Shot - all lanes pierce
      const skillData = getSkillById(7);
      if (!skillData) return;
      damageMult = skillData.damageMult;

      // Fire piercing projectile in all lanes
      LANE_ORDER.forEach((lane) => {
        const laneY = LANES[lane].y;
        const damage = Math.floor(hero.atk * damageMult);

        // Create piercing projectile visual
        const projectile = this.add.graphics();
        projectile.fillStyle(0xff6600, 1);
        projectile.fillRect(-20, -3, 40, 6);
        projectile.x = this.hero.x;
        projectile.y = laneY;

        // Animate projectile across screen
        this.tweens.add({
          targets: projectile,
          x: GAME_CONFIG.WIDTH + 50,
          duration: 800,
          onUpdate: () => {
            // Damage enemies in path
            this.enemies.children.each((child) => {
              const enemy = child as EnemySprite;
              if (enemy.active && enemy.lane === lane &&
                  Math.abs(enemy.x - projectile.x) < 30 &&
                  !enemy.getData('hitBySkill7')) {
                enemy.setData('hitBySkill7', true);
                enemy.hp -= damage;
                totalDamage += damage;
                this.showDamageNumber(enemy.x, enemy.y - 20, damage, false);
                if (enemy.hp <= 0) this.killEnemy(enemy);
              }
              return true;
            });
          },
          onComplete: () => {
            projectile.destroy();
            // Reset hit flags
            this.enemies.children.each((child) => {
              const enemy = child as EnemySprite;
              enemy.setData('hitBySkill7', false);
              return true;
            });
          }
        });
      });

      console.log(`[Skill] Executed skill 7: Piercing Shot all lanes`);
      return;
    } else if (skillId === 8) {
      // Archer Skill 8: Laser Bazooka - instant damage to all enemies in all lanes
      const skillData = getSkillById(8);
      if (!skillData) return;
      damageMult = skillData.damageMult;

      // Show laser effect across all lanes
      LANE_ORDER.forEach((lane) => {
        const laneY = LANES[lane].y;
        const laser = this.add.graphics();
        laser.fillStyle(0xff0000, 0.8);
        laser.fillRect(this.hero.x, laneY - 10, GAME_CONFIG.WIDTH - this.hero.x, 20);

        this.tweens.add({
          targets: laser,
          alpha: 0,
          duration: 500,
          onComplete: () => laser.destroy()
        });
      });

      // Damage all enemies
      this.enemies.children.each((child) => {
        const enemy = child as EnemySprite;
        if (enemy.active) {
          const damage = Math.floor(hero.atk * damageMult);
          enemy.hp -= damage;
          totalDamage += damage;
          targets.push(enemy);
          this.showDamageNumber(enemy.x, enemy.y - 20, damage, false);
          if (enemy.hp <= 0) this.killEnemy(enemy);
        }
        return true;
      });

      console.log(`[Skill] Executed skill 8: Laser Bazooka ${totalDamage} damage to ${targets.length} targets`);
      return;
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
    // Skill execution complete
    console.log(`[Skill] Executed skill ${skillId}: ${totalDamage} damage to ${targets.length} targets`);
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

    // Add rising particles using fire sprites
    for (let i = 0; i < 15; i++) {
      const fireKey = `fire_0${(i % 3) + 1}`;
      const startX = gateX + Math.random() * range;
      const startY = 100 + Math.random() * (GAME_CONFIG.HEIGHT - 200);

      if (this.textures.exists(fireKey)) {
        const particle = this.add.sprite(startX, startY, fireKey);
        particle.setDepth(100);
        particle.setScale(0.6 + Math.random() * 0.3);

        this.tweens.add({
          targets: particle,
          y: startY - 60 - Math.random() * 40,
          alpha: 0,
          scaleX: 0.2,
          scaleY: 0.2,
          duration: 500 + Math.random() * 200,
          ease: 'Power2',
          onComplete: () => particle.destroy(),
        });
      } else if (this.textures.exists('spark')) {
        const particle = this.add.sprite(startX, startY, 'spark');
        particle.setDepth(100);
        particle.setScale(0.5);
        particle.setTint(0xff6600);

        this.tweens.add({
          targets: particle,
          y: startY - 60 - Math.random() * 40,
          alpha: 0,
          scaleX: 0.1,
          scaleY: 0.1,
          duration: 500 + Math.random() * 200,
          ease: 'Power2',
          onComplete: () => particle.destroy(),
        });
      }
    }
  }

  // Skill 3: Lane-wide freeze wave effect
  private showSkill3Effect(): void {
    const laneY = LANES[this.currentLane].y;

    // Ice crystal particles spreading across lane using ice sprites
    const numCrystals = 12;
    for (let i = 0; i < numCrystals; i++) {
      const startX = this.hero.x + 50;
      const targetX = this.wallX + 100 + (GAME_CONFIG.WIDTH - this.wallX - 100) * (i / numCrystals);
      const offsetY = (Math.random() - 0.5) * 60;

      this.time.delayedCall(i * 30, () => {
        // Ice crystal using sparkle or ice sprite
        let crystal: Phaser.GameObjects.Sprite;
        if (this.textures.exists('sparkle_0')) {
          crystal = this.add.sprite(startX, laneY + offsetY, 'sparkle_0');
          crystal.setTint(0x88ffff);
          crystal.setScale(0.5);
        } else if (this.textures.exists('spark')) {
          crystal = this.add.sprite(startX, laneY + offsetY, 'spark');
          crystal.setTint(0x88ffff);
          crystal.setScale(0.6);
        } else {
          crystal = this.add.sprite(startX, laneY + offsetY, 'spark');
          crystal.setTint(0x00ffff);
        }
        crystal.setDepth(100);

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

    // Horizontal wave effect using ice sprites
    const waveSprites: Phaser.GameObjects.Sprite[] = [];
    const waveCount = 8;
    for (let i = 0; i < waveCount; i++) {
      const waveX = this.wallX + 100 + (GAME_CONFIG.WIDTH - this.wallX - 100) * (i / waveCount);
      const waveY = laneY;

      if (this.textures.exists('ice_0')) {
        const iceWave = this.add.sprite(waveX, waveY, 'ice_0');
        iceWave.setScale(0.8);
        iceWave.setDepth(99);
        iceWave.setAlpha(0.6);
        iceWave.setTint(0x88ffff);
        waveSprites.push(iceWave);
      } else if (this.textures.exists('sparkle_0')) {
        const sparkleWave = this.add.sprite(waveX, waveY, 'sparkle_0');
        sparkleWave.setScale(1.0);
        sparkleWave.setDepth(99);
        sparkleWave.setAlpha(0.7);
        sparkleWave.setTint(0x88ffff);
        waveSprites.push(sparkleWave);
      }
    }

    // Animate wave sprites
    waveSprites.forEach((sprite, index) => {
      sprite.setAlpha(0);
      this.tweens.add({
        targets: sprite,
        alpha: 0.7,
        scaleX: 1.2,
        scaleY: 1.2,
        duration: 150,
        delay: index * 20,
        ease: 'Power2',
        onComplete: () => {
          this.tweens.add({
            targets: sprite,
            alpha: 0,
            scaleX: 1.5,
            scaleY: 1.5,
            duration: 300,
            ease: 'Power2',
            onComplete: () => sprite.destroy(),
          });
        },
      });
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

  // Skill 4: Field-wide DoT effect (초월의 분노)
  private showSkill4Effect(): void {
    // Full field rage effect
    const fieldFlash = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2,
      GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH,
      GAME_CONFIG.HEIGHT,
      0xff4400,
      0.2
    );
    fieldFlash.setDepth(97);

    // Pulsing effect for duration
    this.tweens.add({
      targets: fieldFlash,
      alpha: { from: 0.2, to: 0.4 },
      duration: 500,
      yoyo: true,
      repeat: 5, // 3 second duration / 500ms = 6 cycles
      ease: 'Sine.easeInOut',
      onComplete: () => fieldFlash.destroy(),
    });

    // Fire particles across all lanes
    LANE_ORDER.forEach((lane) => {
      const laneY = LANES[lane].y;
      for (let i = 0; i < 8; i++) {
        const particleX = this.wallX + 100 + Math.random() * (GAME_CONFIG.WIDTH - this.wallX - 150);
        const particleY = laneY + (Math.random() - 0.5) * 60;

        this.time.delayedCall(i * 100 + Math.random() * 200, () => {
          let particle: Phaser.GameObjects.Sprite;
          if (this.textures.exists('fire_0')) {
            particle = this.add.sprite(particleX, particleY, 'fire_0');
            particle.setScale(0.6);
          } else if (this.textures.exists('spark')) {
            particle = this.add.sprite(particleX, particleY, 'spark');
            particle.setTint(0xff4400);
            particle.setScale(0.8);
          } else {
            particle = this.add.sprite(particleX, particleY, 'spark');
            particle.setTint(0xff6600);
          }
          particle.setDepth(100);
          particle.setAlpha(0.8);

          this.tweens.add({
            targets: particle,
            y: particleY - 30,
            alpha: 0,
            scaleX: 1.2,
            scaleY: 1.2,
            duration: 400,
            ease: 'Power2',
            onComplete: () => particle.destroy(),
          });
        });
      }
    });

    // Screen shake
    this.cameras.main.shake(200, 0.015);
  }

  private showIceburstEffect(x: number, y: number): void {
    // Use ice sprite animation
    if (this.textures.exists('ice_0')) {
      const ice = this.add.sprite(x, y, 'ice_0');
      ice.setScale(0.6);
      ice.setDepth(101);
      ice.setTint(0x88ffff);

      if (this.anims.exists('ice')) {
        ice.play('ice');
        ice.once('animationcomplete', () => ice.destroy());
      } else {
        // Manual frame animation fallback
        let frame = 0;
        const maxFrames = 18;
        const timer = this.time.addEvent({
          delay: 30,
          callback: () => {
            frame++;
            if (frame < maxFrames && this.textures.exists(`ice_${frame}`)) {
              ice.setTexture(`ice_${frame}`);
            } else {
              timer.destroy();
              ice.destroy();
            }
          },
          repeat: maxFrames - 1,
        });
      }
    } else {
      // Fallback: small ice particles using spark sprite
      for (let i = 0; i < 6; i++) {
        const sparkKey = this.textures.exists('spark') ? 'spark' : null;
        if (sparkKey) {
          const shard = this.add.sprite(x, y, sparkKey);
          shard.setDepth(101);
          shard.setTint(0x88ffff);
          shard.setScale(0.4);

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
    }
  }

  private handleGameOver(): void {
    const stats = gameState.getSessionStats();
    console.log('[Session Stats]', stats);

    this.scene.stop('UIScene');
    this.scene.start('GameOverScene');
  }

  // =====================
  // 증강 시스템 메서드들
  // =====================

  private getAugmentByType(type: string): { effect: AugmentEffect } | undefined {
    const augments = gameState.getAugments();
    return augments.find(a => a.effect.type === type);
  }

  private getProjectileAugment(): { effect: AugmentEffect } | undefined {
    const augments = gameState.getAugments();
    return augments.find(a =>
      a.effect.type === 'projectile_multi' ||
      a.effect.type === 'projectile_pierce' ||
      a.effect.type === 'projectile_explosive' ||
      a.effect.type === 'projectile_split'
    );
  }

  private fireAugmentedProjectile(target: EnemySprite, damage: number, isCrit: boolean, augment: { effect: AugmentEffect }): void {
    const effect = augment.effect;

    switch (effect.type) {
      case 'projectile_multi':
        this.fireMultiShot(target, damage, effect.count, effect.damageRatio, effect.spread || 0);
        break;
      case 'projectile_pierce':
        this.firePiercingProjectile(target, damage, isCrit, effect.pierceCount, effect.damageDecay);
        break;
      case 'projectile_explosive':
        this.fireExplosiveProjectile(target, damage, isCrit, effect.radius, effect.splashRatio);
        break;
      case 'projectile_split':
        this.fireSplitProjectile(target, damage, isCrit, effect.splitCount, effect.splitRatio);
        break;
      default:
        this.showTrackingProjectile(this.hero.x, this.hero.y, target, damage, isCrit);
    }
  }

  // 다중 사격
  private fireMultiShot(target: EnemySprite, damage: number, count: number, ratio: number, spread: number): void {
    const adjustedDamage = Math.floor(damage * ratio);

    for (let i = 0; i < count; i++) {
      const angleOffset = spread > 0 ? (i - (count - 1) / 2) * spread : 0;
      const offsetY = Math.tan(angleOffset * Math.PI / 180) * 100;

      this.time.delayedCall(i * 50, () => {
        if (target.active) {
          this.showTrackingProjectile(this.hero.x, this.hero.y + offsetY, target, adjustedDamage, false);
        }
      });
    }
  }

  // 관통 투사체
  private firePiercingProjectile(_target: EnemySprite, damage: number, isCrit: boolean, pierceCount: number, damageDecay: number): void {
    this.projectileIdCounter++; // 카운터 증가 (ID 추적용)
    let currentDamage = damage;
    let remainingPierces = pierceCount;
    const hitEnemies = new Set<string>();

    // Piercing projectile - use arrow with cyan tint
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(1.2, 0.8);
    projectile.setTint(0x00ffff);
    projectile.setRotation(0); // Face right

    const speed = PROJECTILE_CONFIG.SPEED * 1.5;
    const direction = { x: 1, y: 0 }; // 오른쪽으로 직진

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!projectile.active) {
          updateEvent.destroy();
          return;
        }

        projectile.x += direction.x * speed * (16 / 1000);
        projectile.y += direction.y * speed * (16 / 1000);

        // 화면 밖으로 나가면 제거
        if (projectile.x > GAME_CONFIG.WIDTH + 50) {
          projectile.destroy();
          updateEvent.destroy();
          return;
        }

        // 적 충돌 체크
        this.enemies.children.each((child) => {
          const enemy = child as EnemySprite;
          if (!enemy.active || enemy.lane !== this.currentLane) return true;

          const enemyKey = enemy.name || `enemy_${enemy.x}_${enemy.y}`;
          if (hitEnemies.has(enemyKey)) return true;

          const dist = Math.sqrt(Math.pow(projectile.x - enemy.x, 2) + Math.pow(projectile.y - enemy.y, 2));
          if (dist < 30) {
            hitEnemies.add(enemyKey);

            // 피해 적용
            enemy.hp -= currentDamage;
            this.showDamageNumber(enemy.x, enemy.y - 30, currentDamage, isCrit);
            this.applyHitFeedback(enemy, isCrit);
            this.showPierceImpactEffect(enemy.x, enemy.y); // 관통 피격 이펙트

            if (enemy.hp <= 0) {
              this.killEnemy(enemy);
            }

            // 관통 카운트 감소
            remainingPierces--;
            currentDamage = Math.floor(currentDamage * (1 - damageDecay));

            if (remainingPierces <= 0) {
              projectile.destroy();
              updateEvent.destroy();
              return false;
            }
          }
          return true;
        });
      },
    });

    // 안전 타임아웃
    this.time.delayedCall(3000, () => {
      if (projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  // 폭발 투사체
  private fireExplosiveProjectile(target: EnemySprite, damage: number, isCrit: boolean, radius: number, splashRatio: number): void {
    // Explosive projectile - use red arrow with orange tint
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow_red');
    projectile.setDepth(20);
    projectile.setScale(1.0);
    projectile.setTint(0xff6600);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active ? target.x : projectile.x + 100;
        const targetY = target.active ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Rotate arrow to face target
        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20 || !target.active) {
          hasHit = true;
          updateEvent.destroy();

          const explosionX = projectile.x;
          const explosionY = projectile.y;
          projectile.destroy();

          // 폭발 효과
          this.createExplosion(explosionX, explosionY, radius, damage, splashRatio, isCrit);
          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    this.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        hasHit = true;
        this.createExplosion(projectile.x, projectile.y, radius, damage, splashRatio, isCrit);
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  private createExplosion(x: number, y: number, radius: number, damage: number, splashRatio: number, _isCrit?: boolean): void {
    // 폭발 이펙트
    this.showExplosionEffect(x, y, radius);

    // 범위 내 적에게 피해
    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dist = Math.sqrt(Math.pow(x - enemy.x, 2) + Math.pow(y - enemy.y, 2));
      if (dist <= radius) {
        // 거리에 따른 피해 감소
        const distRatio = 1 - (dist / radius) * 0.5;
        const splashDamage = Math.floor(damage * splashRatio * distRatio);

        enemy.hp -= splashDamage;
        this.showDamageNumber(enemy.x, enemy.y - 30, splashDamage, false);

        if (enemy.hp <= 0) {
          this.killEnemy(enemy);
        }
      }
      return true;
    });
  }

  private showExplosionEffect(x: number, y: number, radius: number): void {
    // Use Tiny Swords explosion sprite
    const explosionKey = Math.random() > 0.5 ? 'explosion_ts_01' : 'explosion_ts_02';
    if (this.textures.exists(explosionKey)) {
      const explosion = this.add.sprite(x, y, explosionKey);
      explosion.setScale(radius / 40); // Scale based on radius
      explosion.setDepth(100);

      this.tweens.add({
        targets: explosion,
        scale: explosion.scale * 1.5,
        alpha: 0,
        duration: 400,
        ease: 'Power2',
        onComplete: () => explosion.destroy(),
      });
    }

    // Fire particles around explosion
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const fireKey = `fire_0${(i % 3) + 1}`;
      if (this.textures.exists(fireKey)) {
        const fire = this.add.sprite(x, y, fireKey);
        fire.setScale(0.3);
        fire.setDepth(99);

        this.tweens.add({
          targets: fire,
          x: x + Math.cos(angle) * radius * 0.8,
          y: y + Math.sin(angle) * radius * 0.8,
          alpha: 0,
          scale: 0.1,
          duration: 300,
          onComplete: () => fire.destroy(),
        });
      }
    }

    // 화면 흔들림
    this.cameras.main.shake(100, 0.01);
  }

  // 분열 투사체
  private fireSplitProjectile(target: EnemySprite, damage: number, isCrit: boolean, splitCount: number, splitRatio: number): void {
    // 먼저 메인 투사체 발사 - use purple arrow
    const projectile = this.add.sprite(this.hero.x, this.hero.y, 'arrow_purple');
    projectile.setDepth(20);
    projectile.setScale(1.0);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active ? target.x : projectile.x + 100;
        const targetY = target.active ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Rotate arrow to face target
        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();

          // 메인 피해
          if (target.active) {
            target.hp -= damage;
            this.showDamageNumber(target.x, target.y - 30, damage, isCrit);
            this.applyHitFeedback(target, isCrit);

            if (target.hp <= 0) {
              this.killEnemy(target);
            }
          }

          // 분열 투사체 생성
          this.createSplitProjectiles(hitX, hitY, damage, splitCount, splitRatio);
          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    this.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  private createSplitProjectiles(x: number, y: number, damage: number, count: number, ratio: number): void {
    const splitDamage = Math.floor(damage * ratio);

    // Play sparkle effect at split point
    if (this.textures.exists('sparkle_0')) {
      const sparkle = this.add.sprite(x, y, 'sparkle_0');
      sparkle.setScale(1.0);
      sparkle.setDepth(21);
      if (this.anims.exists('sparkle_anim')) {
        sparkle.play('sparkle_anim');
        sparkle.once('animationcomplete', () => sparkle.destroy());
      } else {
        this.tweens.add({
          targets: sparkle,
          alpha: 0,
          scale: 1.5,
          duration: 300,
          onComplete: () => sparkle.destroy(),
        });
      }
    }

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const direction = { x: Math.cos(angle), y: Math.sin(angle) };

      // Use arrow sprite for split projectiles
      const proj = this.add.sprite(x, y, 'arrow');
      proj.setDepth(20);
      proj.setScale(0.6);
      proj.setTint(0xff88ff);
      proj.setRotation(angle); // 화살표 방향 설정

      const speed = PROJECTILE_CONFIG.SPEED * 0.8;
      const hitEnemies = new Set<string>();

      const updateEvent = this.time.addEvent({
        delay: 16,
        loop: true,
        callback: () => {
          if (!proj.active) {
            updateEvent.destroy();
            return;
          }

          proj.x += direction.x * speed * (16 / 1000);
          proj.y += direction.y * speed * (16 / 1000);

          // 화면 밖으로 나가면 제거
          if (proj.x < 0 || proj.x > GAME_CONFIG.WIDTH || proj.y < 0 || proj.y > GAME_CONFIG.HEIGHT) {
            proj.destroy();
            updateEvent.destroy();
            return;
          }

          // 적 충돌
          this.enemies.children.each((child) => {
            const enemy = child as EnemySprite;
            if (!enemy.active) return true;

            const key = enemy.name || `enemy_${enemy.x}_${enemy.y}`;
            if (hitEnemies.has(key)) return true;

            const dist = Math.sqrt(Math.pow(proj.x - enemy.x, 2) + Math.pow(proj.y - enemy.y, 2));
            if (dist < 25) {
              hitEnemies.add(key);
              enemy.hp -= splitDamage;
              this.showDamageNumber(enemy.x, enemy.y - 30, splitDamage, false);
              this.showImpactEffect(enemy.x, enemy.y);

              if (enemy.hp <= 0) {
                this.killEnemy(enemy);
              }

              proj.destroy();
              updateEvent.destroy();
              return false;
            }
            return true;
          });
        },
      });

      this.time.delayedCall(1500, () => {
        if (proj.active) {
          proj.destroy();
          updateEvent.destroy();
        }
      });
    }
  }

  // Legacy method - kept for reference, now handled by MagicEffectSystem
  // @ts-expect-error - Legacy code kept for reference
  private _legacyApplyMagicEffectsOnAttack(enemy: EnemySprite, damage: number, _isCrit?: boolean): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      switch (effect.type) {
        case 'magic_chain':
          // 연쇄 번개
          if (effect.chance === undefined || Math.random() < effect.chance) {
            this.applyChainLightning(enemy, damage, effect.chainCount, effect.chainRatio);
          }
          break;

        case 'magic_burn':
          // 화상 효과
          this.applyBurnEffect(enemy, effect.duration, effect.dps, effect.spreadable || false);
          break;

        case 'magic_periodic':
          // 번개 낙인 (3타마다)
          if (effect.effect === 'lightning' && this.attackCounter % effect.interval === 0) {
            const periodicDamage = Math.floor(gameState.getHero().atk * effect.damage);
            enemy.hp -= periodicDamage;
            this.showLightningEffect(enemy.x, enemy.y);
            this.showDamageNumber(enemy.x, enemy.y - 50, periodicDamage, false);

            if (enemy.hp <= 0) {
              this.killEnemy(enemy);
            }
          }
          break;
      }
    }
  }

  private applyChainLightning(source: EnemySprite, damage: number, chainCount: number, ratio: number): void {
    const chained = new Set<string>([source.name || `${source.x}_${source.y}`]);
    let current = source;
    let currentDamage = damage;

    for (let i = 0; i < chainCount; i++) {
      const next = this.findNearestUnchainedEnemy(current, chained, 150);
      if (!next) break;

      const nextKey = next.name || `${next.x}_${next.y}`;
      chained.add(nextKey);

      // 번개 이펙트
      this.showLightningArc(current, next);

      // 피해 적용
      currentDamage = Math.floor(currentDamage * ratio);
      next.hp -= currentDamage;
      this.showDamageNumber(next.x, next.y - 30, currentDamage, false);

      if (next.hp <= 0) {
        this.killEnemy(next);
      }

      current = next;
    }
  }

  protected findNearestUnchainedEnemy(source: EnemySprite, chained: Set<string>, maxDist: number): EnemySprite | null {
    let nearest: EnemySprite | null = null;
    let nearestDist = maxDist;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const key = enemy.name || `${enemy.x}_${enemy.y}`;
      if (chained.has(key)) return true;

      const dist = Math.sqrt(Math.pow(source.x - enemy.x, 2) + Math.pow(source.y - enemy.y, 2));
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  private showLightningArc(from: { x: number; y: number }, to: { x: number; y: number }): void {
    // 지그재그 번개 using sprites
    const segments = 5;
    const particles: Phaser.GameObjects.Sprite[] = [];

    for (let i = 0; i <= segments; i++) {
      const progress = i / segments;
      const targetX = from.x + (to.x - from.x) * progress;
      const targetY = from.y + (to.y - from.y) * progress;
      const offsetX = i > 0 && i < segments ? (Math.random() - 0.5) * 30 : 0;
      const offsetY = i > 0 && i < segments ? (Math.random() - 0.5) * 30 : 0;

      const sparkKey = this.textures.exists('lightning_burst') ? 'lightning_burst' : 'spark';
      if (this.textures.exists(sparkKey)) {
        const spark = this.add.sprite(targetX + offsetX, targetY + offsetY, sparkKey);
        spark.setDepth(100);
        spark.setScale(sparkKey === 'lightning_burst' ? 0.3 : 0.5);
        spark.setTint(0x00ffff);
        particles.push(spark);
      }
    }

    // Lightning burst at endpoints
    if (this.textures.exists('lightning_burst')) {
      const startBurst = this.add.sprite(from.x, from.y, 'lightning_burst');
      startBurst.setScale(0.4);
      startBurst.setTint(0x88ffff);
      startBurst.setDepth(100);
      particles.push(startBurst);

      const endBurst = this.add.sprite(to.x, to.y, 'lightning_burst');
      endBurst.setScale(0.5);
      endBurst.setTint(0x88ffff);
      endBurst.setDepth(100);
      particles.push(endBurst);
    }

    // 페이드 아웃
    this.tweens.add({
      targets: particles,
      alpha: 0,
      duration: 200,
      onComplete: () => particles.forEach((p) => p.destroy()),
    });
  }

  private showLightningEffect(x: number, y: number): void {
    // Use lightning sprite animation
    if (this.textures.exists('lightning_burst_0')) {
      const lightning = this.add.sprite(x, y, 'lightning_burst_0');
      lightning.setScale(1.5);
      lightning.setDepth(100);
      if (this.anims.exists('lightning_burst_anim')) {
        lightning.play('lightning_burst_anim');
        lightning.once('animationcomplete', () => lightning.destroy());
      } else {
        this.tweens.add({
          targets: lightning,
          alpha: 0,
          scale: 2,
          duration: 200,
          onComplete: () => lightning.destroy(),
        });
      }
    } else if (this.textures.exists('lightning_0')) {
      const lightning = this.add.sprite(x, y, 'lightning_0');
      lightning.setScale(1.5);
      lightning.setDepth(100);
      if (this.anims.exists('lightning_anim')) {
        lightning.play('lightning_anim');
        lightning.once('animationcomplete', () => lightning.destroy());
      } else {
        this.tweens.add({
          targets: lightning,
          alpha: 0,
          scale: 2,
          duration: 200,
          onComplete: () => lightning.destroy(),
        });
      }
    }
  }

  private applyBurnEffect(enemy: EnemySprite, duration: number, dps: number, spreadable: boolean): void {
    enemy.burnEffect = {
      endTime: Date.now() + duration,
      dps,
      spreadable,
    };
    enemy.setTint(0xff6600);
  }

  // 화상 효과 업데이트 (update에서 호출)
  // @ts-expect-error - Legacy code kept for reference
  private _legacyUpdateBurnEffects(delta: number): void {
    const currentTime = Date.now();

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || !enemy.burnEffect) return true;

      if (currentTime > enemy.burnEffect.endTime) {
        // 화상 종료
        enemy.burnEffect = undefined;
        if (enemy.isElite) {
          enemy.setTint(COLORS.ELITE_TINT);
        } else {
          enemy.clearTint();
        }
      } else {
        // 틱 피해
        const tickDamage = enemy.burnEffect.dps * (delta / 1000);
        enemy.hp -= tickDamage;

        // 화염 파티클 (간헐적)
        if (Math.random() < 0.1) {
          this.showBurnParticle(enemy);
        }

        // 전염 (spreadable)
        if (enemy.burnEffect.spreadable && Math.random() < 0.02) {
          this.spreadBurn(enemy);
        }

        if (enemy.hp <= 0) {
          this.killEnemy(enemy);
        }
      }
      return true;
    });
  }

  private showBurnParticle(enemy: EnemySprite): void {
    // Use fire sprite for burn particles
    const fireKey = `fire_0${Math.floor(Math.random() * 3) + 1}`;
    const startX = enemy.x + (Math.random() - 0.5) * 20;
    const startY = enemy.y;

    if (this.textures.exists(fireKey)) {
      const particle = this.add.sprite(startX, startY, fireKey);
      particle.setScale(0.4);
      particle.setDepth(99);

      this.tweens.add({
        targets: particle,
        y: startY - 30,
        alpha: 0,
        scaleX: 0.2,
        scaleY: 0.2,
        duration: 400,
        onComplete: () => particle.destroy(),
      });
    } else if (this.textures.exists('spark')) {
      const particle = this.add.sprite(startX, startY, 'spark');
      particle.setScale(0.3);
      particle.setTint(0xff6600);
      particle.setDepth(99);

      this.tweens.add({
        targets: particle,
        y: startY - 30,
        alpha: 0,
        duration: 400,
        onComplete: () => particle.destroy(),
      });
    }
  }

  private spreadBurn(source: EnemySprite): void {
    if (!source.burnEffect) return;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active || enemy === source || enemy.burnEffect) return true;

      const dist = Math.sqrt(Math.pow(source.x - enemy.x, 2) + Math.pow(source.y - enemy.y, 2));
      if (dist < 60) {
        this.applyBurnEffect(enemy, source.burnEffect!.endTime - Date.now(), source.burnEffect!.dps, false);
      }
      return true;
    });
  }

  // 문 방어 효과 (enemyAttackWall에서 호출)
  private applyGateDefenseEffects(enemy: EnemySprite): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'gate_reflect') {
        // 가시 성벽 - 반사 피해
        enemy.hp -= effect.damage;
        this.showDamageNumber(enemy.x, enemy.y - 30, effect.damage, false);

        if (enemy.hp <= 0) {
          this.killEnemy(enemy);
        }
      }
    }
  }

  // 문 오라 효과 업데이트
  // @ts-expect-error - Legacy code kept for reference
  private _legacyUpdateGateAuraEffects(time: number): void {
    const augments = gameState.getAugments();
    const wallX = this.wallX + 20;

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'gate_aura') {
        // 범위 내 적에게 효과 적용
        this.enemies.children.each((child) => {
          const enemy = child as EnemySprite;
          if (!enemy.active) return true;

          const dist = enemy.x - wallX;
          if (dist <= effect.range) {
            if (effect.effect === 'slow' && !enemy.isSlowed) {
              // 슬로우
              enemy.isSlowed = true;
              enemy.slowEndTime = time + 1000;
              enemy.speed = enemy.baseSpeed * (1 - effect.value);
              enemy.setTint(0x8888ff);
            } else if (effect.effect === 'lightning' && effect.interval) {
              // 번개 (주기적)
              if (time - this.gateAuraLastTick >= effect.interval) {
                enemy.hp -= effect.value;
                this.showLightningEffect(enemy.x, enemy.y);
                this.showDamageNumber(enemy.x, enemy.y - 30, effect.value, false);

                if (enemy.hp <= 0) {
                  this.killEnemy(enemy);
                }
              }
            }
          }
          return true;
        });

        // 번개 오라 틱 업데이트
        if (effect.effect === 'lightning' && effect.interval) {
          if (time - this.gateAuraLastTick >= effect.interval) {
            this.gateAuraLastTick = time;
          }
        }
      }
    }
  }

  // 포탑 업데이트
  private updateGateTurret(time: number): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'gate_turret') {
        if (!this.gateTurret) {
          const hero = gameState.getHero();
          this.gateTurret = {
            lastFireTime: 0,
            damage: Math.floor(hero.atk * effect.damage),
            interval: effect.interval,
            knockback: effect.knockback,
          };
        }

        if (time - this.gateTurret.lastFireTime >= this.gateTurret.interval) {
          const target = this.findNearestEnemyToGate();
          if (target) {
            this.fireGateTurret(target);
            this.gateTurret.lastFireTime = time;
          }
        }
      }
    }
  }

  private findNearestEnemyToGate(): EnemySprite | null {
    const wallX = this.wallX + 20;
    let nearest: EnemySprite | null = null;
    let nearestDist = Infinity;

    this.enemies.children.each((child) => {
      const enemy = child as EnemySprite;
      if (!enemy.active) return true;

      const dist = enemy.x - wallX;
      if (dist > 0 && dist < nearestDist) {
        nearestDist = dist;
        nearest = enemy;
      }
      return true;
    });

    return nearest;
  }

  private fireGateTurret(target: EnemySprite): void {
    if (!this.gateTurret) return;

    const startX = this.wallX + 50;
    const startY = target.y;

    // 포탄 이펙트 using fire sprite
    let projectile: Phaser.GameObjects.Sprite;
    const fireKey = `fire_0${Math.floor(Math.random() * 3) + 1}`;
    if (this.textures.exists(fireKey)) {
      projectile = this.add.sprite(startX, startY, fireKey);
      projectile.setScale(1.2);
      projectile.setTint(0xff4400);
    } else if (this.textures.exists('spark')) {
      projectile = this.add.sprite(startX, startY, 'spark');
      projectile.setScale(0.8);
      projectile.setTint(0xff0000);
    } else {
      projectile = this.add.sprite(startX, startY, 'arrow_red');
      projectile.setScale(0.6);
    }
    projectile.setDepth(20);

    this.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      rotation: Math.PI * 2,
      duration: 200,
      ease: 'Power2',
      onComplete: () => {
        projectile.destroy();

        if (target.active && this.gateTurret) {
          target.hp -= this.gateTurret.damage;
          this.showDamageNumber(target.x, target.y - 30, this.gateTurret.damage, false);
          this.showExplosionEffect(target.x, target.y, 50);

          // 넉백
          if (this.gateTurret.knockback) {
            this.tweens.add({
              targets: target,
              x: target.x + 80,
              duration: 150,
              ease: 'Power2',
            });
          }

          if (target.hp <= 0) {
            this.killEnemy(target);
          }
        }
      },
    });
  }

  // 성문 근접 무기 설정 및 업데이트
  private setupGateMelee(): void {
    // 빠른 체크: 증강이 있는지, 이미 필요한 수만큼 생성되었는지 확인
    const meleeAugment = gameState.getAugments().find(a => a.effect.type === 'secondary_melee');
    if (!meleeAugment) return;

    const effect = meleeAugment.effect;
    if (effect.type !== 'secondary_melee') return;
    if (this.gateMeleeBlades.length >= effect.count) return;

    // 필요한 만큼 추가 생성
    const hero = gameState.getHero();
    const bladeCount = effect.count - this.gateMeleeBlades.length;
    const interval = effect.interval || 1000;

    for (let i = 0; i < bladeCount; i++) {
      // 성문 앞에 수비유닛 배치 (각 레인에)
      const laneIndex = (this.gateMeleeBlades.length + i) % 3;
      const lane = LANE_ORDER[laneIndex];
      const y = LANES[lane].y;

      // Use Lancer unit as gate defender
      const blade = this.add.sprite(this.wallX + 80, y, 'gate_defender');
      blade.setScale(0.5);
      blade.setFlipX(true); // Face left toward enemies
      blade.setDepth(10);
      if (this.anims.exists('gate_defender_idle')) {
        blade.play('gate_defender_idle');
      }

      this.gateMeleeBlades.push({
        sprite: blade,
        damage: Math.floor(hero.atk * effect.damage),
        range: effect.range,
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

      // 범위 내 적 찾기
      let attacked = false;
      this.enemies.children.each((child) => {
        const enemy = child as EnemySprite;
        if (!enemy.active || attacked) return true;

        // 성문으로부터의 거리 체크
        const distFromGate = enemy.x - this.wallX;
        if (distFromGate > 0 && distFromGate <= melee.range) {
          // 같은 레인인지 체크
          if (Math.abs(enemy.y - melee.sprite.y) < 80) {
            melee.lastAttackTime = time;
            attacked = true;

            // 공격 이펙트
            this.showMeleeAttackEffect(melee.sprite.x, melee.sprite.y, enemy.x, enemy.y);

            // 피해 적용
            enemy.hp -= melee.damage;
            this.showDamageNumber(enemy.x, enemy.y - 30, melee.damage, false);

            if (enemy.hp <= 0) {
              this.killEnemy(enemy);
            }
          }
        }
        return true;
      });
    });
  }

  private showMeleeAttackEffect(fromX: number, fromY: number, toX: number, toY: number): void {
    // 베기 이펙트 using spark sprites
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const slashParticles: Phaser.GameObjects.Sprite[] = [];

    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const px = fromX + (toX - fromX) * t;
      const py = (fromY - 20) + ((toY + 20) - (fromY - 20)) * t;

      const sparkKey = this.textures.exists('spark') ? 'spark' : 'sparkle_0';
      if (this.textures.exists(sparkKey)) {
        const spark = this.add.sprite(px, py, sparkKey);
        spark.setScale(0.4);
        spark.setTint(0xff8800);
        spark.setRotation(angle);
        spark.setDepth(15);
        slashParticles.push(spark);
      }
    }

    // Impact burst at target
    if (this.textures.exists('lightning_burst')) {
      const impact = this.add.sprite(toX, toY, 'lightning_burst');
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
  }

  // 드론 설정 및 업데이트
  private setupAttackDrones(): void {
    // 빠른 체크: 증강이 있는지, 이미 필요한 수만큼 생성되었는지 확인
    const droneAugment = gameState.getAugments().find(a => a.effect.type === 'secondary_drone');
    if (!droneAugment) return;

    const effect = droneAugment.effect;
    if (effect.type !== 'secondary_drone') return;
    if (this.attackDrones.length >= effect.count) return;

    // 필요한 만큼 추가 생성
    const hero = gameState.getHero();
    const droneCount = effect.count - this.attackDrones.length;

    for (let i = 0; i < droneCount; i++) {
      // 드론 - icon_05 사용 (이미 로드된 애셋)
      const sprite = this.add.sprite(this.hero.x + 50, this.hero.y - 30 - (this.attackDrones.length + i) * 20, 'icon_05');
      sprite.setScale(0.5);
      sprite.setTint(0x00ffff);
      sprite.setDepth(10);

      this.attackDrones.push({
        sprite,
        lastAttackTime: 0,
        damage: Math.floor(hero.atk * effect.damage),
        interval: effect.interval,
      });
    }
  }

  private updateAttackDrones(time: number): void {
    this.attackDrones.forEach((drone, index) => {
      // 영웅 따라다니기
      drone.sprite.x = this.hero.x + 50 + index * 20;
      drone.sprite.y = this.hero.y - 30;

      // 공격 쿨타임 체크
      if (time - drone.lastAttackTime > drone.interval) {
        const target = this.findNearestEnemyInLane();
        if (target) {
          this.fireDroneProjectile(drone, target);
          drone.lastAttackTime = time;
        }
      }
    });
  }

  private fireDroneProjectile(drone: { sprite: Phaser.GameObjects.Sprite; damage: number }, target: EnemySprite): void {
    // Use spark sprite for drone projectile
    const proj = this.add.sprite(drone.sprite.x, drone.sprite.y, 'spark_0');
    proj.setScale(0.35);
    proj.setTint(0x00ff00);
    proj.setDepth(20);

    this.tweens.add({
      targets: proj,
      x: target.x,
      y: target.y,
      duration: 200,
      ease: 'Power2',
      onComplete: () => {
        proj.destroy();
        this.showImpactEffect(target.x, target.y);

        if (target.active) {
          target.hp -= drone.damage;
          this.showDamageNumber(target.x, target.y - 30, drone.damage, false);

          if (target.hp <= 0) {
            this.killEnemy(target);
          }
        }
      },
    });
  }

  // 분신 설정
  private setupMirrorHero(): void {
    if (this.mirrorHero) return; // 이미 생성됨

    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'secondary_mirror') {
        // 영웅 분신 생성 - 영웅 타입에 따라 다른 스프라이트 사용
        const heroType = gameState.getSelectedHeroType();
        const idleTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
        this.mirrorHero = this.add.sprite(this.hero.x - 40, this.hero.y, idleTexture);
        this.mirrorHero.setScale(0.35);
        this.mirrorHero.setAlpha(0.6);
        this.mirrorHero.setTint(0x8888ff);
        this.mirrorHero.setDepth(9);
        if (this.anims.exists(idleTexture)) {
          this.mirrorHero.play(idleTexture);
        }
        break;
      }
    }
  }

  // 분신 업데이트
  private updateMirrorHero(time: number): void {
    if (!this.mirrorHero) return;

    const mirrorAugment = this.getAugmentByType('secondary_mirror');
    if (!mirrorAugment || mirrorAugment.effect.type !== 'secondary_mirror') return;

    const effect = mirrorAugment.effect;
    const hero = gameState.getHero();

    // 영웅 따라다니기
    this.mirrorHero.y = this.hero.y;

    // 분신 공격 (영웅 공격 속도의 일정 비율)
    const mirrorAttackInterval = 1000 / (hero.atkSpeed * effect.atkSpeedRatio);
    const lastMirrorAttack = (this.mirrorHero.getData('lastAttack') as number) || 0;

    if (time - lastMirrorAttack >= mirrorAttackInterval) {
      this.mirrorHero.setData('lastAttack', time);

      // 같은 레인의 적 찾기
      const target = this.findNearestEnemyInLane();
      if (target) {
        const damage = Math.floor(hero.atk * effect.damageRatio);
        const isCrit = false; // 분신은 크리티컬 없음

        // 분신도 영웅과 동일한 투사체 증강 사용
        const projectileAugment = this.getProjectileAugment();
        if (projectileAugment) {
          this.fireMirrorAugmentedProjectile(target, damage, isCrit, projectileAugment);
        } else {
          this.showTrackingProjectile(this.mirrorHero.x, this.mirrorHero.y, target, damage, isCrit);
        }
      }
    }
  }

  // 분신용 증강 투사체 (분신 위치에서 발사)
  private fireMirrorAugmentedProjectile(target: EnemySprite, damage: number, isCrit: boolean, augment: { effect: AugmentEffect }): void {
    const effect = augment.effect;
    const mirrorX = this.mirrorHero?.x ?? this.hero.x;
    const mirrorY = this.mirrorHero?.y ?? this.hero.y;

    switch (effect.type) {
      case 'projectile_multi':
        // 다중 사격 - 분신 위치에서 발사
        {
          const adjustedDamage = Math.floor(damage * effect.damageRatio);
          for (let i = 0; i < effect.count; i++) {
            const angleOffset = effect.spread ? (i - (effect.count - 1) / 2) * effect.spread : 0;
            const offsetY = Math.tan(angleOffset * Math.PI / 180) * 100;
            this.time.delayedCall(i * 50, () => {
              if (target.active) {
                this.showTrackingProjectile(mirrorX, mirrorY + offsetY, target, adjustedDamage, false);
              }
            });
          }
        }
        break;
      case 'projectile_pierce':
        // 관통 투사체 - 분신 위치에서 발사
        this.fireMirrorPiercing(mirrorX, mirrorY, damage, isCrit, effect.pierceCount, effect.damageDecay);
        break;
      case 'projectile_explosive':
        // 폭발 투사체 - 분신 위치에서 발사
        this.fireMirrorExplosive(mirrorX, mirrorY, target, damage, isCrit, effect.radius, effect.splashRatio);
        break;
      case 'projectile_split':
        // 분열 투사체 - 분신 위치에서 발사
        this.fireMirrorSplit(mirrorX, mirrorY, target, damage, isCrit, effect.splitCount, effect.splitRatio);
        break;
      default:
        this.showTrackingProjectile(mirrorX, mirrorY, target, damage, isCrit);
    }
  }

  private fireMirrorPiercing(startX: number, startY: number, damage: number, isCrit: boolean, pierceCount: number, damageDecay: number): void {
    this.projectileIdCounter++;
    let currentDamage = damage;
    let remainingPierces = pierceCount;
    const hitEnemies = new Set<string>();

    const projectile = this.add.sprite(startX, startY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.8);
    projectile.setTint(0x00ffff);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasExpired = false;

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasExpired || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        projectile.x += speed * (16 / 1000);

        if (projectile.x > GAME_CONFIG.WIDTH) {
          projectile.destroy();
          updateEvent.destroy();
          return;
        }

        this.enemies.children.each((child) => {
          const enemy = child as EnemySprite;
          if (!enemy.active) return true;

          const key = enemy.name || `enemy_${enemy.x}_${enemy.y}`;
          if (hitEnemies.has(key)) return true;

          const dist = Math.sqrt(Math.pow(projectile.x - enemy.x, 2) + Math.pow(projectile.y - enemy.y, 2));
          if (dist < 25) {
            hitEnemies.add(key);
            enemy.hp -= currentDamage;
            this.showDamageNumber(enemy.x, enemy.y - 30, currentDamage, isCrit);
            this.showImpactEffect(enemy.x, enemy.y);

            if (enemy.hp <= 0) {
              this.killEnemy(enemy);
            }

            remainingPierces--;
            currentDamage = Math.floor(currentDamage * (1 - damageDecay));

            if (remainingPierces <= 0) {
              projectile.destroy();
              updateEvent.destroy();
              hasExpired = true;
              return false;
            }
          }
          return true;
        });
      },
    });

    this.time.delayedCall(3000, () => {
      if (!hasExpired && projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  private fireMirrorExplosive(startX: number, startY: number, target: EnemySprite, damage: number, isCrit: boolean, radius: number, splashRatio: number): void {
    const projectile = this.add.sprite(startX, startY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.9);
    projectile.setTint(0xff6600);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active ? target.x : projectile.x + 100;
        const targetY = target.active ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();

          this.showExplosionEffect(hitX, hitY, radius);

          this.enemies.children.each((child) => {
            const enemy = child as EnemySprite;
            if (!enemy.active) return true;

            const enemyDist = Math.sqrt(Math.pow(hitX - enemy.x, 2) + Math.pow(hitY - enemy.y, 2));
            if (enemyDist <= radius) {
              const isCenterHit = enemy === target;
              const finalDamage = isCenterHit ? damage : Math.floor(damage * splashRatio);

              enemy.hp -= finalDamage;
              this.showDamageNumber(enemy.x, enemy.y - 30, finalDamage, isCrit && isCenterHit);
              this.showImpactEffect(enemy.x, enemy.y);

              if (enemy.hp <= 0) {
                this.killEnemy(enemy);
              }
            }
            return true;
          });

          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    this.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  private fireMirrorSplit(startX: number, startY: number, target: EnemySprite, damage: number, isCrit: boolean, splitCount: number, splitRatio: number): void {
    const projectile = this.add.sprite(startX, startY, 'arrow_purple');
    projectile.setDepth(20);
    projectile.setScale(1.0);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active ? target.x : projectile.x + 100;
        const targetY = target.active ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();

          if (target.active) {
            target.hp -= damage;
            this.showDamageNumber(target.x, target.y - 30, damage, isCrit);
            this.applyHitFeedback(target, isCrit);

            if (target.hp <= 0) {
              this.killEnemy(target);
            }
          }

          this.createSplitProjectiles(hitX, hitY, damage, splitCount, splitRatio);
          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    this.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        projectile.destroy();
        updateEvent.destroy();
      }
    });
  }

  // 유성우 업데이트
  // @ts-expect-error - Legacy code kept for reference
  private _legacyUpdateMeteorShower(time: number): void {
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

  // 유성 생성
  private spawnMeteors(damageMultiplier: number): void {
    const meteorCount = 5;
    const hero = gameState.getHero();
    const damage = Math.floor(hero.atk * damageMultiplier);

    for (let i = 0; i < meteorCount; i++) {
      this.time.delayedCall(i * 200, () => {
        // 랜덤 위치에 유성 낙하
        const targetX = this.wallX + 100 + Math.random() * (GAME_CONFIG.WIDTH - this.wallX - 150);
        const targetY = LANES[LANE_ORDER[Math.floor(Math.random() * 3)]].y;
        const startX = targetX - 100;
        const startY = -50;

        // 유성 스프라이트 (fire 사용)
        const fireKey = `fire_0${(i % 3) + 1}`;
        let meteor: Phaser.GameObjects.Sprite;
        if (this.textures.exists(fireKey)) {
          meteor = this.add.sprite(startX, startY, fireKey);
          meteor.setScale(1.5);
        } else {
          meteor = this.add.sprite(startX, startY, 'spark_0');
          meteor.setScale(1.0);
          meteor.setTint(0xff6600);
        }
        meteor.setDepth(100);
        meteor.setRotation(Math.PI / 4); // 대각선 방향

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
            this.showExplosionEffect(targetX, targetY, 60);

            // 범위 내 적에게 피해
            this.enemies.children.each((child) => {
              const enemy = child as EnemySprite;
              if (!enemy.active) return true;

              const dist = Phaser.Math.Distance.Between(targetX, targetY, enemy.x, enemy.y);
              if (dist <= 80) {
                enemy.hp -= damage;
                this.showDamageNumber(enemy.x, enemy.y - 30, damage, false);

                if (enemy.hp <= 0) {
                  this.killEnemy(enemy);
                }
              }
              return true;
            });
          },
        });
      });
    }
  }

  // 기세 스택 처리
  private onEnemyKilled(): void {
    const momentumAugment = this.getAugmentByType('on_kill');
    if (momentumAugment && momentumAugment.effect.type === 'on_kill') {
      const effect = momentumAugment.effect;
      if (effect.effect === 'atk_stack') {
        const maxStack = effect.maxStack || 20;
        if (this.momentumStacks < maxStack) {
          this.momentumStacks++;
        }
      }
    }
  }

  // 문 HP 재생 효과
  private updateGateRegen(delta: number): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'gate_regen') {
        const gate = gameState.getGate();

        // 초당 재생량을 delta(ms)에 맞게 계산
        const regenAmount = effect.hpPerSec * (delta / 1000);

        // 최대 HP를 넘지 않도록 재생
        if (gate.hp < gate.maxHp) {
          gameState.healGate(regenAmount);
        }
      }
    }
  }

  shutdown(): void {
    eventManager.removeAllListeners('gate:destroyed');
    eventManager.removeAllListeners('hero:lane_changed');
    eventManager.removeAllListeners('hero:skill_used');

    // 증강 오브젝트 정리
    this.gateMeleeBlades.forEach(melee => melee.sprite.destroy());
    this.gateMeleeBlades = [];
    this.attackDrones.forEach(drone => drone.sprite.destroy());
    this.attackDrones = [];
    if (this.mirrorHero) {
      this.mirrorHero.destroy();
      this.mirrorHero = undefined;
    }
  }
}
