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
      font: '20px NeoDGM',
      color: '#ffffff',
    });
    loadingText.setOrigin(0.5, 0.5);

    const percentText = this.add.text(width / 2, height / 2, '0%', {
      font: '18px NeoDGM',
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

    // Load BGM
    this.load.audio('bgm', 'assets/audio/bgm.mp3');

    // Load actual sprite assets
    this.loadSpriteAssets();

    // Generate placeholder graphics for UI elements
    this.createUITextures();
  }

  private loadSpriteAssets(): void {
    // 정리된 에셋 경로
    const unitsPath = 'assets/units';
    const buildingsPath = 'assets/buildings';
    const tilesPath = 'assets/tiles/Terrain';
    const effectsPath = 'assets/effects/gigapack';
    const particleFXPath = 'assets/effects/Particle FX';
    const uiPath = 'assets/ui';
    const projectilesPath = 'assets/projectiles';

    // Hero — Groom (melee, 111×139) + Bride (ranged, 112×145)
    const heroesPath = 'assets/sprites/heroes';
    this.load.spritesheet('hero_idle', `${heroesPath}/groom_idle.png`, {
      frameWidth: 111, frameHeight: 139,
    });
    this.load.spritesheet('hero_attack', `${heroesPath}/groom_attack.png`, {
      frameWidth: 111, frameHeight: 139,
    });
    this.load.spritesheet('archer_idle', `${heroesPath}/bride_idle.png`, {
      frameWidth: 112, frameHeight: 145,
    });
    this.load.spritesheet('archer_shoot', `${heroesPath}/bride_attack.png`, {
      frameWidth: 112, frameHeight: 145,
    });

    // Enemies
    // Basic - Red Pawn
    this.load.spritesheet('enemy_basic_run', `${unitsPath}/Red Units/Pawn/Pawn_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_basic_idle', `${unitsPath}/Red Units/Pawn/Pawn_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Freeze Ball + Impact (LF2 Effects) — bride ranged projectile
    const lf2FxPath = 'assets/sprites/effects/lf2';
    this.load.spritesheet('freeze_ball',   `${lf2FxPath}/freeze_ball.png`,   { frameWidth: 83, frameHeight: 39 });
    this.load.spritesheet('freeze_impact', `${lf2FxPath}/freeze_impact.png`, { frameWidth: 74, frameHeight: 84 });

    // Bandit (LF2) — 5 animation spritesheets, 80×80 cells (GDD §4.7 state machine sprites)
    const banditPath = `assets/sprites/lf2/bandit`;
    this.load.spritesheet('bandit_idle',     `${banditPath}/idle.png`,     { frameWidth: 80, frameHeight: 80 });
    this.load.spritesheet('bandit_walk',     `${banditPath}/walk.png`,     { frameWidth: 80, frameHeight: 80 });
    this.load.spritesheet('bandit_attack',   `${banditPath}/attack.png`,   { frameWidth: 80, frameHeight: 80 });
    this.load.spritesheet('bandit_attacked', `${banditPath}/attacked.png`, { frameWidth: 80, frameHeight: 80 });
    this.load.spritesheet('bandit_death',    `${banditPath}/death.png`,    { frameWidth: 80, frameHeight: 80 });

    // Rush - Red Archer (fast)
    this.load.spritesheet('enemy_rush_run', `${unitsPath}/Red Units/Archer/Archer_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_rush_idle', `${unitsPath}/Red Units/Archer/Archer_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Tank - Red Lancer (armored)
    // Lancer_Run.png: 1920x320 = 6 frames of 320x320
    this.load.spritesheet('enemy_tank_run', `${unitsPath}/Red Units/Lancer/Lancer_Run.png`, {
      frameWidth: 320,
      frameHeight: 320,
    });
    // Lancer_Idle.png: 3840x320 = 12 frames of 320x320
    this.load.spritesheet('enemy_tank_idle', `${unitsPath}/Red Units/Lancer/Lancer_Idle.png`, {
      frameWidth: 320,
      frameHeight: 320,
    });

    // Split - Purple Pawn (to distinguish)
    this.load.spritesheet('enemy_split_run', `${unitsPath}/Purple Units/Pawn/Pawn_Run.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('enemy_split_idle', `${unitsPath}/Purple Units/Pawn/Pawn_Idle.png`, {
      frameWidth: 192,
      frameHeight: 192,
    });

    // Tower for wall (used for all positions)
    this.load.image('tower', `${buildingsPath}/Blue Buildings/Tower.png`);

    // Floor tilemap (64x64 tiles in a 9x6 grid)
    this.load.spritesheet('floor_tiles', `${tilesPath}/Tileset/Tilemap_color1.png`, {
      frameWidth: 64,
      frameHeight: 64,
    });

    // Decorations - Bushes/Trees (128x128 sprites in a row)
    this.load.spritesheet('bushes', `${tilesPath}/Decorations/Bushes/Bushe1.png`, {
      frameWidth: 128,
      frameHeight: 128,
    });

    // Clouds
    this.load.image('cloud1', `${tilesPath}/Decorations/Clouds/Clouds_01.png`);
    this.load.image('cloud2', `${tilesPath}/Decorations/Clouds/Clouds_02.png`);
    this.load.image('cloud3', `${tilesPath}/Decorations/Clouds/Clouds_03.png`);

    // Rocks
    this.load.image('rock1', `${tilesPath}/Decorations/Rocks/Rock1.png`);
    this.load.image('rock2', `${tilesPath}/Decorations/Rocks/Rock2.png`);

    // Houses
    this.load.image('house1', `${buildingsPath}/Blue Buildings/House1.png`);
    this.load.image('house2', `${buildingsPath}/Blue Buildings/House2.png`);
    this.load.image('house3', `${buildingsPath}/Blue Buildings/House3.png`);

    // UI Elements - Buttons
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

    // Ribbons (individual colored ribbons)
    this.load.image('ribbon_blue', `${uiPath}/Ribbons/Ribbon_Blue.png`);
    this.load.image('ribbon_red', `${uiPath}/Ribbons/Ribbon_Red.png`);
    this.load.image('ribbon_purple', `${uiPath}/Ribbons/Ribbon_Purple.png`);
    this.load.image('ribbon_yellow', `${uiPath}/Ribbons/Ribbon_Yellow.png`);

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
    this.load.image('tilemap', `${tilesPath}/Tileset/Tilemap_color1.png`);

    // Projectile - Arrow sprite
    this.load.image('arrow', `${projectilesPath}/arrow_blue.png`);
    this.load.image('arrow_red', `${projectilesPath}/arrow_red.png`);
    this.load.image('arrow_purple', `${projectilesPath}/arrow_purple.png`);

    // Effect sprites - load as multi-atlas
    // Explosion effect for skills
    this.loadEffectFrames('explosion', `${effectsPath}/Explosions/stylized_explosion_001/stylized_explosion_001_large_yellow`, 9);

    // Impact effect for projectiles
    this.loadEffectFrames('impact', `${effectsPath}/Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow`, 7);

    // Lightning effect for chain lightning augments
    this.loadEffectFrames('lightning', `${effectsPath}/Lightning/lightning_strike_001/lightning_strike_001_small_violet`, 7);
    this.loadEffectFrames('lightning_burst', `${effectsPath}/Lightning/lightning_burst_001/lightning_burst_001_small_violet`, 8);

    // Spark effect for split projectiles and drones (12 frames)
    this.loadEffectFrames('spark', `${effectsPath}/Sci-fi/scifi_spark_burst_001/scifi_spark_burst_001_small_yellow`, 12);

    // Magic burst for special effects (14 frames, blue variant - no yellow exists)
    this.loadEffectFrames('sparkle', `${effectsPath}/Magic Bursts/round_sparkle_burst_001/round_sparkle_burst_001_small_blue`, 14);

    // Ice/Freeze effect
    this.loadEffectFrames('ice', `${effectsPath}/Fantasy Spells/spell_defense_up_001/spell_defense_up_001_small_blue`, 18);

    // ============================================
    // 추가 이펙트 에셋 (Super Pixel Effects Gigapack)
    // ============================================

    // Epic Explosion (유성우, 폭발 화살용) - 13 frames
    this.loadEffectFrames('epic_explosion', `${effectsPath}/Explosions/epic_explosion_001/epic_explosion_001_large_orange`, 13);

    // Symmetrical Explosion (보조) - 11 frames
    this.loadEffectFrames('sym_explosion', `${effectsPath}/Explosions/symmetrical_explosion_002/symmetrical_explosion_002_large_orange`, 11);

    // Directional Impact (관통용 - 블루) - 7 frames
    this.loadEffectFrames('directional_impact', `${effectsPath}/Impacts/directional_impact_001/directional_impact_001_large_blue`, 7);

    // Directional Impact (슬래시용 - 화이트) - 7 frames
    this.loadEffectFrames('directional_impact_white', `${effectsPath}/Impacts/directional_impact_002/directional_impact_002_large_white`, 7);

    // Large Impact (큰 피격용) - symmetrical_impact_001 large
    this.loadEffectFrames('impact_large', `${effectsPath}/Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow`, 7);

    // Lightning Burst Large (뇌신용) - 10 frames
    this.loadEffectFrames('lightning_burst_large', `${effectsPath}/Lightning/lightning_burst_003/lightning_burst_003_large_violet`, 10);

    // Blood Splatter (타격감) - 10 frames
    this.loadEffectFrames('splatter', `${effectsPath}/Splatters/burst_splatter_001/burst_splatter_001_large_red`, 10);

    // Smoke Burst (먼지/유성 착지) - 10 frames
    this.loadEffectFrames('smoke', `${effectsPath}/Smoke Bursts/symmetrical_smoke_burst_001/symmetrical_smoke_burst_001_large_brown`, 10);

    // Magic Burst Red (분열탄용) - 17 frames
    this.loadEffectFrames('magic_burst_red', `${effectsPath}/Magic Bursts/round_sparkle_burst_003/round_sparkle_burst_003_large_red`, 17);

    // Dust effect (Particle FX)
    this.load.image('dust_01', `${particleFXPath}/Dust_01.png`);
    this.load.image('dust_02', `${particleFXPath}/Dust_02.png`);

    // Fire effects (for burn augment)
    this.load.image('fire_01', `${particleFXPath}/Fire_01.png`);
    this.load.image('fire_02', `${particleFXPath}/Fire_02.png`);
    this.load.image('fire_03', `${particleFXPath}/Fire_03.png`);

    // Explosion effects (for meteor/explosion augments)
    this.load.image('explosion_ts_01', `${particleFXPath}/Explosion_01.png`);
    this.load.image('explosion_ts_02', `${particleFXPath}/Explosion_02.png`);

    // Gate defender unit (Lancer instead of arrow for gate melee)
    // Lancer_Idle.png: 3840x320 = 12 frames of 320x320
    this.load.spritesheet('gate_defender', `${unitsPath}/Blue Units/Lancer/Lancer_Idle.png`, {
      frameWidth: 320,
      frameHeight: 320,
    });

    // ============================================
    // UI Flat Theme assets
    // ============================================
    const uiFlatPath = 'assets/ui';

    // Buttons
    this.load.image('ui_btn_1', `${uiFlatPath}/UI_Flat_Button01a_1.png`);  // orange border
    this.load.image('ui_btn_2', `${uiFlatPath}/UI_Flat_Button01a_2.png`);  // blue border
    this.load.image('ui_btn_3', `${uiFlatPath}/UI_Flat_Button01a_3.png`);  // green border
    this.load.image('ui_btn_4', `${uiFlatPath}/UI_Flat_Button01a_4.png`);  // gray border
    this.load.image('ui_btn_sm_1', `${uiFlatPath}/UI_Flat_Button02a_1.png`);
    this.load.image('ui_btn_sm_2', `${uiFlatPath}/UI_Flat_Button02a_2.png`);
    this.load.image('ui_btn_arrow', `${uiFlatPath}/UI_Flat_ButtonArrow01a.png`);
    this.load.image('ui_btn_play', `${uiFlatPath}/UI_Flat_ButtonPlay01a.png`);
    this.load.image('ui_btn_plus', `${uiFlatPath}/UI_Flat_ButtonPlus01a.png`);
    this.load.image('ui_btn_minus', `${uiFlatPath}/UI_Flat_ButtonMinus01a.png`);
    this.load.image('ui_btn_check', `${uiFlatPath}/UI_Flat_ButtonCheck01a.png`);
    this.load.image('ui_btn_cross', `${uiFlatPath}/UI_Flat_ButtonCross01a.png`);

    // Bars
    this.load.image('ui_bar_bg', `${uiFlatPath}/UI_Flat_Bar01a.png`);
    this.load.image('ui_bar_bg2', `${uiFlatPath}/UI_Flat_Bar02a.png`);
    this.load.image('ui_bar_fill_green', `${uiFlatPath}/UI_Flat_BarFill01a.png`);   // HP
    this.load.image('ui_bar_fill_blue', `${uiFlatPath}/UI_Flat_BarFill01b.png`);    // XP/Mana
    this.load.image('ui_bar_fill_red', `${uiFlatPath}/UI_Flat_BarFill01c.png`);     // Enemy HP
    this.load.image('ui_bar_fill_orange', `${uiFlatPath}/UI_Flat_BarFill01d.png`);  // Cooldown
    this.load.image('ui_bar_fill_purple', `${uiFlatPath}/UI_Flat_BarFill01e.png`);  // Gate HP
    this.load.image('ui_bar_fill_yellow', `${uiFlatPath}/UI_Flat_BarFill01f.png`);  // Score

    // Frames/Panels
    this.load.image('ui_frame', `${uiFlatPath}/UI_Flat_Frame01a.png`);
    this.load.image('ui_frame2', `${uiFlatPath}/UI_Flat_Frame02a.png`);
    this.load.image('ui_frame3', `${uiFlatPath}/UI_Flat_Frame03a.png`);
    this.load.image('ui_slot_1a', `${uiFlatPath}/UI_Flat_FrameSlot01a.png`);
    this.load.image('ui_slot_2a', `${uiFlatPath}/UI_Flat_FrameSlot02a.png`);
    this.load.image('ui_slot_3a', `${uiFlatPath}/UI_Flat_FrameSlot03a.png`);

    // Banners
    this.load.image('ui_banner1', `${uiFlatPath}/UI_Flat_Banner01a.png`);
    this.load.image('ui_banner2', `${uiFlatPath}/UI_Flat_Banner02a.png`);

    // Icons
    this.load.image('ui_icon_arrow', `${uiFlatPath}/UI_Flat_IconArrow01a.png`);
    this.load.image('ui_icon_check', `${uiFlatPath}/UI_Flat_IconCheck01a.png`);
    this.load.image('ui_icon_cross', `${uiFlatPath}/UI_Flat_IconCross01a.png`);
    this.load.image('ui_icon_play', `${uiFlatPath}/UI_Flat_IconPlay01a.png`);

    // Toggles
    this.load.image('ui_toggle_on', `${uiFlatPath}/UI_Flat_ToggleOn01a.png`);
    this.load.image('ui_toggle_off', `${uiFlatPath}/UI_Flat_ToggleOff01a.png`);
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

    // Projectile - use arrow sprite, only create fallback if arrow not loaded
    // (Arrow is now loaded as actual sprite asset)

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

    // Balance data is now statically imported from domain/constants/BalanceConstants.
    // BGM/assets are loaded by Phaser's preload pipeline (see preload()), so by the
    // time create() runs, all assets are already in the cache. No async needed.

    // Transition to menu
    this.scene.start('MenuScene');
  }

  private createAnimations(): void {
    // Hero animations — Groom (melee) + Bride (ranged), 10fps idle / 12fps attack.
    if (this.textures.exists('hero_idle')) {
      this.anims.create({
        key: 'hero_idle',
        frames: this.anims.generateFrameNumbers('hero_idle', { start: 0, end: 9 }),  // 10 frames
        frameRate: 10, repeat: -1,
      });
    }
    if (this.textures.exists('hero_attack')) {
      this.anims.create({
        key: 'hero_attack',
        frames: this.anims.generateFrameNumbers('hero_attack', { start: 0, end: 9 }),  // 10 frames
        frameRate: 12, repeat: 0,
      });
    }
    if (this.textures.exists('archer_idle')) {
      this.anims.create({
        key: 'archer_idle',
        frames: this.anims.generateFrameNumbers('archer_idle', { start: 0, end: 9 }),  // 10 frames
        frameRate: 10, repeat: -1,
      });
    }
    if (this.textures.exists('archer_shoot')) {
      this.anims.create({
        key: 'archer_shoot',
        frames: this.anims.generateFrameNumbers('archer_shoot', { start: 0, end: 7 }),  // 8 frames (reordered per GDD)
        frameRate: 12, repeat: 0,
      });
    }

    // Freeze ball projectile (loop) + impact (one-shot)
    if (this.textures.exists('freeze_ball')) {
      this.anims.create({
        key: 'freeze_ball_fly',
        frames: this.anims.generateFrameNumbers('freeze_ball', { start: 0, end: 5 }),  // 6 frames (row1 + row3)
        frameRate: 14, repeat: -1,
      });
    }
    if (this.textures.exists('freeze_impact')) {
      this.anims.create({
        key: 'freeze_impact_burst',
        frames: this.anims.generateFrameNumbers('freeze_impact', { start: 0, end: 3 }),
        frameRate: 15, repeat: 0,
      });
    }

    // Bandit (LF2) animations — GDD §4.7 state machine (10fps global)
    if (this.textures.exists('bandit_idle')) {
      this.anims.create({
        key: 'bandit_idle',
        frames: this.anims.generateFrameNumbers('bandit_idle', { start: 0, end: 3 }),
        frameRate: 10, repeat: -1,
      });
      this.anims.create({
        key: 'bandit_walk',
        frames: this.anims.generateFrameNumbers('bandit_walk', { start: 0, end: 3 }),
        frameRate: 10, repeat: -1,
      });
      this.anims.create({
        key: 'bandit_attack',
        frames: this.anims.generateFrameNumbers('bandit_attack', { start: 0, end: 3 }),
        frameRate: 10, repeat: 0,
      });
      this.anims.create({
        key: 'bandit_attacked',
        frames: this.anims.generateFrameNumbers('bandit_attacked', { start: 0, end: 3 }),
        frameRate: 10, repeat: 0,
      });
      this.anims.create({
        key: 'bandit_death',
        frames: this.anims.generateFrameNumbers('bandit_death', { start: 0, end: 5 }),
        frameRate: 10, repeat: 0,
      });
    }

    // Enemy animations
    const enemyTypes = ['basic', 'rush', 'tank', 'split'];
    // Frame counts based on actual sprite dimensions:
    // Pawn: Run=1152/192=6 frames, Idle=1536/192=8 frames
    // Archer: Run=768/192=4 frames, Idle=1152/192=6 frames
    // Lancer: Run=1920/320=6 frames, Idle=3840/320=12 frames
    const frameConfigs: Record<string, { run: number; idle: number }> = {
      basic: { run: 5, idle: 7 },   // Pawn: 6 run frames (0-5), 8 idle frames (0-7)
      rush: { run: 3, idle: 5 },    // Archer: 4 run frames (0-3), 6 idle frames (0-5)
      tank: { run: 5, idle: 11 },   // Lancer: 6 run frames (0-5), 12 idle frames (0-11)
      split: { run: 5, idle: 7 },   // Purple Pawn: same as basic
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
    this.createEffectAnimation('lightning', 7);
    this.createEffectAnimation('lightning_burst', 8);
    this.createEffectAnimation('spark', 12);
    this.createEffectAnimation('sparkle', 14);
    this.createEffectAnimation('ice', 18);

    // 추가 이펙트 애니메이션
    this.createEffectAnimation('epic_explosion', 13);
    this.createEffectAnimation('sym_explosion', 11);
    this.createEffectAnimation('directional_impact', 7);
    this.createEffectAnimation('directional_impact_white', 7);
    this.createEffectAnimation('impact_large', 7);
    this.createEffectAnimation('lightning_burst_large', 10);
    this.createEffectAnimation('splatter', 10);
    this.createEffectAnimation('smoke', 10);
    this.createEffectAnimation('magic_burst_red', 17);

    // Gate defender animation (12 frames at 320x320)
    if (this.textures.exists('gate_defender')) {
      this.anims.create({
        key: 'gate_defender_idle',
        frames: this.anims.generateFrameNumbers('gate_defender', { start: 0, end: 11 }),
        frameRate: 10,
        repeat: -1,
      });
    }

    // Fire animation (cycle through fire frames)
    if (this.textures.exists('fire_01')) {
      this.anims.create({
        key: 'fire_anim',
        frames: [
          { key: 'fire_01' },
          { key: 'fire_02' },
          { key: 'fire_03' },
          { key: 'fire_02' },
        ],
        frameRate: 10,
        repeat: -1,
      });
    }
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
