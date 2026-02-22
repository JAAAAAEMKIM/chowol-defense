// Boot Scene - Asset loading and initialization

import Phaser from 'phaser';
import { audioManager } from '../managers/AudioManager';
import { COLORS } from '../config/Constants';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // Create loading bar
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(width / 2 - 160, height / 2 - 25, 320, 50);

    const loadingText = this.add.text(width / 2, height / 2 - 50, '로딩 중...', {
      font: '20px Arial',
      color: '#ffffff',
    });
    loadingText.setOrigin(0.5, 0.5);

    const percentText = this.add.text(width / 2, height / 2, '0%', {
      font: '18px Arial',
      color: '#ffffff',
    });
    percentText.setOrigin(0.5, 0.5);

    // Loading progress events
    this.load.on('progress', (value: number) => {
      percentText.setText(`${Math.round(value * 100)}%`);
      progressBar.clear();
      progressBar.fillStyle(COLORS.HERO, 1);
      progressBar.fillRect(width / 2 - 150, height / 2 - 15, 300 * value, 30);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
    });

    // Preload audio (stub for Phase 9)
    audioManager.preload(this);

    // Load actual sprite assets
    this.loadSpriteAssets();

    // Generate placeholder graphics for UI elements
    this.createUITextures();
  }

  private loadSpriteAssets(): void {
    const basePath = 'assets/Tiny Swords (Free Pack)';
    const effectsPath = 'assets/Super Pixel Effects Gigapack (Free Version)/PNG';

    // Hero - Blue Warrior
    this.load.spritesheet('hero_idle', `${basePath}/Units/Blue Units/Warrior/Warrior_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('hero_attack', `${basePath}/Units/Blue Units/Warrior/Warrior_Attack1.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Enemies
    // Basic - Red Pawn
    this.load.spritesheet('enemy_basic_run', `${basePath}/Units/Red Units/Pawn/Pawn_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_basic_idle', `${basePath}/Units/Red Units/Pawn/Pawn_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Rush - Red Archer (fast)
    this.load.spritesheet('enemy_rush_run', `${basePath}/Units/Red Units/Archer/Archer_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_rush_idle', `${basePath}/Units/Red Units/Archer/Archer_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Tank - Red Lancer (armored)
    this.load.spritesheet('enemy_tank_run', `${basePath}/Units/Red Units/Lancer/Lancer_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_tank_idle', `${basePath}/Units/Red Units/Lancer/Lancer_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Split - Purple Pawn (to distinguish)
    this.load.spritesheet('enemy_split_run', `${basePath}/Units/Purple Units/Pawn/Pawn_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_split_idle', `${basePath}/Units/Purple Units/Pawn/Pawn_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Tower for wall (used for all positions)
    this.load.image('tower', `${basePath}/Buildings/Blue Buildings/Tower.png`);

    // Floor tilemap (64x64 tiles in a 9x6 grid)
    this.load.spritesheet('floor_tiles', `${basePath}/Terrain/Tileset/Tilemap_color1.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });

    // Decorations - Bushes/Trees (128x128 sprites in a row)
    this.load.spritesheet('bushes', `${basePath}/Terrain/Decorations/Bushes/Bushe1.png`, {
      frameWidth: 128,
      frameHeight: 128,
    });

    // Clouds
    this.load.image('cloud1', `${basePath}/Terrain/Decorations/Clouds/Clouds_01.png`);
    this.load.image('cloud2', `${basePath}/Terrain/Decorations/Clouds/Clouds_02.png`);
    this.load.image('cloud3', `${basePath}/Terrain/Decorations/Clouds/Clouds_03.png`);

    // Rocks
    this.load.image('rock1', `${basePath}/Terrain/Decorations/Rocks/Rock1.png`);
    this.load.image('rock2', `${basePath}/Terrain/Decorations/Rocks/Rock2.png`);

    // Houses
    this.load.image('house1', `${basePath}/Buildings/Blue Buildings/House1.png`);
    this.load.image('house2', `${basePath}/Buildings/Blue Buildings/House2.png`);
    this.load.image('house3', `${basePath}/Buildings/Blue Buildings/House3.png`);

    // UI Elements
    const uiPath = `${basePath}/UI Elements/UI Elements`;

    // Buttons - Big (9-slice spritesheet: 3x3 grid with gaps)
    // Structure: 3 columns at x=[19-63, 128-191, 256-300], 3 rows at y=[17-63, 128-191, 256-302]
    this.load.spritesheet('btn_blue_big_sheet', `${uiPath}/Buttons/BigBlueButton_Regular.png`, {
      frameWidth: 64,
      frameHeight: 64,
      startFrame: 0,
      endFrame: 8,
      margin: 19,
      spacing: 65, // gap between frames
    });
    this.load.image('btn_blue_big', `${uiPath}/Buttons/BigBlueButton_Regular.png`);
    this.load.image('btn_blue_big_pressed', `${uiPath}/Buttons/BigBlueButton_Pressed.png`);
    this.load.image('btn_red_big', `${uiPath}/Buttons/BigRedButton_Regular.png`);
    this.load.image('btn_red_big_pressed', `${uiPath}/Buttons/BigRedButton_Pressed.png`);

    // Buttons - Small Square
    this.load.image('btn_blue_square', `${uiPath}/Buttons/SmallBlueSquareButton_Regular.png`);
    this.load.image('btn_blue_square_pressed', `${uiPath}/Buttons/SmallBlueSquareButton_Pressed.png`);
    this.load.image('btn_red_square', `${uiPath}/Buttons/SmallRedSquareButton_Regular.png`);
    this.load.image('btn_red_square_pressed', `${uiPath}/Buttons/SmallRedSquareButton_Pressed.png`);

    // Buttons - Small Round
    this.load.image('btn_blue_round', `${uiPath}/Buttons/SmallBlueRoundButton_Regular.png`);
    this.load.image('btn_blue_round_pressed', `${uiPath}/Buttons/SmallBlueRoundButton_Pressed.png`);
    this.load.image('btn_red_round', `${uiPath}/Buttons/SmallRedRoundButton_Regular.png`);
    this.load.image('btn_red_round_pressed', `${uiPath}/Buttons/SmallRedRoundButton_Pressed.png`);

    // Papers (for modal backgrounds)
    this.load.image('paper_regular', `${uiPath}/Papers/RegularPaper.png`);
    this.load.image('paper_special', `${uiPath}/Papers/SpecialPaper.png`);

    // Ribbons (individual colored ribbons from Banners folder)
    const ribbonPath = `${basePath}/UI Elements/UI Banners from the store page/Ribbons`;
    this.load.image('ribbon_blue', `${ribbonPath}/Ribbon_Blue.png`);
    this.load.image('ribbon_red', `${ribbonPath}/Ribbon_Red.png`);
    this.load.image('ribbon_purple', `${ribbonPath}/Ribbon_Purple.png`);
    this.load.image('ribbon_yellow', `${ribbonPath}/Ribbon_Yellow.png`);

    // Bars
    this.load.image('bar_base', `${uiPath}/Bars/BigBar_Base.png`);
    this.load.image('bar_fill', `${uiPath}/Bars/BigBar_Fill.png`);

    // Icons (for skills)
    this.load.image('icon_01', `${uiPath}/Icons/Icon_01.png`);
    this.load.image('icon_02', `${uiPath}/Icons/Icon_02.png`);
    this.load.image('icon_03', `${uiPath}/Icons/Icon_03.png`);
    this.load.image('icon_04', `${uiPath}/Icons/Icon_04.png`);
    this.load.image('icon_05', `${uiPath}/Icons/Icon_05.png`);
    this.load.image('icon_06', `${uiPath}/Icons/Icon_06.png`);

    // Banner
    this.load.image('banner', `${uiPath}/Banners/Banner.png`);

    // Background tilemap
    this.load.image('tilemap', `${basePath}/Terrain/Tileset/Tilemap_color1.png`);

    // Effect sprites - load as multi-atlas
    // Explosion effect for skills
    this.loadEffectFrames('explosion', `${effectsPath}/Explosions/stylized_explosion_001/stylized_explosion_001_large_yellow`, 9);

    // Impact effect for projectiles
    this.loadEffectFrames('impact', `${effectsPath}/Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow`, 7);
  }

  private loadEffectFrames(key: string, path: string, frameCount: number): void {
    // Load individual effect frames
    for (let i = 0; i < frameCount; i++) {
      const frameNum = i.toString().padStart(4, '0');
      this.load.image(`${key}_${i}`, `${path}/frame${frameNum}.png`);
    }
  }

  private createUITextures(): void {
    // Hero placeholder (fallback)
    const heroGraphics = this.make.graphics({ x: 0, y: 0 });
    heroGraphics.fillStyle(COLORS.HERO, 1);
    heroGraphics.fillCircle(32, 32, 30);
    heroGraphics.generateTexture('hero', 64, 64);
    heroGraphics.destroy();

    // Projectile
    const projectileGraphics = this.make.graphics({ x: 0, y: 0 });
    projectileGraphics.fillStyle(0xffffff, 1);
    projectileGraphics.fillCircle(8, 8, 6);
    projectileGraphics.generateTexture('projectile', 16, 16);
    projectileGraphics.destroy();

    // Skill button background
    const skillBtnGraphics = this.make.graphics({ x: 0, y: 0 });
    skillBtnGraphics.fillStyle(0x333333, 1);
    skillBtnGraphics.fillRoundedRect(0, 0, 80, 80, 12);
    skillBtnGraphics.lineStyle(2, 0x666666, 1);
    skillBtnGraphics.strokeRoundedRect(0, 0, 80, 80, 12);
    skillBtnGraphics.generateTexture('skill_btn', 80, 80);
    skillBtnGraphics.destroy();

    // Button
    const buttonGraphics = this.make.graphics({ x: 0, y: 0 });
    buttonGraphics.fillStyle(COLORS.HERO, 1);
    buttonGraphics.fillRoundedRect(0, 0, 200, 60, 10);
    buttonGraphics.generateTexture('button', 200, 60);
    buttonGraphics.destroy();

    // Enemy placeholders (fallback)
    this.createEnemyPlaceholder('enemy_basic', COLORS.ENEMY_BASIC, 20);
    this.createEnemyPlaceholder('enemy_rush', COLORS.ENEMY_RUSH, 16);
    this.createEnemyPlaceholder('enemy_tank', COLORS.ENEMY_TANK, 32);
    this.createEnemyPlaceholder('enemy_split', COLORS.ENEMY_SPLIT, 22);
  }

  private createEnemyPlaceholder(key: string, color: number, size: number): void {
    const graphics = this.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(color, 1);
    graphics.fillRect(0, 0, size * 2, size * 2);
    graphics.generateTexture(key, size * 2, size * 2);
    graphics.destroy();
  }

  create(): void {
    // Create animations
    this.createAnimations();

    // Initialize audio manager
    audioManager.init(this);

    // Transition to menu
    this.scene.start('MenuScene');
  }

  private createAnimations(): void {
    // Hero animations
    if (this.textures.exists('hero_idle')) {
      this.anims.create({
        key: 'hero_idle',
        frames: this.anims.generateFrameNumbers('hero_idle', { start: 0, end: 7 }),
        frameRate: 8,
        repeat: -1,
      });
    }

    if (this.textures.exists('hero_attack')) {
      this.anims.create({
        key: 'hero_attack',
        frames: this.anims.generateFrameNumbers('hero_attack', { start: 0, end: 3 }),
        frameRate: 12,
        repeat: 0,
      });
    }

    // Enemy animations
    const enemyTypes = ['basic', 'rush', 'tank', 'split'];
    const frameConfigs: Record<string, { run: number; idle: number }> = {
      basic: { run: 5, idle: 5 },
      rush: { run: 5, idle: 5 },
      tank: { run: 5, idle: 7 },
      split: { run: 5, idle: 5 },
    };

    for (const type of enemyTypes) {
      const runKey = `enemy_${type}_run`;
      const idleKey = `enemy_${type}_idle`;
      const config = frameConfigs[type];

      if (this.textures.exists(runKey)) {
        this.anims.create({
          key: `enemy_${type}_run`,
          frames: this.anims.generateFrameNumbers(runKey, { start: 0, end: config.run }),
          frameRate: 10,
          repeat: -1,
        });
      }

      if (this.textures.exists(idleKey)) {
        this.anims.create({
          key: `enemy_${type}_idle`,
          frames: this.anims.generateFrameNumbers(idleKey, { start: 0, end: config.idle }),
          frameRate: 8,
          repeat: -1,
        });
      }
    }

    // Effect animations (using individual loaded frames)
    this.createEffectAnimation('explosion', 9);
    this.createEffectAnimation('impact', 7);
  }

  private createEffectAnimation(key: string, frameCount: number): void {
    const frames: Phaser.Types.Animations.AnimationFrame[] = [];
    let allFramesExist = true;

    for (let i = 0; i < frameCount; i++) {
      if (this.textures.exists(`${key}_${i}`)) {
        frames.push({ key: `${key}_${i}` });
      } else {
        allFramesExist = false;
        break;
      }
    }

    if (allFramesExist && frames.length > 0) {
      this.anims.create({
        key: `${key}_anim`,
        frames: frames,
        frameRate: 15,
        repeat: 0,
      });
    }
  }
}
