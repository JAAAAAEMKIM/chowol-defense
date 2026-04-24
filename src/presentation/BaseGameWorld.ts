// BaseGameWorld - Shared rendering components for Game and Practice worlds
// Contains all visual logic common to both modes

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, LANE_ORDER, LAYOUT } from '../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT } from '../domain/constants/BalanceConstants';
import type { SkillKey } from '../domain/data/SkillData';
import type {
  Augment,
  StatUpgrade,
  HeroSnapshot,
  GateSnapshot,
  SessionSnapshot,
  Lane,
  HeroType,
  EnemyType,
} from '../domain/interfaces/types';
import type { IWorld, WorldEventListener } from './interfaces/IWorld';

import { EffectRenderer } from './renderers/EffectRenderer';
import { EnemyRenderer } from './renderers/EnemyRenderer';
import { ProjectileRenderer } from './renderers/ProjectileRenderer';
import { HeroRenderer } from './renderers/HeroRenderer';
import type { IRenderer } from './renderers/IRenderer';

export abstract class BaseGameWorld extends Phaser.Scene implements IWorld {
  // Domain
  protected gameController!: GameController;

  // Renderers
  protected effectRenderer!: EffectRenderer;
  protected enemyRenderer!: EnemyRenderer;
  protected projectileRenderer!: ProjectileRenderer;
  protected heroRenderer!: HeroRenderer;
  private renderers: IRenderer[] = [];

  // Wall
  protected wallGraphics!: Phaser.GameObjects.Graphics;

  // State
  protected isPausedState: boolean = false;
  protected totalKills: number = 0;

  // task-006 6a: UI (UIScene, Skill/StatsPanel) 가 구독하는 domain event listener 버스.
  // BaseGameWorld.update() 의 event fan-out 에서 호출된다.
  private worldListeners: Set<WorldEventListener> = new Set();

  // IWorld.isPaused() 메서드 시그니처 확보 — 기존 protected 필드는 isPausedState 로 리네임.
  // 서브클래스는 `this.isPausedState` 를 직접 set/get 한다.
  isPaused(): boolean { return this.isPausedState; }

  // Subclass compat: proxy getters for hero state used by GameWorld/PracticeWorld.
  // HeroRenderer is instantiated in create(); Phaser calls init() BEFORE create(),
  // so subclass init() may touch these setters while heroRenderer is still undefined.
  // All accessors must null-guard to keep scene boot from crashing.
  protected get heroSprite(): Phaser.GameObjects.Sprite { return this.heroRenderer.heroSprite; }
  protected get isMovingLane(): boolean { return this.heroRenderer?.isMovingLane ?? false; }
  protected set isMovingLane(v: boolean) { if (this.heroRenderer) this.heroRenderer.isMovingLane = v; }
  protected get buffAura(): Phaser.GameObjects.Graphics | null { return this.heroRenderer?.buffAura ?? null; }

  constructor(config: Phaser.Types.Scenes.SettingsConfig) {
    super(config);
  }

  // =============================================
  // LIFECYCLE
  // =============================================

  create(): void {
    // Create renderers in dependency order
    this.effectRenderer = new EffectRenderer();
    this.enemyRenderer = new EnemyRenderer(this.effectRenderer);
    this.projectileRenderer = new ProjectileRenderer(this.effectRenderer);
    this.heroRenderer = new HeroRenderer(this.effectRenderer);

    this.renderers = [this.effectRenderer, this.enemyRenderer, this.projectileRenderer, this.heroRenderer];

    // Init renderers (scene + gc, no hero sprite yet)
    for (const r of this.renderers) r.init(this, this.gameController);

    // Wire enemy sprite getter for melee slash
    this.heroRenderer.enemySpriteGetter = (id) => this.enemyRenderer.getEnemySprite(id);

    this.createBackground();
    this.createDecorations();
    this.createLaneVisuals();
    this.createWall();
    this.createFloorTiles();
    this.createTowers();
    this.createHero();   // calls heroRenderer.createHeroSprite(x)
    this.createHUD();
  }

  update(_time: number, delta: number): void {
    if (!this.gameController || this.gameController.isGameOver() || this.isPausedState) return;

    const result = this.gameController.tick(delta);
    const elapsedMs = result.elapsedMs;

    for (const ev of result.events) {
      // subclass hook first (level_up, game_over, etc.)
      this.onGameEvent(ev);
      // Intercept enemy_damaged for subclasses that override it (PracticeWorld)
      if (ev.type === 'enemy_damaged') {
        this.onEnemyDamaged(ev);
      }
      // Fanout to renderers
      for (const r of this.renderers) r.handleEvent(ev);
      // task-006 6a: fan-out to UI subscribers (UIScene/SkillPanel/StatsPanel via IWorld).
      for (const listener of this.worldListeners) listener(ev);
      // totalKills tracking
      if (ev.type === 'enemy_killed') this.totalKills++;
    }

    for (const r of this.renderers) r.syncPerTick(this.gameController, elapsedMs);

    this.updateHUD();
    this.updateWallVisual();
  }

  // =============================================
  // ABSTRACT
  // =============================================

  protected abstract createHUD(): void;
  protected abstract updateHUD(): void;

  // =============================================
  // HERO (called from create(); subclasses may override)
  // =============================================

  protected createHero(): void {
    const heroX = DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset;
    this.heroRenderer.createHeroSprite(heroX);
  }

  protected syncHero(): void {
    // Legacy compat — syncPerTick now handles this
  }

  // =============================================
  // SKILL USAGE (kept for GameWorld/PracticeWorld)
  // =============================================

  protected tryUseSkill(key: SkillKey): void {
    const hero = this.gameController.getHero();
    if (!hero.isSkillReady(key)) return;
    const events = this.gameController.useSkill(key);
    this.heroRenderer.showSkillEffect(key);
    for (const ev of events) {
      this.onGameEvent(ev);
      for (const r of this.renderers) r.handleEvent(ev);
    }
  }

  protected showSkillEffect(key: SkillKey): void {
    this.heroRenderer.showSkillEffect(key);
  }

  protected showBuffAura(): void {
    this.heroRenderer.showBuffAura();
  }

  protected animateHeroMove(): void {
    this.heroRenderer.animateHeroMove();
  }

  // =============================================
  // HOOKS (overridden by subclasses)
  // =============================================

  protected onGameEvent(_event: GameEvent): void {
    // Override in children (level_up, game_over, etc.)
  }

  protected onEnemyDamaged(_event: { enemyId: string; damage: number; isCrit: boolean }): void {
    // Override in PracticeWorld to track DPS
  }

  // =============================================
  // BACKGROUND
  // =============================================

  protected createBackground(): void {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    bg.fillStyle(0x16213e, 0.8);
    bg.fillRect(0, LAYOUT.UI_AREA_PX - 40, GAME_CONFIG.WIDTH, 40);

    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane, index) => {
      const y = gameStartY + index * laneHeight;
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, y, GAME_CONFIG.WIDTH, laneHeight);
    });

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
    const lm = this.gameController.getLaneManager();
    const rockPositions = [
      { x: 350, y: lm.laneY('top') + 50, key: 'rock1', scale: 0.5 },
      { x: 750, y: lm.laneY('top') + 45, key: 'rock2', scale: 0.45 },
      { x: 500, y: lm.laneY('mid') + 55, key: 'rock1', scale: 0.48 },
      { x: 950, y: lm.laneY('mid') + 50, key: 'rock2', scale: 0.42 },
      { x: 400, y: lm.laneY('bottom') + 60, key: 'rock2', scale: 0.46 },
      { x: 850, y: lm.laneY('bottom') + 52, key: 'rock1', scale: 0.44 },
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

    const lm2 = this.gameController.getLaneManager();
    graphics.lineStyle(2, 0x555555, 0.5);
    graphics.lineBetween(0, lm2.laneY('top') + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, lm2.laneY('top') + LAYOUT.GAME_AREA_PX / 6);
    graphics.lineBetween(0, lm2.laneY('mid') + LAYOUT.GAME_AREA_PX / 6, GAME_CONFIG.WIDTH, lm2.laneY('mid') + LAYOUT.GAME_AREA_PX / 6);

    const laneNames = ['TOP', 'MID', 'BOT'];
    LANE_ORDER.forEach((lane, index) => {
      const y = lm2.laneY(lane);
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

    wall.fillStyle(0x8b4513, 1);
    wall.fillRect(0, LAYOUT.GAME_AREA_START_Y, wallX, LAYOUT.GAME_AREA_PX);

    wall.lineStyle(3, 0x654321, 1);
    wall.strokeRect(0, LAYOUT.GAME_AREA_START_Y, wallX, LAYOUT.GAME_AREA_PX);

    wall.lineStyle(2, 0x654321, 0.5);
    for (let y = LAYOUT.GAME_AREA_START_Y + 40; y < GAME_CONFIG.HEIGHT; y += 40) {
      wall.lineBetween(5, y, wallX - 5, y);
    }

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
    const lm3 = this.gameController.getLaneManager();
    LANE_ORDER.forEach((lane) => {
      const y = lm3.laneY(lane);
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

    this.wallGraphics.fillStyle(0x2a1a0a, 0.4);
    this.wallGraphics.fillRect(0, gameStartY, wallX + 60, LAYOUT.GAME_AREA_PX);

    const barWidth = 200;
    const barHeight = 16;
    const barX = 10;
    const barY = 10;

    if (this.textures.exists('ui_bar_fill_purple')) {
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
  // INPUT (shared keyboard setup)
  // =============================================

  protected setupInput(): void {
    this.input.keyboard?.on('keydown-UP', () => {
      if (this.heroRenderer.isMovingLane) return;
      this.gameController.moveHeroUp();
      this.heroRenderer.animateHeroMove();
    });
    this.input.keyboard?.on('keydown-DOWN', () => {
      if (this.heroRenderer.isMovingLane) return;
      this.gameController.moveHeroDown();
      this.heroRenderer.animateHeroMove();
    });

    this.input.keyboard?.on('keydown-Q', () => this.tryUseSkill('Q'));
    this.input.keyboard?.on('keydown-W', () => this.tryUseSkill('W'));
    this.input.keyboard?.on('keydown-E', () => this.tryUseSkill('E'));
    this.input.keyboard?.on('keydown-R', () => this.tryUseSkill('R'));
  }

  // =============================================
  // CLEANUP
  // =============================================

  shutdown(): void {
    for (const r of this.renderers) r.destroy();
    this.renderers = [];
    this.worldListeners.clear();
  }

  // =============================================
  // IWorld IMPLEMENTATION (task-006 6a)
  // =============================================

  isReady(): boolean {
    return !!this.gameController;
  }

  isGameOver(): boolean {
    return !!this.gameController && this.gameController.isGameOver();
  }

  getLevel(): number {
    return this.gameController?.getLevel() ?? 1;
  }

  getXP(): number {
    return this.gameController?.getXP() ?? 0;
  }

  getXPToNextLevel(): number {
    return this.gameController?.getXPToNext() ?? 0;
  }

  getScore(): number {
    return this.gameController?.getScore() ?? 0;
  }

  getTime(): number {
    return this.gameController?.getElapsedMs() ?? 0;
  }

  laneY(lane: Lane): number {
    return this.gameController.getLaneManager().laneY(lane);
  }

  getHeroType(): HeroType {
    return this.gameController.getHeroType();
  }

  getHeroSnapshot(): HeroSnapshot {
    const hero = this.gameController.getHero();
    const stats = hero.getStats();
    return {
      heroType: hero.heroType,
      hp: stats.hp,
      maxHp: stats.maxHp,
      atk: hero.getEffectiveAtk(),
      atkSpeed: hero.getEffectiveAtkSpeed(),
      critChance: stats.critChance,
      critDamage: stats.critDamage,
      def: stats.def,
      range: stats.range,
      lane: hero.getLane(),
      cooldowns: {
        Q: hero.getCooldown('Q'),
        W: hero.getCooldown('W'),
        E: hero.getCooldown('E'),
        R: hero.getCooldown('R'),
      },
    };
  }

  getGateSnapshot(): GateSnapshot {
    const gate = this.gameController.getGate();
    return {
      hp: gate.getHp(),
      maxHp: gate.getMaxHp(),
      isDestroyed: gate.isDestroyed(),
    };
  }

  getSessionSnapshot(): SessionSnapshot {
    const killCount = this.gameController.getKillCount();
    const killsByType: Record<EnemyType, number> = {
      basic: killCount.basic ?? 0,
      rush: killCount.rush ?? 0,
      tank: killCount.tank ?? 0,
      split: killCount.split ?? 0,
      split_child: killCount.split_child ?? 0,
      shifter: killCount.shifter ?? 0,
      berserker: killCount.berserker ?? 0,
      phantom: killCount.phantom ?? 0,
      reflector: killCount.reflector ?? 0,
      tunneler: killCount.tunneler ?? 0,
      archer: killCount.archer ?? 0,
      thrower: killCount.thrower ?? 0,
    };
    const augments = this.gameController.getAugmentService().getAugments();
    return {
      finalScore: this.gameController.getScore(),
      timeSurvivedMs: this.gameController.getElapsedMs(),
      finalLevel: this.gameController.getLevel(),
      killsByType,
      augmentsChosen: augments.map((a) => a.id),
      causeOfDeath: 'gate_destroyed',
    };
  }

  getAugmentSnapshot(): readonly Augment[] {
    return this.gameController.getAugmentService().getAugments();
  }

  getSkillCooldown(key: SkillKey): number {
    return this.gameController.getHero().getCooldown(key);
  }

  getCooldownMultiplier(): number {
    return this.gameController.getCooldownMultiplier();
  }

  pause(): void {
    if (this.isPausedState) return;
    this.isPausedState = true;
  }

  resume(): void {
    if (!this.isPausedState) return;
    this.isPausedState = false;
  }

  moveHeroUp(): void {
    if (this.isPausedState || this.isGameOver()) return;
    if (this.heroRenderer?.isMovingLane) return;
    this.gameController.moveHeroUp();
    this.heroRenderer?.animateHeroMove();
  }

  moveHeroDown(): void {
    if (this.isPausedState || this.isGameOver()) return;
    if (this.heroRenderer?.isMovingLane) return;
    this.gameController.moveHeroDown();
    this.heroRenderer?.animateHeroMove();
  }

  useSkill(key: SkillKey): void {
    if (this.isPausedState || this.isGameOver()) return;
    this.tryUseSkill(key);
  }

  selectStatUpgrade(upgrade: StatUpgrade): void {
    this.gameController.applyStatUpgrade(upgrade);
  }

  selectAugment(augment: Augment): void {
    this.gameController.addAugment(augment);
  }

  removeAugment(id: string): void {
    this.gameController.removeAugment(id);
  }

  on(listener: WorldEventListener): void {
    this.worldListeners.add(listener);
  }

  off(listener: WorldEventListener): void {
    this.worldListeners.delete(listener);
  }
}
