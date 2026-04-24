// GameWorld - 27a3e84^ 원 의도 복귀 (task-009 UI 복원).
//
// - HUD / 스킬 버튼 / 레인 컨트롤 / 증강 슬롯 / 스탯·일시정지·레벨업·증강 모달 을 **단독 소유**.
// - UIScene 은 제거. 모든 UI_Flat 에셋(ui_bar_*, ui_btn_*, ui_slot_*, ui_frame, ui_icon_*, ui_toggle_*) 사용.
// - domain 이벤트 `level_up` / `game_over` 만 구독. 레벨업 시 local STAT_UPGRADES 에서 직접 3개 추첨.
// - 초기 증강은 create() 마지막 `delayedCall(500)` 에서 `showAugmentModal(1)` — eventManager 의존 0.
// - 10분 돌파 연출은 updateHUD() 에서 `breakthroughShown` 플래그로 감지.

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, LANE_DIVIDER_Y, LAYOUT, AUGMENT_PROBABILITIES } from '../config/Constants';
import { STAT_UPGRADES } from '../domain/constants/BalanceConstants';
import { audioManager } from '../managers/AudioManager';
import { getSkill, getSkillsForHero, getSkillUnlockLevel, type SkillKey } from '../domain/data/SkillData';
import { getAugmentsByTier } from '../domain/data/AugmentData';
import type { Lane, AugmentTier, StatUpgrade, Augment } from '../domain/interfaces/types';
import { BaseGameWorld } from './BaseGameWorld';

interface SkillButton {
  key: SkillKey;
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Image;
  cooldownOverlay: Phaser.GameObjects.Graphics;
  cooldownText: Phaser.GameObjects.Text;
  keyLabel: Phaser.GameObjects.Text;
}

export class GameWorld extends BaseGameWorld {
  // HUD elements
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
  private augmentSlotGraphics: Phaser.GameObjects.Graphics[] = [];

  // Phase tracking (console log only)
  private lastPhase: number = 0;
  private lastCycle: number = 0;

  // Breakthrough tracking
  private breakthroughShown: boolean = false;

  // R skill lock indicator
  private rSkillLockText: Phaser.GameObjects.Text | null = null;

  // Pause modal elements (auto-cleanup)
  private pauseModalElements: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super({ key: 'GamePhaserScene' });
  }

  init(data: { heroType?: 'knight' | 'archer' }): void {
    this.gameController = new GameController({ heroType: data.heroType || 'knight' });
    // Scene 재사용 시 상태 리셋.
    this.isPausedState = false;
    this.totalKills = 0;
    this.lastPhase = 0;
    this.lastCycle = 0;
    this.breakthroughShown = false;
    this.skillButtons = [];
    this.augmentSlotGraphics = [];
    this.pauseModalElements = [];
    this.rSkillLockText = null;
    this.isMovingLane = false;
  }

  create(): void {
    super.create();

    // Input (ESC / touch lane)
    this.setupInput();

    // Visibility handler
    this.setupVisibilityHandler();

    // Audio
    audioManager.init(this);
    audioManager.playBGM();

    // Pause / Stats 버튼 (HUD 와 별도)
    this.createPauseButton();
    this.createStatsButton();

    // Lane controls (mobile)
    this.createLaneControls();

    // 초기 증강 모달 — 500ms 딜레이로 scene 초기화 여유 확보 후 표시. 즉시 pause.
    this.time.delayedCall(500, () => {
      this.showAugmentModal(1);
    });
  }

  protected createHUD(): void {
    const barY = LAYOUT.BOTTOM_UI_START_Y;
    const barHeight = LAYOUT.BOTTOM_UI_HEIGHT;

    // Bottom bar
    this.bottomBar = this.add.graphics();
    this.bottomBar.fillStyle(0x1a1a2e, 1);
    this.bottomBar.fillRect(0, barY, GAME_CONFIG.WIDTH, barHeight);
    this.bottomBar.lineStyle(2, 0x444466, 1);
    this.bottomBar.lineBetween(0, barY, GAME_CONFIG.WIDTH, barY);
    this.bottomBar.setDepth(100);

    const leftPadding = 20;
    const barStartY = barY + 15;

    // HP Bar — ui_bar_bg + ui_bar_fill_green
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

    // XP Bar — ui_bar_bg + ui_bar_fill_blue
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

    // Separator
    const separator1 = this.add.graphics();
    separator1.lineStyle(2, 0x444444, 1);
    separator1.lineBetween(250, barY + 10, 250, barY + barHeight - 10);
    separator1.setDepth(101);

    // Skill buttons (center)
    this.createSkillButtons();

    const separator2 = this.add.graphics();
    separator2.lineStyle(2, 0x444444, 1);
    separator2.lineBetween(GAME_CONFIG.WIDTH - 300, barY + 10, GAME_CONFIG.WIDTH - 300, barY + barHeight - 10);
    separator2.setDepth(101);

    // Right section
    const rightX = GAME_CONFIG.WIDTH - 280;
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

    // Augment slot indicators — ui_slot_1a
    const slotStartX = GAME_CONFIG.WIDTH / 2 - 60;
    const slotY = LAYOUT.BOTTOM_UI_START_Y - 25;
    const useSlotImage = this.textures.exists('ui_slot_1a');
    for (let i = 0; i < 5; i++) {
      if (useSlotImage) {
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

      // Background — ui_btn_2 (blue)
      const bgTexture = this.textures.exists('ui_btn_2') ? 'ui_btn_2'
        : (this.textures.exists('btn_blue_square') ? 'btn_blue_square' : '__DEFAULT');
      const bg = this.add.image(0, 0, bgTexture);
      bg.setDisplaySize(70, 60);
      bg.setInteractive({ useHandCursor: true });

      // Skill icon — icon_01~03
      const iconKeys: Record<SkillKey, string> = { Q: 'icon_01', W: 'icon_02', E: 'icon_03', R: 'icon_01' };
      let icon: Phaser.GameObjects.Image | undefined;
      if (this.textures.exists(iconKeys[key])) {
        icon = this.add.image(0, -5, iconKeys[key]);
        icon.setScale(0.5);
      }

      // Key label
      const keyLabel = this.add.text(0, -18, key, {
        font: 'bold 14px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 3,
      });
      keyLabel.setOrigin(0.5, 0.5);

      // Skill name
      const nameLabel = this.add.text(0, 20, skill.name.substring(0, 2), {
        font: 'bold 9px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      });
      nameLabel.setOrigin(0.5, 0.5);

      // Cooldown overlay + text
      const cooldownOverlay = this.add.graphics();
      const cooldownText = this.add.text(0, 0, '', {
        font: 'bold 16px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
      });
      cooldownText.setOrigin(0.5, 0.5);
      cooldownText.setVisible(false);

      const items: Phaser.GameObjects.GameObject[] = [bg, keyLabel, nameLabel, cooldownOverlay, cooldownText];
      if (icon) items.splice(1, 0, icon);
      container.add(items);

      const button: SkillButton = { key, container, background: bg, cooldownOverlay, cooldownText, keyLabel };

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
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 - 80, '▲', () => this.moveHeroUp());
    this.createLaneButton(x, GAME_CONFIG.HEIGHT / 2 + 80, '▼', () => this.moveHeroDown());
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
      bg.setAngle(isDown ? 90 : -90);
    } else {
      const fallback = this.textures.exists('btn_blue_square') ? 'btn_blue_square' : '__DEFAULT';
      bg = this.add.image(0, 0, fallback);
      bg.setScale(1.4);
    }
    bg.setInteractive({ useHandCursor: true });

    const items: Phaser.GameObjects.GameObject[] = [bg];
    if (!useArrow) {
      const text = this.add.text(0, 0, symbol, {
        font: 'bold 28px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      });
      text.setOrigin(0.5, 0.5);
      items.push(text);
    }
    container.add(items);

    bg.on('pointerdown', () => bg.setAlpha(0.7));
    bg.on('pointerup', () => { bg.setAlpha(1); onClick(); });
    bg.on('pointerout', () => bg.setAlpha(1));
  }

  // =============================================
  // INPUT
  // =============================================

  protected setupInput(): void {
    super.setupInput();

    // ESC pause toggle
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.isPausedState) this.resume();
      else this.showPauseModal();
    });

    // Touch/click lane
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isPausedState || this.isGameOver()) return;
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

  // R skill level gate
  protected tryUseSkill(key: SkillKey): void {
    if (key === 'R' && this.gameController.getLevel() < 6) return;
    super.tryUseSkill(key);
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

  private setupVisibilityHandler(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.isPausedState) {
        this.showPauseModal();
      }
    });
  }

  // =============================================
  // EVENT HANDLING
  // =============================================

  protected onGameEvent(event: GameEvent): void {
    switch (event.type) {
      case 'level_up':
        this.onLevelUp(event.newLevel, event.isMilestone);
        break;
      case 'game_over':
        this.scene.start('GameOverScene', {
          sessionStats: this.buildSessionSnapshot(),
          augments: this.gameController.getAugmentService().getAugments().slice(),
        });
        break;
    }
  }

  private buildSessionSnapshot() {
    const kc = this.gameController.getKillCount();
    const augments = this.gameController.getAugmentService().getAugments();
    // 12종 하드코딩 — GameOverScene 이 요구하는 killsByType 전수 보장.
    const killsByType = {
      basic: kc.basic ?? 0,
      rush: kc.rush ?? 0,
      tank: kc.tank ?? 0,
      split: kc.split ?? 0,
      split_child: kc.split_child ?? 0,
      shifter: kc.shifter ?? 0,
      berserker: kc.berserker ?? 0,
      phantom: kc.phantom ?? 0,
      reflector: kc.reflector ?? 0,
      tunneler: kc.tunneler ?? 0,
      archer: kc.archer ?? 0,
      thrower: kc.thrower ?? 0,
    };
    return {
      finalScore: this.gameController.getScore(),
      timeSurvivedMs: this.gameController.getElapsedMs(),
      finalLevel: this.gameController.getLevel(),
      wave: 1,
      killsByType,
      augmentsChosen: augments.map(a => a.id),
      causeOfDeath: 'gate_destroyed' as const,
    };
  }

  // =============================================
  // HUD UPDATE
  // =============================================

  protected updateHUD(): void {
    const ctrl = this.gameController;
    const elapsed = ctrl.getElapsedMs();
    const min = Math.floor(elapsed / 60000);
    const sec = Math.floor((elapsed % 60000) / 1000);

    this.hudTexts.time.setText(`${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`);
    this.hudTexts.level.setText(`Lv. ${ctrl.getLevel()}`);
    this.hudTexts.score.setText(`Score: ${ctrl.getScore().toLocaleString()}`);
    this.hudTexts.kills.setText(`Kills: ${this.totalKills}`);

    const cycle = Math.floor(elapsed / 120000) + 1;
    const phase = Math.floor((elapsed % 120000) / 20000) + 1;

    // HP bar (ui_bar_fill_green)
    {
      const hero = ctrl.getHero();
      const hpRatio = Math.max(0, Math.min(1, hero.getStats().hp / hero.getStats().maxHp));
      const hpBarX = 20;
      const hpBarY = LAYOUT.BOTTOM_UI_START_Y + 15;
      const barWidth = 200;
      const barHeight = 18;
      if (this.textures.exists('ui_bar_fill_green')) {
        const hpFillImg = this.children.getByName('hpBarFill') as Phaser.GameObjects.Image | null;
        if (hpFillImg) {
          hpFillImg.setCrop(0, 0, hpFillImg.width * hpRatio, hpFillImg.height);
        }
        this.heroHpBarGraphics.clear();
      } else {
        this.heroHpBarGraphics.clear();
        this.heroHpBarGraphics.fillStyle(0x333333, 0.8);
        this.heroHpBarGraphics.fillRect(hpBarX, hpBarY, barWidth, barHeight);
        this.heroHpBarGraphics.fillStyle(0x2ecc71, 1);
        this.heroHpBarGraphics.fillRect(hpBarX, hpBarY, barWidth * hpRatio, barHeight);
      }
    }

    // XP bar (ui_bar_fill_blue)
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
        if (this.textures.exists('ui_btn_4')) {
          button.background.setTexture('ui_btn_4');
          button.background.clearTint();
        } else {
          button.background.setTint(0x666666);
        }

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
        if (this.textures.exists('ui_btn_2')) {
          button.background.setTexture('ui_btn_2');
          button.background.clearTint();
        } else {
          button.background.clearTint();
        }
        button.cooldownOverlay.clear();
      }
    }

    // R skill lock indicator
    const rButton = this.skillButtons.find(b => b.key === 'R');
    if (rButton) {
      if (ctrl.getLevel() < getSkillUnlockLevel(ctrl.getHeroType(), 'R')) {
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

    // Augment slots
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

    // Breakthrough (10분 돌파)
    if (elapsed >= 600000 && !this.breakthroughShown) {
      this.breakthroughShown = true;
      this.showBreakthroughAnnouncement();
    }
  }

  // =============================================
  // LEVEL UP
  // =============================================

  private onLevelUp(newLevel: number, isMilestone: boolean): void {
    // 연출 텍스트 (flash)
    const centerX = GAME_CONFIG.WIDTH / 2;
    const centerY = GAME_CONFIG.HEIGHT / 2 - 100;
    const text = this.add.text(centerX, centerY, `LEVEL ${newLevel}!`, {
      font: 'bold 48px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 4,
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

    // 모달
    this.showLevelUpModal(newLevel, isMilestone);
  }

  private showLevelUpModal(level: number, isMilestone: boolean): void {
    this.pause();

    // 3 random upgrades from STAT_UPGRADES (domain canonical)
    const allUpgrades = [...STAT_UPGRADES];
    const choices: StatUpgrade[] = [];
    for (let i = 0; i < 3 && allUpgrades.length > 0; i++) {
      const idx = Math.floor(Math.random() * allUpgrades.length);
      choices.push(allUpgrades.splice(idx, 1)[0]);
    }

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.8,
    );
    overlay.setDepth(500);
    overlay.setName('levelUpOverlay');

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, 80, 'LEVEL UP!', {
      font: 'bold 56px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 4,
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

      // Card bg — ui_frame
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

      // Select button — ui_btn_2
      let selectBtnImage: Phaser.GameObjects.Image | undefined;
      const btnBg = this.add.graphics();
      if (this.textures.exists('ui_btn_2')) {
        selectBtnImage = this.add.image(0, cardHeight / 2 - 55, 'ui_btn_2');
        selectBtnImage.setDisplaySize(140, 45);
      } else {
        btnBg.fillStyle(0x27ae60, 1);
        btnBg.fillRoundedRect(-80, cardHeight / 2 - 80, 160, 50, 10);
      }

      const btnText = this.add.text(0, cardHeight / 2 - 55, 'SELECT', { font: 'bold 24px NeoDGM', color: '#1a1a2e' });
      btnText.setOrigin(0.5, 0.5);

      const items: Phaser.GameObjects.GameObject[] = [bg, iconBg, icon, nameText, descText, btnBg, btnText];
      if (selectBtnImage) items.splice(items.length - 1, 0, selectBtnImage);
      container.add(items);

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
    this.gameController.applyStatUpgrade(upgrade);

    this.closeLevelUpModal();

    if (isMilestone) {
      this.showAugmentModal(level);
    } else {
      this.resume();
    }
  }

  private closeLevelUpModal(): void {
    ['levelUpOverlay', 'levelUpTitle', 'levelUpSubtitle'].forEach((name) => {
      this.children.getByName(name)?.destroy();
    });
    for (let i = 0; i < 3; i++) {
      this.children.getByName(`levelUpChoice${i}`)?.destroy();
      this.children.getByName(`levelUpChoiceHit${i}`)?.destroy();
    }
  }

  // =============================================
  // AUGMENT MODAL
  // =============================================

  private showAugmentModal(level: number): void {
    if (!this.isPausedState) this.pause();

    const probs = AUGMENT_PROBABILITIES[level as keyof typeof AUGMENT_PROBABILITIES];
    if (!probs) {
      this.resume();
      return;
    }

    const choices = this.selectRandomAugments(probs as Record<AugmentTier, number>);
    if (choices.length === 0) {
      this.resume();
      return;
    }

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

    choices.forEach((augment, index) => {
      const x = startX + index * (cardWidth + cardSpacing);
      const tierColor = tierColors[augment.tier] || 0xffffff;

      const container = this.add.container(x, cardY);
      container.setDepth(502);
      container.setName(`augmentChoice${index}`);

      // Card bg — ui_frame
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

      // Select button — ui_btn_2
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

      const items: Phaser.GameObjects.GameObject[] = [bg, tierBadgeBg, tierText, iconBg, icon, nameText, descText, btnBg, btnText];
      if (selectBtnImage) items.splice(items.length - 1, 0, selectBtnImage);
      container.add(items);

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
    const existingIds = new Set<string>(this.gameController.getAugmentService().getAugments().map(a => a.id));

    for (let i = 0; i < 3; i++) {
      const roll = Math.random();
      let tier: AugmentTier;
      if (roll < probs.platinum) tier = 'platinum';
      else if (roll < probs.platinum + probs.gold) tier = 'gold';
      else tier = 'silver';

      const tierAugments = getAugmentsByTier(tier).filter(a => !existingIds.has(a.id));
      if (tierAugments.length > 0) {
        const augment = tierAugments[Math.floor(Math.random() * tierAugments.length)];
        choices.push(augment);
        existingIds.add(augment.id);
      }
    }
    return choices;
  }

  private selectAugment(augment: Augment): void {
    this.gameController.addAugment(augment);
    this.closeAugmentModal();
    this.resume();
  }

  private closeAugmentModal(): void {
    ['augmentOverlay', 'augmentTitle', 'augmentSubtitle'].forEach((name) => {
      this.children.getByName(name)?.destroy();
    });
    for (let i = 0; i < 3; i++) {
      this.children.getByName(`augmentChoice${i}`)?.destroy();
      this.children.getByName(`augmentChoiceHit${i}`)?.destroy();
    }
  }

  // =============================================
  // PAUSE / STATS BUTTONS & MODALS
  // =============================================

  private createPauseButton(): void {
    const x = GAME_CONFIG.WIDTH - 50;
    const y = 30;

    // ui_btn_sm_1 (orange) fallback to text
    const useImage = this.textures.exists('ui_btn_sm_1');
    let hitTarget: Phaser.GameObjects.GameObject;
    if (useImage) {
      const img = this.add.image(x, y, 'ui_btn_sm_1');
      img.setDisplaySize(40, 40).setDepth(200).setInteractive({ useHandCursor: true });
      const icon = this.add.text(x, y, '⏸', { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5, 0.5).setDepth(201);
      icon.setName('pauseBtnIcon');
      hitTarget = img;
    } else {
      const btn = this.add.text(x, y, '⏸', {
        fontSize: '28px', color: '#ffffff',
      }).setOrigin(0.5, 0.5).setDepth(200).setInteractive({ useHandCursor: true });
      hitTarget = btn;
    }

    (hitTarget as Phaser.GameObjects.GameObject & { on: Phaser.GameObjects.Image['on'] }).on('pointerdown', () => this.showPauseModal());
  }

  private createStatsButton(): void {
    const x = GAME_CONFIG.WIDTH - 100;
    const y = 30;

    const useImage = this.textures.exists('ui_btn_sm_2');
    let hitTarget: Phaser.GameObjects.GameObject;
    if (useImage) {
      const img = this.add.image(x, y, 'ui_btn_sm_2');
      img.setDisplaySize(40, 40).setDepth(200).setInteractive({ useHandCursor: true });
      const icon = this.add.text(x, y, '📊', { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5, 0.5).setDepth(201);
      icon.setName('statsBtnIcon');
      hitTarget = img;
    } else {
      const btn = this.add.text(x, y, '📊', {
        fontSize: '24px', color: '#ffffff',
      }).setOrigin(0.5, 0.5).setDepth(200).setInteractive({ useHandCursor: true });
      hitTarget = btn;
    }

    (hitTarget as Phaser.GameObjects.GameObject & { on: Phaser.GameObjects.Image['on'] }).on('pointerdown', () => this.showStatsModal());
  }

  private showStatsModal(): void {
    if (this.isPausedState) return;
    this.pause();

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      400, 500, 0x000000, 0.85,
    ).setDepth(300);

    const hero = this.gameController.getHero();
    const stats = hero.getStats();
    const augments = this.gameController.getAugmentService().getAugments();

    const lines = [
      `${this.gameController.getHeroType() === 'knight' ? '기사' : '궁수'} Lv.${this.gameController.getLevel()}`,
      '',
      `ATK: ${stats.atk.toFixed(1)}`,
      `ATK Speed: ${stats.atkSpeed.toFixed(2)}`,
      `Crit: ${(stats.critChance * 100).toFixed(0)}% / ${(stats.critDamage * 100).toFixed(0)}%`,
      `DEF: ${stats.def}`,
      `Range: ${stats.range}px`,
      `HP: ${stats.hp}/${stats.maxHp}`,
      '',
      `증강 (${augments.length}/5):`,
      ...augments.map(a => `  [${a.tier}] ${a.name}`),
    ];

    const text = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 200, lines.join('\n'), {
      fontSize: '16px', color: '#ffffff', lineSpacing: 8, align: 'center',
    }).setOrigin(0.5, 0).setDepth(301);

    const closeBtn = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 + 220, '닫기', {
      fontSize: '20px', color: '#ffff00', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(301).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      overlay.destroy();
      text.destroy();
      closeBtn.destroy();
      this.resume();
    });
  }

  private showPauseModal(): void {
    if (this.isPausedState) return;
    this.pause();
    audioManager.pauseBGM();

    const overlay = this.add.rectangle(
      GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2,
      GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT, 0x000000, 0.7,
    ).setDepth(600);
    this.pauseModalElements.push(overlay);

    const title = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 140, 'PAUSED', {
      font: 'bold 48px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(601);
    this.pauseModalElements.push(title);

    // Mute toggle — ui_toggle_on / ui_toggle_off
    const isMuted = audioManager.isSoundMuted();
    if (this.textures.exists('ui_toggle_on') && this.textures.exists('ui_toggle_off')) {
      const toggleImg = this.add.image(GAME_CONFIG.WIDTH / 2 - 60, GAME_CONFIG.HEIGHT / 2 - 60, isMuted ? 'ui_toggle_off' : 'ui_toggle_on');
      toggleImg.setDisplaySize(56, 32).setDepth(601).setInteractive({ useHandCursor: true });
      toggleImg.on('pointerup', () => {
        const nowMuted = audioManager.toggleMute();
        toggleImg.setTexture(nowMuted ? 'ui_toggle_off' : 'ui_toggle_on');
      });
      this.pauseModalElements.push(toggleImg);

      const volumeLabel = this.add.text(GAME_CONFIG.WIDTH / 2 + 10, GAME_CONFIG.HEIGHT / 2 - 60, isMuted ? '음악 OFF' : '음악 ON', {
        font: '20px NeoDGM', color: '#ffffff',
      }).setOrigin(0, 0.5).setDepth(601);
      this.pauseModalElements.push(volumeLabel);
      toggleImg.on('pointerup', () => {
        volumeLabel.setText(audioManager.isSoundMuted() ? '음악 OFF' : '음악 ON');
      });
    }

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
    this.resume();
    audioManager.resumeBGM();
  }

  // =============================================
  // BREAKTHROUGH ANNOUNCEMENT
  // =============================================

  private showBreakthroughAnnouncement(): void {
    const text = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 80, 'BREAKTHROUGH!', {
      font: 'bold 56px NeoDGM', color: '#ffd700', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(300).setAlpha(0);

    const sub = this.add.text(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT / 2 - 30, '10분 돌파! 난이도가 급격히 상승합니다!', {
      font: '24px NeoDGM', color: '#ffffff', stroke: '#000000', strokeThickness: 2,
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

}
