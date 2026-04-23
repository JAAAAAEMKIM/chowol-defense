// BaseGameWorld - Shared rendering components for Game and Practice worlds
// Contains all visual logic common to both modes

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, COLORS, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT } from '../domain/constants/BalanceConstants';
import { EffectSystem } from '../systems/EffectSystem';
import { getHeroRenderConfig, getEnemyRenderConfig } from '../domain/constants/HeroRenderConfig';
import type { EnemyModel } from '../domain/models/EnemyModel';
import type { SkillKey } from '../domain/data/SkillData';
import type { Lane } from '../domain/interfaces/types';

export abstract class BaseGameWorld extends Phaser.Scene {
  // Domain
  protected gameController!: GameController;

  // Visual Systems
  protected effectSystem!: EffectSystem;

  // Sprites
  protected heroSprite!: Phaser.GameObjects.Sprite;
  protected enemySprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  protected enemyProjectileSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  protected heroProjectileSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  protected enemyHealthBars: Map<string, Phaser.GameObjects.Graphics> = new Map();

  // Wall
  protected wallGraphics!: Phaser.GameObjects.Graphics;

  // State
  protected isPaused: boolean = false;
  protected totalKills: number = 0;

  // Knight W buff aura
  protected buffAura: Phaser.GameObjects.Graphics | null = null;

  // Hero movement animation tracking
  protected isMovingLane: boolean = false;

  constructor(config: Phaser.Types.Scenes.SettingsConfig) {
    super(config);
  }

  // =============================================
  // LIFECYCLE - children call super.create() / super.update()
  // =============================================

  create(): void {
    this.effectSystem = new EffectSystem(this);
    this.createBackground();
    this.createDecorations();
    this.createLaneVisuals();
    this.createWall();
    this.createFloorTiles();
    this.createTowers();
    this.createHero();
    this.createHUD();
  }

  update(_time: number, delta: number): void {
    if (!this.gameController || this.gameController.isGameOver() || this.isPaused) return;

    const result = this.gameController.tick(delta);
    this.processEvents(result.events);
    this.syncEnemies();
    this.syncEnemyProjectiles();
    this.syncHeroProjectiles();
    this.syncHero();
    this.updateHUD();
    this.updateWallVisual();
  }

  // =============================================
  // ABSTRACT - children MUST implement
  // =============================================

  protected abstract createHUD(): void;
  protected abstract updateHUD(): void;

  // =============================================
  // BACKGROUND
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

  // =============================================
  // DECORATIONS
  // =============================================

  protected createDecorations(): void {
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
  // LANE VISUALS
  // =============================================

  protected createLaneVisuals(): void {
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
  // WALL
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

  protected createFloorTiles(): void {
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

  protected createTowers(): void {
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

  protected updateWallVisual(): void {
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
  // HERO
  // =============================================

  protected createHero(): void {
    const heroType = this.gameController.getHeroType();
    const renderConfig = getHeroRenderConfig(heroType);
    const heroX = DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset;

    this.heroSprite = this.add.sprite(heroX, LANES.mid.y, renderConfig.idleTexture);
    this.heroSprite.setDepth(10);
    this.heroSprite.setScale(renderConfig.scale);
    this.heroSprite.setOrigin(0.5, 0.75); // lower-body at lane center

    if (this.anims.exists(renderConfig.idleTexture)) {
      this.heroSprite.play(renderConfig.idleTexture);
    }
  }

  protected syncHero(): void {
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;
    // If not animating, snap position
    if (!this.isMovingLane && Math.abs(this.heroSprite.y - targetY) > 1) {
      this.heroSprite.y = targetY;
    }
  }

  // =============================================
  // SKILL USAGE
  // =============================================

  protected tryUseSkill(key: SkillKey): void {
    const hero = this.gameController.getHero();
    if (!hero.isSkillReady(key)) return;

    const events = this.gameController.useSkill(key);
    this.showSkillEffect(key);
    if (events.length > 0) {
      this.processEvents(events);
    }
  }

  protected showSkillEffect(key: SkillKey): void {
    const heroType = this.gameController.getHeroType();
    const heroX = this.heroSprite.x;
    const heroY = this.heroSprite.y;
    const lane = this.gameController.getHeroLane();
    const effectKey = `${heroType}_${key.toLowerCase()}`;

    const effectMap: Record<string, () => void> = {
      'knight_q': () => this.effectSystem.showKnightQEffect(heroX, heroY, lane),
      'knight_w': () => {
        this.effectSystem.showKnightWEffect(heroX, heroY);
        this.showBuffAura();
      },
      'knight_e': () => this.effectSystem.showKnightEEffect(heroY),
      'knight_r': () => this.effectSystem.showKnightREffect(),
      'archer_q': () => this.effectSystem.showArcherQEffect(heroX, heroY),
      'archer_w': () => this.effectSystem.showArcherWEffect(heroX, heroY),
      'archer_e': () => this.effectSystem.showArcherEEffect(),
      'archer_r': () => this.effectSystem.showArcherREffect(),
    };

    const effectFn = effectMap[effectKey];
    if (effectFn) effectFn();
  }

  protected showBuffAura(): void {
    if (this.buffAura) this.buffAura.destroy();
    this.buffAura = this.add.graphics();
    this.buffAura.setDepth(9);

    this.buffAura.fillStyle(0xffd700, 0.15);
    this.buffAura.fillCircle(0, 0, 60);
    this.buffAura.fillStyle(0xffd700, 0.25);
    this.buffAura.fillCircle(0, 0, 40);
    this.buffAura.fillStyle(0xffff00, 0.4);
    this.buffAura.fillCircle(0, 0, 20);

    this.buffAura.setPosition(this.heroSprite.x, this.heroSprite.y);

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

    this.heroSprite.setTint(0xffd700);
    this.time.delayedCall(3000, () => {
      this.heroSprite.clearTint();
    });
  }

  // =============================================
  // HERO ATTACK
  // =============================================

  protected playHeroAttack(targetId: string, windupMs?: number): void {
    const renderConfig = getHeroRenderConfig(this.gameController.getHeroType());

    if (this.anims.exists(renderConfig.attackTexture)) {
      const anim = this.anims.get(renderConfig.attackTexture);
      // Scale frame rate so the animation completes within windupMs (공속과 연동).
      const frameRate = windupMs && anim && anim.frames.length > 0
        ? (anim.frames.length * 1000) / windupMs
        : 12;
      this.heroSprite.play({ key: renderConfig.attackTexture, frameRate });
      this.heroSprite.once('animationcomplete', () => {
        if (this.anims.exists(renderConfig.idleTexture)) {
          this.heroSprite.play(renderConfig.idleTexture);
        }
      });
    }

    // Melee slash effect (non-ranged heroes)
    if (!renderConfig.isRanged) {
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
  // PROJECTILE TRAIL (archer)
  // =============================================

  protected showProjectileTrail(targetX: number, targetY: number): void {
    const heroX = this.heroSprite.x;
    const heroY = this.heroSprite.y;

    // Main projectile
    if (this.textures.exists('arrow')) {
      const proj = this.add.sprite(heroX, heroY, 'arrow');
      proj.setDepth(20);
      proj.setScale(2.4);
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
          trail.setScale(0.9 - i * 0.15);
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
          // Legacy event — animation is now triggered by hero_attack_windup (scaled to
          // current attack speed). This branch is a no-op to avoid double-play.
          break;
        case 'hero_attack_windup':
          this.playHeroAttack(event.targetId, event.windupMs);
          break;
        case 'enemy_split':
          break;
        case 'lane_shift':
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
        case 'enemy_projectile_spawned':
          this.onEnemyProjectileSpawned(event);
          break;
        case 'enemy_projectile_hit_gate':
        case 'enemy_projectile_expired':
          this.onEnemyProjectileEnded(event.projectileId);
          break;
        case 'hero_projectile_spawned':
          this.onHeroProjectileSpawned(event);
          break;
        case 'hero_projectile_hit':
          this.onHeroProjectileHit(event);
          break;
        default:
          this.onGameEvent(event);
          break;
      }
    }
  }

  // =============================================
  // ENEMY PROJECTILES (§4.6 ranged attacks)
  // =============================================

  protected onEnemyProjectileSpawned(event: { projectileId: string; x: number; y: number; lane: Lane }): void {
    const texKey = this.textures.exists('arrow_red') ? 'arrow_red' : 'arrow';
    const sprite = this.add.sprite(event.x, event.y, texKey);
    sprite.setDepth(6);
    // Ranged projectiles travel leftward (toward gate). Flip so arrow points left.
    sprite.setFlipX(true);
    sprite.setScale(0.8);
    this.enemyProjectileSprites.set(event.projectileId, sprite);
  }

  protected onEnemyProjectileEnded(projectileId: string): void {
    const sprite = this.enemyProjectileSprites.get(projectileId);
    if (!sprite) return;
    this.effectSystem.showImpact(sprite.x, sprite.y, { scale: 0.6 });
    sprite.destroy();
    this.enemyProjectileSprites.delete(projectileId);
  }

  // =============================================
  // HERO PROJECTILES (freeze ball for bride)
  // =============================================

  protected onHeroProjectileSpawned(event: { projectileId: string; x: number; y: number }): void {
    const texKey = this.textures.exists('freeze_ball') ? 'freeze_ball' : 'arrow';
    const sprite = this.add.sprite(event.x, event.y, texKey);
    sprite.setDepth(7);
    sprite.setScale(1.0);
    if (this.anims.exists('freeze_ball_fly')) {
      sprite.play('freeze_ball_fly');
    }
    this.heroProjectileSprites.set(event.projectileId, sprite);
  }

  protected onHeroProjectileHit(event: { projectileId: string; targetId: string; x: number; y: number }): void {
    const sprite = this.heroProjectileSprites.get(event.projectileId);
    if (sprite) {
      sprite.destroy();
      this.heroProjectileSprites.delete(event.projectileId);
    }
    // Aim impact at target's BODY (mid of sprite) rather than feet.
    const targetSprite = this.enemySprites.get(event.targetId);
    const impactX = targetSprite ? targetSprite.x : event.x;
    const impactY = targetSprite
      ? targetSprite.y - targetSprite.displayHeight * 0.4  // ~body center
      : event.y;
    if (this.anims.exists('freeze_impact_burst')) {
      const impact = this.add.sprite(impactX, impactY, 'freeze_impact');
      impact.setDepth(8);
      impact.setScale(1.2);
      impact.play('freeze_impact_burst');
      impact.once('animationcomplete', () => impact.destroy());
    } else {
      this.effectSystem.showImpact(impactX, impactY, { scale: 0.8 });
    }
  }

  protected syncHeroProjectiles(): void {
    const projectiles = this.gameController.getHeroProjectiles();
    const live = new Set(projectiles.map(p => p.id));
    for (const p of projectiles) {
      const sprite = this.heroProjectileSprites.get(p.id);
      if (sprite) {
        sprite.x = p.x;
        sprite.y = p.y;
      }
    }
    for (const [id, sprite] of this.heroProjectileSprites) {
      if (!live.has(id)) {
        sprite.destroy();
        this.heroProjectileSprites.delete(id);
      }
    }
  }

  protected syncEnemyProjectiles(): void {
    const projectiles = this.gameController.getEnemyProjectiles();
    const live = new Set(projectiles.map(p => p.id));
    for (const p of projectiles) {
      const sprite = this.enemyProjectileSprites.get(p.id);
      if (sprite) {
        sprite.x = p.x;
        sprite.y = p.y;
      }
    }
    // Safety cleanup: any sprite whose projectile no longer exists.
    for (const [id, sprite] of this.enemyProjectileSprites) {
      if (!live.has(id)) {
        sprite.destroy();
        this.enemyProjectileSprites.delete(id);
      }
    }
  }

  // Hook for child-specific event processing (level_up, game_over, etc.)
  protected onGameEvent(_event: GameEvent): void {
    // Override in children
  }

  // =============================================
  // ENEMY SPAWN
  // =============================================

  protected onEnemySpawned(event: { enemyId: string; enemyType: string; isElite: boolean; x: number; y: number; lane?: Lane }): void {
    const enemyConfig = getEnemyRenderConfig(event.enemyType);
    const runKey = enemyConfig.runTexture;
    const fallbackKey = `enemy_${event.enemyType}`;
    const textureKey = this.textures.exists(runKey) ? runKey : (this.textures.exists(fallbackKey) ? fallbackKey : 'enemy_basic_run');

    // State-machine enemies use origin(0.5, 1.0) + visual lane center so feet land at lane center.
    const useStateMachine = !!enemyConfig.stateMachine;
    const displayY = useStateMachine && event.lane ? this.getLaneFootY(event.lane) : event.y;

    const sprite = this.add.sprite(event.x, displayY, textureKey);
    sprite.setDepth(5);
    sprite.setFlipX(true);
    sprite.setOrigin(0.5, useStateMachine ? 1.0 : 0.75);

    // Use config scale for animated sprites, 3x for fallback
    const useAnimated = this.textures.exists(runKey);
    const baseScale = useAnimated ? enemyConfig.scale : 4.5;

    if (event.isElite) {
      sprite.setTint(COLORS.ELITE_TINT);
      sprite.setScale(baseScale * 1.5);
    } else {
      sprite.setScale(baseScale);
    }

    // Initial animation — state machine enemies start in walk, legacy enemies in run.
    const initialAnim = enemyConfig.stateMachine ? enemyConfig.stateMachine.walkKey : runKey;
    if (this.anims.exists(initialAnim)) {
      sprite.play(initialAnim);
    }

    this.enemySprites.set(event.enemyId, sprite);

    // Health bar
    const healthBar = this.add.graphics();
    healthBar.setDepth(15);
    this.enemyHealthBars.set(event.enemyId, healthBar);
  }

  // =============================================
  // ENEMY DAMAGED
  // =============================================

  protected onEnemyDamaged(event: { enemyId: string; damage: number; isCrit: boolean }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite) return;

    // Damage number via EffectSystem
    this.effectSystem.showDamageNumber(sprite.x, sprite.y - 30, event.damage, event.isCrit);

    // White flash is universal.
    sprite.setTint(0xffffff);

    // State-machine enemies: model handles knockback via enterAttacked + tickKnockback;
    // syncEnemies will drive position + 'attacked' anim. Skip the manual tween to avoid fighting it.
    const enemy = this.gameController.getEnemies().find(e => e.id === event.enemyId);
    const config = enemy ? getEnemyRenderConfig(enemy.type) : null;
    if (!config?.stateMachine) {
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
      if (event.isCrit) {
        this.tweens.add({
          targets: sprite,
          y: sprite.y - 5,
          duration: 50,
          yoyo: true,
          repeat: 2,
        });
      }
    } else {
      // Restore tint after brief flash; state-machine anim switch happens in syncEnemies.
      this.time.delayedCall(80, () => {
        if (sprite.active) this.restoreEnemyTint(event.enemyId);
      });
    }

    // Ranged hero no longer needs the legacy projectile trail — freeze_ball is
    // now a real projectile sprite (see onHeroProjectileSpawned/Hit).
  }

  private restoreEnemyTint(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (!sprite) return;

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

  protected onEnemyKilled(event: { enemyId: string }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite || !sprite.active) return;

    // State-machine enemies: syncEnemies drives death anim + blink; keep sprite in map
    // until the model is removed from GameController (at 2000ms despawn).
    const enemy = this.gameController.getEnemies().find(e => e.id === event.enemyId);
    const config = enemy ? getEnemyRenderConfig(enemy.type) : null;

    // Legacy enemies get the yellow showImpact burst here. State-machine ones don't
    // because freeze_impact / death animation already provides the feedback.
    if (!config?.stateMachine) {
      this.effectSystem.showImpact(sprite.x, sprite.y, { scale: 1.0 });
    }

    if (config?.stateMachine) {
      // No tween here — death anim + blink are handled per-tick by syncEnemies.
      // Health bar hidden while dying.
      const hb = this.enemyHealthBars.get(event.enemyId);
      if (hb) {
        hb.destroy();
        this.enemyHealthBars.delete(event.enemyId);
      }
      return;
    }

    this.enemySprites.delete(event.enemyId);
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
    if (this.wallGraphics) {
      this.wallGraphics.setAlpha(0.5);
      this.time.delayedCall(100, () => {
        if (this.wallGraphics) this.wallGraphics.setAlpha(1);
      });
    }
  }

  // =============================================
  // SPECIAL EVENTS
  // =============================================

  private onBerserk(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      sprite.setTint(0xff0000);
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
      sprite.setTint(0xc0c0c0);
    }
  }

  private onReflectEnd(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      this.restoreEnemyTint(enemyId);
    }
  }

  private onPortalCreated(position: { x: number; y: number }, _lane: Lane): void {
    const portal = this.add.graphics();
    portal.setDepth(4);
    portal.fillStyle(0x9b59b6, 0.6);
    portal.fillCircle(position.x, position.y, 25);
    portal.lineStyle(3, 0xbb77dd, 1);
    portal.strokeCircle(position.x, position.y, 25);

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
  // SYNC (enemy positions + health bars)
  // =============================================

  protected syncEnemies(): void {
    const enemies = this.gameController.getEnemies();
    const enemyMap = new Map(enemies.map(e => [e.id, e]));
    const elapsed = this.gameController.getElapsedMs();

    for (const [id, sprite] of this.enemySprites) {
      const enemy = enemyMap.get(id);
      const config = enemy ? getEnemyRenderConfig(enemy.type) : null;

      // Enemy removed from controller → destroy sprite (state-machine: after 2000ms despawn).
      if (!enemy) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      // Legacy path: non-state-machine enemies destroy on HP 0.
      if (!config?.stateMachine && !enemy.isAlive()) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      // Position sync (model handles knockback during 'attacked').
      const pos = enemy.getPosition();
      sprite.x = pos.x;
      // State-machine enemies: override Y to visual lane center (feet-aligned).
      sprite.y = config?.stateMachine ? this.getLaneFootY(enemy.getLane()) : pos.y;

      // State-machine enemies: drive animation by current animState + blink in dying phase 2.
      if (config?.stateMachine) {
        this.syncStateMachineAnim(sprite, enemy, config.stateMachine, elapsed);
      }

      if (enemy.isFrozen()) {
        sprite.setTint(0x00ffff);
      } else if (enemy.isSlowed()) {
        sprite.setTint(0x888888);
      } else if (enemy.hasBurn()) {
        sprite.setTint(0xff6600);
      }

      if (enemy.isAlive()) {
        this.updateEnemyHealthBar(id, enemy.getHp(), enemy.getMaxHp(), pos.x, pos.y, enemy.isElite);
      }
    }

    for (const enemy of enemies) {
      if (!this.enemySprites.has(enemy.id) && enemy.isAlive()) {
        const pos = enemy.getPosition();
        this.onEnemySpawned({
          enemyId: enemy.id,
          enemyType: enemy.type,
          isElite: enemy.isElite,
          x: pos.x,
          y: pos.y,
          lane: enemy.getLane(),
        });
      }
    }
  }

  /** Visual lane foot-Y: centers between the lane's drawn divider lines so the
   *  sprite's feet (origin at bottom) align with the middle of the visible lane.
   *  Used for state-machine enemies to decouple render from the model's LANE_Y
   *  (which doesn't match the visual divider positioning). */
  protected getLaneFootY(lane: Lane): number {
    const div = LAYOUT.GAME_AREA_PX / 6;  // divider offset used in createLanes
    switch (lane) {
      case 'top':    return (LAYOUT.GAME_AREA_START_Y + LANES.top.y + div) / 2;
      case 'mid':    return (LANES.top.y + div + LANES.mid.y + div) / 2;
      case 'bottom': return (LANES.mid.y + div + LAYOUT.GAME_AREA_START_Y + LAYOUT.GAME_AREA_PX) / 2;
    }
  }

  /** GDD §4.7: Switch sprite animation per enemy state + alpha blink during dying phase 2. */
  private syncStateMachineAnim(
    sprite: Phaser.GameObjects.Sprite,
    enemy: EnemyModel,
    sm: NonNullable<ReturnType<typeof getEnemyRenderConfig>['stateMachine']>,
    nowMs: number,
  ): void {
    const state = enemy.getAnimState();
    const targetKey =
      state === 'walking'   ? sm.walkKey :
      state === 'attacking' ? sm.attackKey :
      state === 'attacked'  ? sm.attackedKey :
      /* dying */             sm.deathKey;

    const currentKey = sprite.anims.currentAnim?.key;
    if (currentKey !== targetKey && this.anims.exists(targetKey)) {
      // `true` = ignoreIfPlaying=false so same-key replays are fine; walking→attack still snaps.
      sprite.play(targetKey, true);
    }

    // Dying: after the 800ms death anim finishes, freeze on last frame. After 1000ms, blink alpha at 8Hz.
    if (state === 'dying') {
      const elapsedInState = enemy.getStateElapsedMs(nowMs);
      if (elapsedInState >= 1000) {
        // 8Hz flicker: alpha toggles every 1/(2*8) = 62.5ms.
        const on = Math.floor(elapsedInState / 62.5) % 2 === 0;
        sprite.setAlpha(on ? 1 : 0.3);
      } else {
        sprite.setAlpha(1);
      }
    } else if (sprite.alpha !== 1) {
      sprite.setAlpha(1);
    }
  }

  protected updateEnemyHealthBar(id: string, hp: number, maxHp: number, x: number, _y: number, isElite: boolean): void {
    const bar = this.enemyHealthBars.get(id);
    if (!bar) return;

    bar.clear();
    const barWidth = 40;
    const barHeight = 5;
    const bx = x - barWidth / 2;
    const sprite = this.enemySprites.get(id);
    // Anchor the bar above the sprite's top edge regardless of origin setting.
    // sprite top = sprite.y - displayHeight * originY (applies to 0.75 and 1.0).
    const topY = sprite
      ? sprite.y - sprite.displayHeight * sprite.originY
      : _y - 26;  // fallback (~old behavior)
    const by = topY - barHeight - 5;

    bar.fillStyle(0x333333, 0.8);
    bar.fillRect(bx, by, barWidth, barHeight);

    const ratio = Math.max(0, hp / maxHp);
    bar.fillStyle(isElite ? COLORS.ELITE_TINT : 0x00ff00, 1);
    bar.fillRect(bx, by, barWidth * ratio, barHeight);
  }

  // =============================================
  // INPUT (shared keyboard setup)
  // =============================================

  protected setupInput(): void {
    // Lane movement (keyboard)
    this.input.keyboard?.on('keydown-UP', () => {
      if (this.isMovingLane) return;
      this.gameController.moveHeroUp();
      this.animateHeroMove();
    });
    this.input.keyboard?.on('keydown-DOWN', () => {
      if (this.isMovingLane) return;
      this.gameController.moveHeroDown();
      this.animateHeroMove();
    });

    // Skills (keyboard)
    this.input.keyboard?.on('keydown-Q', () => this.tryUseSkill('Q'));
    this.input.keyboard?.on('keydown-W', () => this.tryUseSkill('W'));
    this.input.keyboard?.on('keydown-E', () => this.tryUseSkill('E'));
    this.input.keyboard?.on('keydown-R', () => this.tryUseSkill('R'));
  }

  protected animateHeroMove(): void {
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
  }

  // =============================================
  // CLEANUP
  // =============================================

  shutdown(): void {
    this.enemySprites.forEach(s => s.destroy());
    this.enemySprites.clear();
    this.enemyHealthBars.forEach(h => h.destroy());
    this.enemyHealthBars.clear();
    this.enemyProjectileSprites.forEach(s => s.destroy());
    this.enemyProjectileSprites.clear();
    this.heroProjectileSprites.forEach(s => s.destroy());
    this.heroProjectileSprites.clear();
  }
}
