// PracticeScene - Presentation layer practice mode using GameController
// Extends GamePhaserScene with infinite gate HP, augment UI panel, and DPS stats

import Phaser from 'phaser';
import { GamePhaserScene } from './GamePhaserScene';
import { GameController } from '../domain/services/GameController';
import { GAME_CONFIG, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT } from '../domain/constants/BalanceConstants';

export class PracticeScene extends GamePhaserScene {
  // Practice-specific stats
  private totalDamage: number = 0;
  private damageHistory: { time: number; damage: number }[] = [];
  private hitCount: number = 0;

  // UI elements
  private dpsText!: Phaser.GameObjects.Text;
  private totalDamageText!: Phaser.GameObjects.Text;
  private hitCountText!: Phaser.GameObjects.Text;

  // Dummy labels for per-lane damage display
  private dummyLabels: Map<string, Phaser.GameObjects.Text> = new Map();

  constructor() {
    super();
    // Override scene key
    this.sys.settings.key = 'PracticeScene';
  }

  init(data: { heroType?: 'knight' | 'archer' }) {
    // Create controller in practice mode — infinite gate HP, no auto-spawning
    this.gameController = new GameController({ heroType: data.heroType || 'knight', practiceMode: true });
  }

  create() {
    this.resetPracticeState();

    this.createBackground();
    this.createWall();
    this.createHeroSprite();
    this.createDummies();
    this.createStatsDisplay();
    this.createControls();
    this.setupInput();

    if (this.scene.get('UIScene')) {
      this.scene.launch('UIScene');
    }
  }

  private resetPracticeState() {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;
  }

  private createHeroSprite() {
    const heroType = this.gameController.getHeroType();
    const heroTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
    const heroX = DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset;
    const heroSprite = this.add.sprite(heroX, LANES.mid.y, heroTexture);
    heroSprite.setDepth(10);

    try {
      if (this.anims.exists(`${heroType}_idle`)) {
        heroSprite.play(`${heroType}_idle`);
      }
    } catch (_e) { /* animation may not exist */ }
  }

  private createDummies() {
    // Spawn domain-level dummies so the hero can actually attack them
    LANE_ORDER.forEach((lane) => {
      this.gameController.spawnDummy(lane);
    });

    // Create per-lane damage labels for visual feedback
    LANE_ORDER.forEach((lane) => {
      const y = LANES[lane].y;
      const dummyX = 300; // matches domain dummy position

      const dmgLabel = this.add.text(dummyX, y + 50, '피해: 0', {
        fontSize: '13px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2,
      });
      dmgLabel.setOrigin(0.5, 0);
      dmgLabel.setDepth(6);

      this.dummyLabels.set(lane, dmgLabel);
    });
  }

  private createStatsDisplay() {
    const statsX = GAME_CONFIG.WIDTH - 150;

    this.dpsText = this.add.text(statsX, 20, 'DPS: 0', {
      fontSize: '18px',
      color: '#ff6666',
      fontStyle: 'bold',
    });
    this.dpsText.setOrigin(0.5, 0);
    this.dpsText.setDepth(100);

    this.totalDamageText = this.add.text(statsX, 46, '총 피해: 0', {
      fontSize: '14px',
      color: '#ffffff',
    });
    this.totalDamageText.setOrigin(0.5, 0);
    this.totalDamageText.setDepth(100);

    this.hitCountText = this.add.text(statsX, 68, '타격: 0회', {
      fontSize: '14px',
      color: '#aaaaaa',
    });
    this.hitCountText.setOrigin(0.5, 0);
    this.hitCountText.setDepth(100);
  }

  private createControls() {
    // Back button
    this.createSimpleButton(100, 30, '← 돌아가기', () => {
      this.scene.start('MenuScene');
    });

    // Reset stats button
    this.createSimpleButton(280, 30, '리셋', () => {
      this.resetStats();
    });
  }

  private createSimpleButton(x: number, y: number, label: string, callback: () => void) {
    const container = this.add.container(x, y);
    container.setDepth(100);

    const bg = this.add.rectangle(0, 0, 140, 40, 0x4a4a6a, 1);
    bg.setStrokeStyle(2, 0x6a6a8a);
    container.add(bg);

    const text = this.add.text(0, 0, label, {
      fontSize: '14px',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(0x5a5a7a));
    bg.on('pointerout', () => bg.setFillStyle(0x4a4a6a));
    bg.on('pointerup', () => callback());
  }

  private resetStats() {
    this.totalDamage = 0;
    this.damageHistory = [];
    this.hitCount = 0;

    this.gameController.resetDummies();
    this.gameController.resetDamageTracking();

    this.dummyLabels.forEach(label => label.setText('피해: 0'));
    this.updateStatsUI();
  }

  update(time: number, delta: number) {
    if (!this.gameController || this.gameController.isGameOver()) return;

    const result = this.gameController.tick(delta);

    // Process events (practice mode won't generate game_over)
    this.processEvents(result.events);

    // Track damage events for DPS
    for (const event of result.events) {
      if (event.type === 'enemy_damaged') {
        this.totalDamage += event.damage;
        this.hitCount++;
        this.damageHistory.push({ time, damage: event.damage });
        if (this.damageHistory.length > 1000) {
          this.damageHistory = this.damageHistory.slice(-500);
        }

        // Update per-lane dummy label
        this.updateDummyLabel(event.enemyId, event.damage);
      }
    }

    this.updateDPS(time);
  }

  private updateDummyLabel(enemyId: string, damage: number) {
    // Match enemyId to current hero lane dummy for display feedback
    const lane = this.gameController.getHeroLane();
    const label = this.dummyLabels.get(lane);
    if (label) {
      const current = parseInt(label.text.replace(/[^0-9]/g, '') || '0', 10);
      label.setText(`피해: ${this.formatNumber(current + damage)}`);
    }
    // Suppress unused-variable warning
    void enemyId;
  }

  private updateDPS(time: number) {
    const cutoff = time - 5000;
    this.damageHistory = this.damageHistory.filter(h => h.time >= cutoff);

    const recentTotal = this.damageHistory.reduce((sum, h) => sum + h.damage, 0);
    const dps = Math.floor(recentTotal / 5);

    this.dpsText?.setText(`DPS: ${this.formatNumber(dps)}`);
    this.totalDamageText?.setText(`총 피해: ${this.formatNumber(this.totalDamage)}`);
    this.hitCountText?.setText(`타격: ${this.hitCount}회`);
  }

  private updateStatsUI() {
    this.dpsText?.setText('DPS: 0');
    this.totalDamageText?.setText('총 피해: 0');
    this.hitCountText?.setText('타격: 0회');
  }

  private formatNumber(num: number): string {
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K';
    return Math.floor(num).toString();
  }

  protected createBackground() {
    super.createBackground();

    // Practice panel background on the left
    const panel = this.add.graphics();
    panel.setDepth(-1);
    panel.fillStyle(0x1a1a2e, 0.95);
    panel.fillRect(0, 0, 0, GAME_CONFIG.HEIGHT); // No panel for minimal practice scene
    // Border on UI area only
    panel.lineStyle(1, 0x444466, 0.5);
    panel.lineBetween(0, LAYOUT.UI_AREA_PX, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);
  }

  protected setupInput() {
    super.setupInput();

    // ESC returns to menu
    this.input.keyboard?.on('keydown-ESC', () => {
      this.scene.start('MenuScene');
    });
  }

  shutdown() {
    super.shutdown();
    this.dummyLabels.forEach(l => l.destroy());
    this.dummyLabels.clear();
  }
}
