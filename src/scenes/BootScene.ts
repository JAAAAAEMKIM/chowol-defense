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
