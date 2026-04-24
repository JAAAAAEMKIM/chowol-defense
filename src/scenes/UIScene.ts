// UI Scene — parallel Phaser scene overlay, world-injected via scene.launch data payload (ADR-013).
// task-006 Phase 6b: legacy singleton 의존 전면 제거. world (IWorld) 단독 경유.
// 핵심 원칙
//  - world 는 init 에서 반드시 주입됨. 미주입 시 create 단계에서 즉시 예외.
//  - 쓰기 경로는 world.pause/resume/selectAugment/selectStatUpgrade/moveHeroUp/Down.
//  - 스킬 쿨다운은 domain(HeroModel) 이 소유. UIScene 은 world.getSkillCooldown(key) 로 polling.
//  - 레벨업 모달은 domain 이벤트 level_up_choices_offered (task-005 신설) 구독으로 열린다.
//  - pause/resume 의 scene key 관리는 world 가 책임. UIScene 은 scene API 직접 호출 안 함.

import Phaser from 'phaser';
import { GAME_CONFIG, COLORS, MILESTONE_LEVELS, LANE_ORDER, AUGMENT_PROBABILITIES, LAYOUT } from '../config/Constants';
import { LANE_Y } from '../domain/constants/BalanceConstants';
import type { Lane, AugmentTier, StatUpgrade, Augment } from '../domain/interfaces/types';
import { eventManager } from '../managers/EventManager';
import { audioManager } from '../managers/AudioManager';
import { getAugmentsByTier } from '../domain/data/AugmentData';
import { getSkill, getSkillUnlockLevel, type SkillKey } from '../domain/data/SkillData';
import type { IWorld, WorldEventListener } from '../presentation/interfaces/IWorld';

interface SkillButton {
  key: SkillKey;
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Image;
  cooldownOverlay: Phaser.GameObjects.Graphics;
  cooldownText: Phaser.GameObjects.Text;
  keyLabel: Phaser.GameObjects.Text;
  cooldownTotal: number;
}

export default class UIScene extends Phaser.Scene {
  // task-006 6b: world 는 init 에서 주입되는 필수 의존. create 시점에 반드시 존재해야 한다.
  private world!: IWorld;
  private worldListener: WorldEventListener | null = null;

  // HUD elements
  private timeText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private xpBarFill!: Phaser.GameObjects.Image;
  private hpBarFill!: Phaser.GameObjects.Image;

  private skillButtons: SkillButton[] = [];
  private augmentSlots: Phaser.GameObjects.Container[] = [];
  private pauseButton!: Phaser.GameObjects.Container;
  private statsButton!: Phaser.GameObjects.Container;
  private laneIndicators: Map<Lane, Phaser.GameObjects.Graphics> = new Map();
  private bottomBar!: Phaser.GameObjects.Graphics;

  constructor() {
    // task-006 Phase 6d (ADR-013): active:false / visible:false 로 등록.
    // auto-start 방지 — GameWorld.create() 가 `scene.launch('UIScene', { world: this })` 로 명시 활성화.
    super({ key: 'UIScene', active: false, visible: false });
  }

  init(data: { world: IWorld }): void {
    if (!data?.world) {
      throw new Error('[UIScene] init requires { world: IWorld } payload (ADR-013).');
    }
    this.world = data.world;
  }

  create(): void {
    this.cleanupEventListeners();

    this.input.setTopOnly(true);
    this.scene.bringToTop();

    this.skillButtons = [];
    this.augmentSlots = [];

    this.createTopHUD();
    this.createBottomUIBar();
    this.createAugmentSlots();
    this.createPauseButton();
    this.createStatsButton();
    this.createLaneControls();

    this.setupEventListeners();
    this.subscribeDomainEvents();

    this.events.once('shutdown', this.cleanupEventListeners, this);
  }

  private cleanupEventListeners(): void {
    // UIScene 전용 legacy eventManager 경로 정리.
    // task-008 hotfix C2: dead 구독 제거 (wave:started / difficulty:breakthrough / hero:skill_key_pressed).
    //   game:initial_augment 는 GameWorld.create() 가 emit 하는 활성 경로이므로 유지.
    eventManager.removeAllListeners('game:initial_augment');

    if (this.worldListener && this.world) {
      this.world.off(this.worldListener);
      this.worldListener = null;
    }
  }

  private subscribeDomainEvents(): void {
    this.worldListener = (ev) => {
      if (ev.type === 'level_up_choices_offered') {
        this.levelText.setText(`Lv. ${ev.newLevel}`);
        this.updateXPBar();
        this.showLevelUpModal(ev.choices);
        if (ev.newLevel === 6) this.unlockRSkill();
        if (MILESTONE_LEVELS.includes(ev.newLevel as typeof MILESTONE_LEVELS[number])) {
          console.log(`[Milestone] Level ${ev.newLevel} reached - augment selection will follow`);
        }
      }
    };
    this.world.on(this.worldListener);
  }

  private createTopHUD(): void {
    const padding = 20;
    const y = 30;

    this.timeText = this.add.text(padding, y, '00:00', {
      font: 'bold 28px NeoDGM', color: '#ffffff',
    });
    // task-008 hotfix C2: waveText 제거 — Wave 개념은 domain SSoT 미확정 (task-008 PRD 이관).
    //   기존 eventManager.on('wave:started') 구독자가 dead 였기 때문에 영구 "Wave 1" 고정 회귀를 유발.
    //   Wave HUD 는 task-008 에서 GameController.wave_changed 이벤트 신설 후 재도입 예정.
  }

  private createBottomUIBar(): void {
    const barY = LAYOUT.BOTTOM_UI_START_Y;
    const barHeight = LAYOUT.BOTTOM_UI_HEIGHT;

    this.bottomBar = this.add.graphics();
    this.bottomBar.fillStyle(0x1a1a2e, 0.9);
    this.bottomBar.fillRect(0, barY, GAME_CONFIG.WIDTH, barHeight);
    this.bottomBar.setDepth(100);

    const leftPadding = 20;
    const barStartY = barY + 15;

    const hpBarBase = this.add.image(leftPadding, barStartY, 'bar_base');
    hpBarBase.setOrigin(0, 0).setScale(0.6, 0.5).setDepth(101);

    this.hpBarFill = this.add.image(leftPadding, barStartY, 'bar_fill');
    this.hpBarFill.setOrigin(0, 0).setScale(0.6, 0.5).setTint(0x2ecc71).setDepth(102);

    const hpLabel = this.add.text(leftPadding + 5, barStartY + 2, 'HP', {
      font: 'bold 12px NeoDGM', color: '#ffffff',
    });
    hpLabel.setDepth(103);

    const xpBarY = barStartY + 30;
    const xpBarBase = this.add.image(leftPadding, xpBarY, 'bar_base');
    xpBarBase.setOrigin(0, 0).setScale(0.6, 0.5).setDepth(101);

    this.xpBarFill = this.add.image(leftPadding, xpBarY, 'bar_fill');
    this.xpBarFill.setOrigin(0, 0).setScale(0.6, 0.5).setTint(0x3498db).setDepth(102);

    const xpLabel = this.add.text(leftPadding + 5, xpBarY + 2, 'XP', {
      font: 'bold 12px NeoDGM', color: '#ffffff',
    });
    xpLabel.setDepth(103);

    const separator1 = this.add.graphics();
    separator1.lineStyle(2, 0x444444, 1);
    separator1.lineBetween(250, barY + 10, 250, barY + barHeight - 10);
    separator1.setDepth(101);

    this.createSkillButtons();

    const separator2 = this.add.graphics();
    separator2.lineStyle(2, 0x444444, 1);
    separator2.lineBetween(GAME_CONFIG.WIDTH - 300, barY + 10, GAME_CONFIG.WIDTH - 300, barY + barHeight - 10);
    separator2.setDepth(101);

    const rightX = GAME_CONFIG.WIDTH - 250;
    this.levelText = this.add.text(rightX, barY + 20, 'Lv. 1', {
      font: 'bold 24px NeoDGM', color: '#ffd700',
    }).setDepth(103);

    this.scoreText = this.add.text(rightX, barY + 50, 'Score: 0', {
      font: '20px NeoDGM', color: '#ffffff',
    }).setDepth(103);

    this.updateHPBar();
    this.updateXPBar();
  }

  private createSkillButtons(): void {
    const skillKeys: SkillKey[] = ['Q', 'W', 'E', 'R'];
    const buttonSize = 60;
    const spacing = 15;
    const totalWidth = skillKeys.length * buttonSize + (skillKeys.length - 1) * spacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + buttonSize / 2;
    const y = LAYOUT.BOTTOM_UI_START_Y + LAYOUT.BOTTOM_UI_HEIGHT / 2;

    skillKeys.forEach((key, index) => {
      const x = startX + index * (buttonSize + spacing);
      this.skillButtons.push(this.createSkillButton(x, y, key));
    });
  }

  private createSkillButton(x: number, y: number, key: SkillKey): SkillButton {
    const heroType = this.world.getHeroType();
    const skill = getSkill(heroType, key);

    const container = this.add.container(x, y).setDepth(103);

    const bg = this.add.image(0, 0, 'btn_blue_square');
    bg.setScale(1.2).setInteractive({ useHandCursor: true });

    const iconKeys: Record<SkillKey, string> = {
      Q: 'icon_01', W: 'icon_02', E: 'icon_03', R: 'icon_01',
    };
    const icon = this.add.image(0, -8, iconKeys[key]).setScale(0.6);

    if (this.isSkillLocked(key)) {
      icon.setTint(0x666666);
      bg.setTint(0x888888);
    }

    const keyLabel = this.add.text(-22, -22, key, {
      font: 'bold 14px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 3,
    });
    keyLabel.setOrigin(0.5, 0.5);

    const nameLabel = this.add.text(0, 20, skill.name.substring(0, 2), {
      font: 'bold 10px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    });
    nameLabel.setOrigin(0.5, 0.5);

    const cooldownOverlay = this.add.graphics();
    const cooldownText = this.add.text(0, 0, '', {
      font: 'bold 20px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 0.5).setVisible(false);

    container.add([bg, icon, keyLabel, nameLabel, cooldownOverlay, cooldownText]);

    const skillButton: SkillButton = {
      key, container, background: bg, cooldownOverlay, cooldownText, keyLabel,
      cooldownTotal: skill.cooldown,
    };

    bg.on('pointerdown', () => {
      if (!this.isSkillLocked(key) && this.world.getSkillCooldown(key) <= 0 && !this.world.isPaused() && !this.world.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
        this.triggerSkillUse(key);
      }
    });

    bg.on('pointerup', () => {
      if (!this.isSkillLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.setTexture('btn_blue_square');
      }
    });

    bg.on('pointerover', () => {
      if (!this.isSkillLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.setTint(0xcccccc);
      }
    });
    bg.on('pointerout', () => {
      if (!this.isSkillLocked(key) && this.world.getSkillCooldown(key) <= 0) {
        bg.clearTint();
        bg.setTexture('btn_blue_square');
      }
    });

    return skillButton;
  }

  private isSkillLocked(key: SkillKey): boolean {
    return this.world.getLevel() < getSkillUnlockLevel(this.world.getHeroType(), key);
  }

  private triggerSkillUse(key: SkillKey): void {
    if (this.isSkillLocked(key)) return;
    this.world.useSkill(key);
    // skill use 시 legacy eventManager 경로 (GameScene 구독자용) 유지
    eventManager.emit('hero:skill_used', { skillKey: key, damage: 0, targetsHit: 0 });
  }

  private createAugmentSlots(): void {
    const slotSize = 50;
    const spacing = 10;
    const startX = GAME_CONFIG.WIDTH - 420;
    const y = 35;

    for (let i = 0; i < 4; i++) {
      const x = startX + i * (slotSize + spacing);
      this.augmentSlots.push(this.createAugmentSlot(x, y));
    }
  }

  private createAugmentSlot(x: number, y: number): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.graphics();
    bg.fillStyle(0x333333, 0.8);
    bg.fillRoundedRect(-25, -25, 50, 50, 8);
    bg.lineStyle(2, 0x666666, 1);
    bg.strokeRoundedRect(-25, -25, 50, 50, 8);

    const emptyText = this.add.text(0, 0, '?', {
      font: '24px NeoDGM', color: '#666666',
    }).setOrigin(0.5, 0.5);

    container.add([bg, emptyText]);
    container.setData('isEmpty', true);
    return container;
  }

  private createPauseButton(): void {
    const x = GAME_CONFIG.WIDTH - 60;
    const y = 35;

    this.pauseButton = this.add.container(x, y);

    const bg = this.add.image(0, 0, 'btn_red_square').setScale(1.2);
    bg.setInteractive({ useHandCursor: true });

    const icon = this.add.text(0, 0, '⏸', { font: '20px NeoDGM', color: '#ffffff' }).setOrigin(0.5, 0.5);

    this.pauseButton.add([bg, icon]);

    bg.on('pointerdown', () => { bg.setTexture('btn_red_square_pressed'); });
    bg.on('pointerup', () => {
      bg.setTexture('btn_red_square');
      if (!this.world.isGameOver()) this.pauseGame();
    });
    bg.on('pointerout', () => { bg.setTexture('btn_red_square'); });
  }

  private createStatsButton(): void {
    const x = GAME_CONFIG.WIDTH - 130;
    const y = 35;

    this.statsButton = this.add.container(x, y);

    const bg = this.add.image(0, 0, 'btn_blue_square').setScale(1.2);
    bg.setInteractive({ useHandCursor: true });

    const icon = this.add.text(0, 0, '📊', { font: '18px NeoDGM', color: '#ffffff' }).setOrigin(0.5, 0.5);

    this.statsButton.add([bg, icon]);

    bg.on('pointerdown', () => { bg.setTexture('btn_blue_square_pressed'); });
    bg.on('pointerup', () => {
      bg.setTexture('btn_blue_square');
      if (!this.world.isGameOver() && !this.world.isPaused()) this.showStatsModal();
    });
    bg.on('pointerout', () => { bg.setTexture('btn_blue_square'); });
  }

  private showStatsModal(): void {
    this.world.pause();

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
    ).setDepth(500);
    overlay.setName('statsOverlay');

    const modalWidth = 700;
    const modalHeight = 500;
    const modalX = GAME_CONFIG.WIDTH / 2;
    const modalY = GAME_CONFIG.HEIGHT / 2;

    const modalBg = this.add.graphics();
    modalBg.fillStyle(0x2c3e50, 1);
    modalBg.fillRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.lineStyle(4, 0x3498db, 1);
    modalBg.strokeRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.setDepth(501);
    modalBg.setName('statsModalBg');

    const title = this.add.text(modalX, modalY - 200, '현재 상태', {
      font: 'bold 36px NeoDGM', color: '#3498db', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5, 0.5).setDepth(502);
    title.setName('statsTitle');

    const hero = this.world.getHeroSnapshot();
    const augments = this.world.getAugmentSnapshot();
    const level = this.world.getLevel();

    const statsStartY = modalY - 140;
    const leftX = modalX - 300;
    const rightX = modalX + 50;

    const statsHeader = this.add.text(leftX, statsStartY, `영웅 스탯 (Lv.${level})`, {
      font: 'bold 24px NeoDGM', color: '#ffd700',
    }).setDepth(502);
    statsHeader.setName('statsHeader');

    const statLines = [
      `공격력: ${Math.floor(hero.atk)}`,
      `공격속도: ${hero.atkSpeed.toFixed(2)}/초`,
      `치명타 확률: ${(hero.critChance * 100).toFixed(1)}%`,
      `치명타 피해: ${(hero.critDamage * 100).toFixed(0)}%`,
      `방어력: ${hero.def}`,
      `HP: ${hero.hp}/${hero.maxHp}`,
    ];

    statLines.forEach((line, i) => {
      this.add.text(leftX, statsStartY + 40 + i * 30, line, {
        font: '20px NeoDGM', color: '#ffffff',
      }).setDepth(502).setName(`statLine${i}`);
    });

    const augHeader = this.add.text(rightX, statsStartY, '보유 증강', {
      font: 'bold 24px NeoDGM', color: '#e5e4e2',
    }).setDepth(502);
    augHeader.setName('augHeader');

    if (augments.length === 0) {
      this.add.text(rightX, statsStartY + 40, '증강 없음', {
        font: '18px NeoDGM', color: '#888888',
      }).setDepth(502).setName('noAugment');
    } else {
      const tierColors: Record<string, string> = { silver: '#c0c0c0', gold: '#ffd700', platinum: '#e5e4e2' };
      augments.forEach((aug, i) => {
        const color = tierColors[aug.tier] || '#ffffff';
        this.add.text(rightX, statsStartY + 40 + i * 50, aug.name, {
          font: 'bold 18px NeoDGM', color,
        }).setDepth(502).setName(`augName${i}`);
        this.add.text(rightX, statsStartY + 60 + i * 50, aug.description, {
          font: '14px NeoDGM', color: '#aaaaaa', wordWrap: { width: 280 },
        }).setDepth(502).setName(`augDesc${i}`);
      });
    }

    const closeBtn = this.add.text(modalX, modalY + 200, '[ 닫기 ]', {
      font: 'bold 28px NeoDGM', color: '#3498db',
    }).setOrigin(0.5, 0.5).setDepth(502);
    closeBtn.setName('statsCloseBtn').setInteractive({ useHandCursor: true });

    closeBtn.on('pointerup', () => this.closeStatsModal());
    closeBtn.on('pointerover', () => closeBtn.setColor('#6ab0f9'));
    closeBtn.on('pointerout', () => closeBtn.setColor('#3498db'));
  }

  private closeStatsModal(): void {
    const names = [
      'statsOverlay', 'statsModalBg', 'statsTitle', 'statsHeader', 'augHeader',
      'noAugment', 'statsCloseBtn',
    ];
    names.forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });
    for (let i = 0; i < 10; i++) {
      this.children.getByName(`statLine${i}`)?.destroy();
      this.children.getByName(`augName${i}`)?.destroy();
      this.children.getByName(`augDesc${i}`)?.destroy();
    }
    this.world.resume();
  }

  private setupEventListeners(): void {
    // task-008 hotfix C2: dead 구독 제거 (wave:started / difficulty:breakthrough / hero:skill_key_pressed).
    //   game:initial_augment 만 활성 경로로 유지 — GameWorld.create() 끝에서 emit 한다 (C3).
    eventManager.on('game:initial_augment', ({ level }) => {
      console.log('[UIScene] Initial augment selection triggered');
      this.showAugmentModal(level);
    });
  }

  private updateHPBar(): void {
    const hero = this.world.getHeroSnapshot();
    const percent = Math.min(1, hero.hp / hero.maxHp);
    const frame = this.hpBarFill.frame;
    this.hpBarFill.setCrop(0, 0, frame.width * percent, frame.height);
  }

  private updateXPBar(): void {
    const xp = this.world.getXP();
    const xpToNext = this.world.getXPToNextLevel();
    const percent = Math.min(1, xp / Math.max(1, xpToNext));
    const frame = this.xpBarFill.frame;
    this.xpBarFill.setCrop(0, 0, frame.width * percent, frame.height);
  }

  private updateAugmentSlot(slot: number, name: string, tier: string): void {
    if (slot >= 0 && slot < this.augmentSlots.length) {
      const container = this.augmentSlots[slot];
      container.removeAll(true);

      const tierColors = { silver: 0xc0c0c0, gold: 0xffd700, platinum: 0xe5e4e2 };
      const color = tierColors[tier as keyof typeof tierColors] || 0xffffff;

      const bg = this.add.graphics();
      if (tier === 'platinum') {
        bg.fillGradientStyle(0xc0c0c0, 0xc0c0c0, 0xe8e8e8, 0xe8e8e8, 1);
        bg.fillRoundedRect(-25, -25, 50, 50, 8);
        bg.lineStyle(3, 0xff0000, 1); bg.strokeRoundedRect(-25, -25, 50, 50, 8);
        bg.lineStyle(2, 0xff00ff, 0.8); bg.strokeRoundedRect(-24, -24, 48, 48, 7);
        bg.lineStyle(2, 0x00ffff, 0.6); bg.strokeRoundedRect(-23, -23, 46, 46, 6);
        bg.lineStyle(4, 0xffffff, 0.3); bg.strokeRoundedRect(-27, -27, 54, 54, 9);
      } else {
        bg.fillStyle(color, 0.3);
        bg.fillRoundedRect(-25, -25, 50, 50, 8);
        bg.lineStyle(2, color, 1);
        bg.strokeRoundedRect(-25, -25, 50, 50, 8);
      }

      const icon = this.add.text(0, 0, name.charAt(0), {
        font: 'bold 24px NeoDGM', color: '#ffffff',
      }).setOrigin(0.5, 0.5);

      container.add([bg, icon]);
      container.setData('isEmpty', false);
    }
  }

  // task-008 hotfix C2: showBreakthroughMessage 제거 — eventManager.emit('difficulty:breakthrough') 경로가
  // 코드베이스 전체에서 0건이라 dead 였다. Breakthrough UX 복원은 task-008 에서 domain event 로 재설계.

  private pauseGame(): void {
    this.world.pause();
    this.showPauseModal();
  }

  private showPauseModal(): void {
    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.7,
    ).setDepth(500);
    overlay.setName('pauseOverlay');

    const modalWidth = 400;
    const modalHeight = 360;
    const modalX = GAME_CONFIG.WIDTH / 2;
    const modalY = GAME_CONFIG.HEIGHT / 2;

    const modalBg = this.add.graphics();
    modalBg.fillStyle(0xf5f0e6, 1);
    modalBg.fillRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.lineStyle(4, 0x8b7355, 1);
    modalBg.strokeRoundedRect(modalX - modalWidth / 2, modalY - modalHeight / 2, modalWidth, modalHeight, 16);
    modalBg.setDepth(501).setName('pauseModalBg');

    const pauseText = this.add.text(modalX, modalY - 140, '일시정지', {
      font: 'bold 36px NeoDGM', color: '#5d4e37', stroke: '#ffffff', strokeThickness: 2,
    }).setOrigin(0.5, 0.5).setDepth(503);
    pauseText.setName('pauseText');

    const controlsY = modalY - 60;
    const isMuted = audioManager.isSoundMuted();
    const musicToggleBtn = this.add.text(modalX - 80, controlsY, isMuted ? '🔇' : '🔊', {
      font: '32px NeoDGM',
    }).setOrigin(0.5, 0.5).setDepth(503).setInteractive({ useHandCursor: true });
    musicToggleBtn.setName('musicToggleBtn');

    const musicLabel = this.add.text(modalX - 20, controlsY, isMuted ? '음악 OFF' : '음악 ON', {
      font: '20px NeoDGM', color: '#5d4e37',
    }).setOrigin(0, 0.5).setDepth(503);
    musicLabel.setName('musicLabel');

    musicToggleBtn.on('pointerup', () => {
      const nowMuted = audioManager.toggleMute();
      musicToggleBtn.setText(nowMuted ? '🔇' : '🔊');
      musicLabel.setText(nowMuted ? '음악 OFF' : '음악 ON');
    });

    const sliderY = controlsY + 60;
    const sliderX = modalX;
    const sliderWidth = 280;
    const sliderHeight = 12;

    const volumeLabel = this.add.text(sliderX - sliderWidth / 2, sliderY - 30, '볼륨', {
      font: '20px NeoDGM', color: '#5d4e37',
    }).setOrigin(0, 0.5).setDepth(503);
    volumeLabel.setName('volumeLabel');

    const currentVolume = audioManager.getVolume();
    const volumePercent = this.add.text(sliderX + sliderWidth / 2, sliderY - 30, `${Math.round(currentVolume * 100)}%`, {
      font: '20px NeoDGM', color: '#5d4e37',
    }).setOrigin(1, 0.5).setDepth(503);
    volumePercent.setName('volumePercent');

    const sliderTrack = this.add.graphics();
    sliderTrack.fillStyle(0xcccccc, 1);
    sliderTrack.fillRoundedRect(sliderX - sliderWidth / 2, sliderY - sliderHeight / 2, sliderWidth, sliderHeight, 6);
    sliderTrack.setDepth(502).setName('sliderTrack');

    const sliderFill = this.add.graphics();
    sliderFill.fillStyle(0x3498db, 1);
    sliderFill.fillRoundedRect(
      sliderX - sliderWidth / 2, sliderY - sliderHeight / 2,
      sliderWidth * currentVolume, sliderHeight, 6,
    );
    sliderFill.setDepth(503).setName('sliderFill');

    const handleRadius = 14;
    const sliderHandle = this.add.circle(
      sliderX - sliderWidth / 2 + sliderWidth * currentVolume,
      sliderY, handleRadius, 0x3498db,
    ).setDepth(504);
    sliderHandle.setName('sliderHandle').setInteractive({ useHandCursor: true, draggable: true });

    this.input.on('drag', (_pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject, dragX: number) => {
      if (gameObject === sliderHandle) {
        const minX = sliderX - sliderWidth / 2;
        const maxX = sliderX + sliderWidth / 2;
        const clampedX = Math.max(minX, Math.min(maxX, dragX));
        sliderHandle.x = clampedX;

        const volume = (clampedX - minX) / sliderWidth;
        audioManager.setVolume(volume);
        volumePercent.setText(`${Math.round(volume * 100)}%`);

        sliderFill.clear();
        sliderFill.fillStyle(0x3498db, 1);
        sliderFill.fillRoundedRect(minX, sliderY - sliderHeight / 2, sliderWidth * volume, sliderHeight, 6);
      }
    });

    const btnX = modalX;
    const btnY = modalY + 120;
    const btnWidth = 200;
    const btnHeight = 94;
    const resumeBtn = this.create9SliceButton(btnX, btnY, 'btn_blue_big', btnWidth, btnHeight);
    resumeBtn.setDepth(502).setName('resumeBtn');

    const resumeText = this.add.text(btnX, btnY, '계속하기', {
      font: 'bold 24px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5, 0.5).setDepth(503);
    resumeText.setName('resumeText');

    const resumeHit = this.add.rectangle(btnX, btnY, btnWidth, btnHeight, 0x000000, 0);
    resumeHit.setDepth(504).setName('resumeHit').setInteractive({ useHandCursor: true });

    resumeHit.on('pointerover', () => { resumeBtn.setTint(0xdddddd); });
    resumeHit.on('pointerout', () => { resumeBtn.clearTint(); });
    resumeHit.on('pointerdown', () => { resumeText.setY(btnY + 3); resumeBtn.setY(btnY + 3); });
    resumeHit.on('pointerup', () => {
      resumeText.setY(btnY); resumeBtn.setY(btnY);
      this.resumeGame();
    });
    resumeHit.on('pointerout', () => {
      resumeText.setY(btnY); resumeBtn.setY(btnY);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'pause' });
  }

  private create9SliceButton(x: number, y: number, texture: string, width: number, height: number): Phaser.GameObjects.Image {
    const cols = [{ x: 19, w: 45 }, { x: 128, w: 64 }, { x: 256, w: 45 }];
    const rows = [{ y: 17, h: 47 }, { y: 128, h: 64 }, { y: 256, h: 47 }];
    const cornerW = 45;
    const cornerH = 47;
    const midW = Math.max(1, width - cornerW * 2);
    const midH = Math.max(1, height - cornerH * 2);

    const sourceImg = this.textures.get(texture).getSourceImage() as HTMLImageElement;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.drawImage(sourceImg, cols[0].x, rows[0].y, cols[0].w, rows[0].h, 0, 0, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[0].y, cols[1].w, rows[0].h, cornerW, 0, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[0].y, cols[2].w, rows[0].h, cornerW + midW, 0, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[0].x, rows[1].y, cols[0].w, rows[1].h, 0, cornerH, cornerW, midH);
    ctx.drawImage(sourceImg, cols[1].x, rows[1].y, cols[1].w, rows[1].h, cornerW, cornerH, midW, midH);
    ctx.drawImage(sourceImg, cols[2].x, rows[1].y, cols[2].w, rows[1].h, cornerW + midW, cornerH, cornerW, midH);
    ctx.drawImage(sourceImg, cols[0].x, rows[2].y, cols[0].w, rows[2].h, 0, cornerH + midH, cornerW, cornerH);
    ctx.drawImage(sourceImg, cols[1].x, rows[2].y, cols[1].w, rows[2].h, cornerW, cornerH + midH, midW, cornerH);
    ctx.drawImage(sourceImg, cols[2].x, rows[2].y, cols[2].w, rows[2].h, cornerW + midW, cornerH + midH, cornerW, cornerH);

    const textureKey = `btn_9slice_${width}x${height}_${Date.now()}`;
    this.textures.addCanvas(textureKey, canvas);
    return this.add.image(x, y, textureKey);
  }

  private resumeGame(): void {
    const names = [
      'pauseOverlay', 'pauseModalBg', 'pauseText', 'resumeBtn', 'resumeText', 'resumeHit',
      'musicToggleBtn', 'musicLabel', 'volumeLabel', 'volumePercent',
      'sliderTrack', 'sliderFill', 'sliderHandle',
    ];
    names.forEach((name) => {
      const el = this.children.getByName(name);
      if (el) el.destroy();
    });
    this.input.off('drag');
    this.world.resume();
    eventManager.emit('ui:modal_closed', { modalType: 'pause' });
  }

  private showLevelUpModal(choices: StatUpgrade[]): void {
    this.world.pause();

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
    ).setDepth(500);
    overlay.setName('levelUpOverlay');

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, 'LEVEL UP!', {
      font: 'bold 56px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5, 0.5).setDepth(502);
    title.setName('levelUpTitle');

    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, '스탯 강화를 선택하세요', {
      font: '24px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5).setDepth(502);
    subtitle.setName('levelUpSubtitle');

    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    choices.forEach((choice, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      this.createStatChoiceCard(x, cardY, cardWidth, cardHeight, choice, index);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'levelup' });
  }

  private createStatChoiceCard(x: number, y: number, width: number, height: number, upgrade: StatUpgrade, index: number): void {
    const container = this.add.container(x, y).setDepth(502);
    container.setName(`levelUpChoice${index}`);

    const bg = this.add.graphics();
    bg.fillStyle(0x2c3e50, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
    bg.lineStyle(3, 0x7f8c8d, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);

    const iconBg = this.add.graphics();
    iconBg.fillStyle(0x34495e, 1);
    iconBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 20, width - 40, 120, 12);

    const statIcons: Record<string, string> = {
      atk: '⚔️', atkSpeed: '⚡', critChance: '🎯', critDamage: '💥',
      maxHp: '❤️', hp: '❤️', def: '🛡️', gateHp: '🏰', xpGain: '✨',
    };
    const icon = this.add.text(0, -height / 2 + 80, statIcons[upgrade.stat] || '📈', {
      font: '48px NeoDGM',
    }).setOrigin(0.5, 0.5);

    const nameText = this.add.text(0, -height / 2 + 180, upgrade.name, {
      font: 'bold 28px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const descText = this.add.text(0, -height / 2 + 230, upgrade.description, {
      font: '22px NeoDGM', color: '#3498db',
    }).setOrigin(0.5, 0.5);

    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x27ae60, 1);
    btnBg.fillRoundedRect(-80, height / 2 - 80, 160, 50, 10);

    const btnText = this.add.text(0, height / 2 - 55, '선택', {
      font: 'bold 24px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    container.add([bg, iconBg, icon, nameText, descText, btnBg, btnText]);

    const hitArea = this.add.rectangle(x, y, width, height).setDepth(502);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.setName(`levelUpChoiceHit${index}`);

    hitArea.on('pointerover', () => {
      bg.clear();
      bg.fillStyle(0x34495e, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(4, 0xffd700, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1.02);
    });

    hitArea.on('pointerout', () => {
      bg.clear();
      bg.fillStyle(0x2c3e50, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(3, 0x7f8c8d, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1);
    });

    hitArea.on('pointerup', () => {
      this.onStatUpgradeSelected(upgrade);
    });
  }

  private onStatUpgradeSelected(upgrade: StatUpgrade): void {
    console.log(`[LevelUp] Selected: ${upgrade.name}`);
    // task-006: GameController.applyStatUpgrade 단일 경로로 도메인에 위임.
    // 기존 GSM.healGate/updateHeroStat 분기는 domain 내부에서 처리됨.
    this.world.selectStatUpgrade(upgrade);

    eventManager.emit('hero:stat_upgraded', { upgrade });
    this.closeLevelUpModal();

    const currentLevel = this.world.getLevel();
    if (MILESTONE_LEVELS.includes(currentLevel as typeof MILESTONE_LEVELS[number])) {
      this.showAugmentModal(currentLevel);
    } else {
      this.world.resume();
    }
  }

  private closeLevelUpModal(): void {
    ['levelUpOverlay', 'levelUpModalBg', 'levelUpTitle', 'levelUpSubtitle'].forEach((name) => {
      this.children.getByName(name)?.destroy();
    });
    for (let i = 0; i < 3; i++) {
      this.children.getByName(`levelUpChoice${i}`)?.destroy();
      this.children.getByName(`levelUpChoiceHit${i}`)?.destroy();
    }
    eventManager.emit('ui:modal_closed', { modalType: 'levelup' });
  }

  private showAugmentModal(level: number): void {
    // task-008 hotfix C3/C4: pause 는 IWorld.pause() 경유. 초기 augment 경로에서는
    //   GameWorld.create() 가 이미 pause() 를 호출한 상태. milestone 경로에서는 level_up_choices_offered
    //   처리 시 showLevelUpModal → world.pause() 가 먼저 실행됨.
    //   어느 경로든 idempotent 하게 pause 상태를 보장 — pause() 는 이미 paused 면 no-op.
    if (!this.world.isPaused()) {
      this.world.pause();
    }

    const probs = AUGMENT_PROBABILITIES[level as keyof typeof AUGMENT_PROBABILITIES];
    if (!probs) {
      console.warn(`[AugmentModal] No probabilities for level ${level}`);
      this.world.resume();
      return;
    }

    const choices = this.selectRandomAugments(probs);

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
    ).setDepth(500);
    overlay.setName('augmentOverlay');

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, '증강 선택!', {
      font: 'bold 56px NeoDGM', color: '#e5e4e2', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5, 0.5).setDepth(502);
    title.setName('augmentTitle');

    const subtitle = this.add.text(GAME_CONFIG.WIDTH / 2, 130, `레벨 ${level} 달성 - 증강을 선택하세요`, {
      font: '24px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5).setDepth(502);
    subtitle.setName('augmentSubtitle');

    const cardWidth = 350;
    const cardHeight = 450;
    const cardSpacing = 40;
    const totalWidth = choices.length * cardWidth + (choices.length - 1) * cardSpacing;
    const startX = (GAME_CONFIG.WIDTH - totalWidth) / 2 + cardWidth / 2;
    const cardY = GAME_CONFIG.HEIGHT / 2 + 40;

    choices.forEach((augment, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      this.createAugmentChoiceCard(x, cardY, cardWidth, cardHeight, augment, index);
    });

    eventManager.emit('ui:modal_opened', { modalType: 'augment' });
  }

  private selectRandomAugments(probs: { silver: number; gold: number; platinum: number }): Augment[] {
    const choices: Augment[] = [];
    const existingAugmentIds = this.world.getAugmentSnapshot().map(a => a.id);

    for (let i = 0; i < 3; i++) {
      const roll = Math.random();
      let tier: AugmentTier;
      if (roll < probs.platinum) tier = 'platinum';
      else if (roll < probs.platinum + probs.gold) tier = 'gold';
      else tier = 'silver';

      const tierAugments = getAugmentsByTier(tier).filter(a => !existingAugmentIds.includes(a.id));
      if (tierAugments.length > 0) {
        const randomAugment = tierAugments[Math.floor(Math.random() * tierAugments.length)];
        choices.push(randomAugment);
        existingAugmentIds.push(randomAugment.id);
      }
    }
    return choices;
  }

  private createAugmentChoiceCard(x: number, y: number, width: number, height: number, augment: Augment, index: number): void {
    const container = this.add.container(x, y).setDepth(502);
    container.setName(`augmentChoice${index}`);

    const tierColors = { silver: 0xc0c0c0, gold: 0xffd700, platinum: 0xe5e4e2 };
    const tierColor = tierColors[augment.tier as keyof typeof tierColors] || 0xffffff;

    const bg = this.add.graphics();
    bg.fillStyle(0x2c3e50, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
    bg.lineStyle(3, tierColor, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);

    const tierBadgeBg = this.add.graphics();
    tierBadgeBg.fillStyle(tierColor, 0.3);
    tierBadgeBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 20, width - 40, 50, 12);

    const tierLabel = augment.tier === 'platinum' ? '플래티넘' : augment.tier === 'gold' ? '골드' : '실버';
    const tierText = this.add.text(0, -height / 2 + 45, tierLabel.toUpperCase(), {
      font: 'bold 24px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const iconBg = this.add.graphics();
    iconBg.fillStyle(0x34495e, 1);
    iconBg.fillRoundedRect(-width / 2 + 20, -height / 2 + 90, width - 40, 100, 12);

    const icon = this.add.text(0, -height / 2 + 140, '⚡', { font: '48px NeoDGM' }).setOrigin(0.5, 0.5);

    const nameText = this.add.text(0, -height / 2 + 220, augment.name, {
      font: 'bold 26px NeoDGM', color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const descText = this.add.text(0, -height / 2 + 280, augment.description, {
      font: '18px NeoDGM', color: '#bdc3c7', wordWrap: { width: width - 40 }, align: 'center',
    }).setOrigin(0.5, 0);

    const btnBg = this.add.graphics();
    btnBg.fillStyle(tierColor, 0.8);
    btnBg.fillRoundedRect(-80, height / 2 - 80, 160, 50, 10);

    const btnText = this.add.text(0, height / 2 - 55, '선택', {
      font: 'bold 24px NeoDGM', color: '#000000',
    }).setOrigin(0.5, 0.5);

    container.add([bg, tierBadgeBg, tierText, iconBg, icon, nameText, descText, btnBg, btnText]);

    const hitArea = this.add.rectangle(x, y, width, height).setDepth(502);
    hitArea.setInteractive({ useHandCursor: true });
    hitArea.setName(`augmentChoiceHit${index}`);

    hitArea.on('pointerover', () => {
      bg.clear();
      bg.fillStyle(0x34495e, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(4, tierColor, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1.02);
    });

    hitArea.on('pointerout', () => {
      bg.clear();
      bg.fillStyle(0x2c3e50, 1);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 16);
      bg.lineStyle(3, tierColor, 1);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 16);
      container.setScale(1);
    });

    hitArea.on('pointerup', () => {
      this.onAugmentSelected(augment);
    });
  }

  private onAugmentSelected(augment: Augment): void {
    console.log(`[Augment] Selected: ${augment.name} (${augment.tier})`);
    this.world.selectAugment(augment);
    // UI 업데이트는 augment slot 을 snapshot 기반으로 다시 그리는 경로 — 슬롯 index 는 augment snapshot 의 length-1.
    const slotIndex = this.world.getAugmentSnapshot().length - 1;
    if (slotIndex >= 0) {
      this.updateAugmentSlot(slotIndex, augment.name, augment.tier);
    }
    this.closeAugmentModal();
    this.world.resume();
  }

  private closeAugmentModal(): void {
    ['augmentOverlay', 'augmentTitle', 'augmentSubtitle'].forEach((name) => {
      this.children.getByName(name)?.destroy();
    });
    for (let i = 0; i < 3; i++) {
      this.children.getByName(`augmentChoice${i}`)?.destroy();
      this.children.getByName(`augmentChoiceHit${i}`)?.destroy();
    }
    eventManager.emit('ui:modal_closed', { modalType: 'augment' });
  }

  private createLaneControls(): void {
    const x = GAME_CONFIG.WIDTH - 80;
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 - 80, '▲', () => this.moveLane(-1));
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 + 80, '▼', () => this.moveLane(1));

    LANE_ORDER.forEach((lane) => {
      this.laneIndicators.set(lane, this.add.graphics());
    });
    this.updateLaneIndicators();
  }

  private createLaneButton(x: number, y: number, symbol: string, onClick: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.image(0, 0, 'btn_blue_square').setScale(1.4);
    bg.setInteractive({ useHandCursor: true });

    const text = this.add.text(0, 0, symbol, {
      font: 'bold 28px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5, 0.5);

    container.add([bg, text]);

    bg.on('pointerdown', () => {
      if (!this.world.isPaused() && !this.world.isGameOver()) {
        bg.setTexture('btn_blue_square_pressed');
      }
    });

    bg.on('pointerup', () => {
      if (!this.world.isPaused() && !this.world.isGameOver()) {
        bg.setTexture('btn_blue_square');
        onClick();
      }
    });

    bg.on('pointerout', () => { bg.setTexture('btn_blue_square'); });
    return container;
  }

  private moveLane(direction: number): void {
    if (direction < 0) this.world.moveHeroUp();
    else this.world.moveHeroDown();
    this.updateLaneIndicators();
  }

  private updateLaneIndicators(): void {
    const currentLane = this.world.getHeroSnapshot().lane;
    const indicatorX = 120;
    const indicatorWidth = 80;
    const indicatorHeight = 20;

    LANE_ORDER.forEach((lane) => {
      const indicator = this.laneIndicators.get(lane);
      if (!indicator) return;
      indicator.clear();

      const y = LANE_Y[lane];
      const isActive = lane === currentLane;

      if (isActive) {
        indicator.fillStyle(COLORS.HERO, 0.8);
        indicator.fillRoundedRect(
          indicatorX - indicatorWidth / 2, y - indicatorHeight / 2,
          indicatorWidth, indicatorHeight, 5,
        );
      } else {
        indicator.fillStyle(0x666666, 0.4);
        indicator.fillRoundedRect(
          indicatorX - indicatorWidth / 2, y - indicatorHeight / 2,
          indicatorWidth, indicatorHeight, 5,
        );
      }
    });
  }

  update(_time: number, _delta: number): void {
    if (!this.world || !this.world.isReady() || this.world.isGameOver()) return;

    // Time
    const totalSeconds = Math.floor(this.world.getTime() / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    this.timeText.setText(
      `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`,
    );

    // Level / score / hp / xp polling
    this.levelText.setText(`Lv. ${this.world.getLevel()}`);
    this.scoreText.setText(`Score: ${this.world.getScore().toLocaleString()}`);
    this.updateHPBar();
    this.updateXPBar();
    this.updateSkillCooldownsFromWorld();
    this.updateLaneIndicators();
  }

  private updateSkillCooldownsFromWorld(): void {
    this.skillButtons.forEach((button) => {
      if (this.isSkillLocked(button.key)) {
        button.cooldownText.setText('Lv.6');
        button.cooldownText.setVisible(true);
        button.background.setTint(0x888888);
        button.cooldownOverlay.clear();
        return;
      }

      const cd = this.world.getSkillCooldown(button.key);

      if (cd > 0) {
        const remaining = Math.ceil(cd / 1000);
        button.cooldownText.setText(remaining.toString());
        button.cooldownText.setVisible(true);
        button.background.setTint(0x666666);

        const totalCd = button.cooldownTotal * this.world.getCooldownMultiplier();
        const percent = Math.min(1, cd / Math.max(1, totalCd));
        this.drawCooldownOverlay(button.cooldownOverlay, percent);
      } else {
        button.background.clearTint();
        button.cooldownOverlay.clear();
        button.cooldownText.setVisible(false);
      }
    });
  }

  private drawCooldownOverlay(graphics: Phaser.GameObjects.Graphics, percent: number): void {
    graphics.clear();
    graphics.fillStyle(0x000000, 0.6);
    graphics.slice(0, 0, 40, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + 360 * percent), true);
    graphics.fillPath();
  }

  private unlockRSkill(): void {
    const rButton = this.skillButtons.find(btn => btn.key === 'R');
    if (rButton) {
      rButton.background.clearTint();
      rButton.cooldownText.setVisible(false);
      const icon = rButton.container.getAt(1) as Phaser.GameObjects.Image;
      if (icon) icon.clearTint();
      console.log('[Skill] R skill unlocked at level 6');
    }
  }

  shutdown(): void {
    this.cleanupEventListeners();
  }
}
