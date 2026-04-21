// GamePhaserScene - Thin presentation layer over the domain GameController

import Phaser from 'phaser';
import { GameController } from '../domain/services/GameController';
import type { GameEvent } from '../domain/services/GameController';
import { GAME_CONFIG, COLORS, LANES, LANE_ORDER, LAYOUT } from '../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT } from '../domain/constants/BalanceConstants';

export class GamePhaserScene extends Phaser.Scene {
  protected gameController!: GameController;
  private heroSprite!: Phaser.GameObjects.Sprite;
  private enemySprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private enemyHealthBars: Map<string, Phaser.GameObjects.Graphics> = new Map();
  private wallGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'GamePhaserScene' });
  }

  init(data: { heroType?: 'knight' | 'archer' }) {
    this.gameController = new GameController({ heroType: data.heroType || 'knight' });
  }

  create() {
    this.createBackground();
    this.createWall();

    const heroType = this.gameController.getHeroType();
    const heroTexture = heroType === 'archer' ? 'archer_idle' : 'hero_idle';
    const heroX = DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset;
    this.heroSprite = this.add.sprite(heroX, LANES.mid.y, heroTexture);
    this.heroSprite.setDepth(10);

    try {
      if (this.anims.exists(`${heroType}_idle`)) {
        this.heroSprite.play(`${heroType}_idle`);
      }
    } catch (_e) { /* animation may not exist */ }

    this.setupInput();

    if (this.scene.get('UIScene')) {
      this.scene.launch('UIScene');
    }
  }

  update(_time: number, delta: number) {
    if (!this.gameController || this.gameController.isGameOver()) return;

    const result = this.gameController.tick(delta);
    this.processEvents(result.events);
    this.syncEnemies();
    this.syncHero();
  }

  protected processEvents(events: GameEvent[]) {
    for (const event of events) {
      switch (event.type) {
        case 'enemy_spawned':
          this.onEnemySpawned(event);
          break;
        case 'enemy_damaged':
          this.onEnemyDamaged(event);
          break;
        case 'enemy_killed':
          this.onEnemyKilled(event);
          break;
        case 'gate_damaged':
          // Flash gate red — visual only
          break;
        case 'hero_attack':
          // Play attack animation — future enhancement
          break;
        case 'level_up':
          // Show level up effect; if milestone, show augment selection
          break;
        case 'game_over':
          this.scene.start('GameOverScene', {
            score: event.finalScore,
            timeSurvived: event.timeSurvivedMs,
          });
          break;
        case 'enemy_split':
          // Children already spawned in domain, will appear on next sync
          break;
        case 'lane_shift':
          // Sprite position updated on sync
          break;
        case 'berserk':
          this.onBerserk(event.enemyId);
          break;
        case 'clone_spawned':
        case 'reflect_start':
        case 'reflect_end':
        case 'portal_created':
          // Future visual enhancements
          break;
      }
    }
  }

  private onEnemySpawned(event: { enemyId: string; enemyType: string; isElite: boolean; x: number; y: number }) {
    const textureMap: Record<string, string> = {
      basic: 'enemy_basic',
      rush: 'enemy_rush',
      tank: 'enemy_tank',
      split: 'enemy_split',
      split_child: 'enemy_basic',
      shifter: 'enemy_basic',
      berserker: 'enemy_basic',
      phantom: 'enemy_basic',
      reflector: 'enemy_basic',
      tunneler: 'enemy_basic',
    };
    const texture = textureMap[event.enemyType] || 'enemy_basic';

    const sprite = this.add.sprite(event.x, event.y, texture);
    sprite.setDepth(5);

    if (event.isElite) {
      sprite.setTint(COLORS.ELITE_TINT);
      sprite.setScale(1.2);
    }

    this.enemySprites.set(event.enemyId, sprite);

    const healthBar = this.add.graphics();
    healthBar.setDepth(6);
    this.enemyHealthBars.set(event.enemyId, healthBar);
  }

  private onEnemyDamaged(event: { enemyId: string; damage: number; isCrit: boolean }) {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite) return;

    sprite.setTint(0xffffff);
    this.time.delayedCall(100, () => {
      if (sprite.active) sprite.clearTint();
    });

    const color = event.isCrit ? '#ffff00' : '#ffffff';
    const text = this.add.text(sprite.x, sprite.y - 40, `${event.damage}`, {
      fontSize: event.isCrit ? '18px' : '14px',
      color,
      fontStyle: event.isCrit ? 'bold' : 'normal',
    });
    text.setDepth(20);

    this.tweens.add({
      targets: text,
      y: text.y - 30,
      alpha: 0,
      duration: 600,
      onComplete: () => text.destroy(),
    });
  }

  private onEnemyKilled(event: { enemyId: string }) {
    const sprite = this.enemySprites.get(event.enemyId);
    if (sprite) {
      sprite.destroy();
      this.enemySprites.delete(event.enemyId);
    }
    const healthBar = this.enemyHealthBars.get(event.enemyId);
    if (healthBar) {
      healthBar.destroy();
      this.enemyHealthBars.delete(event.enemyId);
    }
  }

  private onBerserk(enemyId: string) {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) {
      sprite.setTint(0xff0000);
      sprite.setScale(1.1);
    }
  }

  private syncEnemies() {
    const enemies = this.gameController.getEnemies();
    const enemyMap = new Map(enemies.map(e => [e.id, e]));

    for (const [id, sprite] of this.enemySprites) {
      const enemy = enemyMap.get(id);
      if (!enemy || !enemy.isAlive()) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      const pos = enemy.getPosition();
      sprite.x = pos.x;
      sprite.y = pos.y;

      this.updateHealthBar(id, enemy.getHp(), enemy.getMaxHp(), pos.x, pos.y, enemy.isElite);
    }
  }

  private updateHealthBar(id: string, hp: number, maxHp: number, x: number, y: number, isElite: boolean) {
    const bar = this.enemyHealthBars.get(id);
    if (!bar) return;

    bar.clear();
    const barWidth = 40;
    const barHeight = 4;
    const bx = x - barWidth / 2;
    const by = y - 30;

    bar.fillStyle(0x333333, 0.8);
    bar.fillRect(bx, by, barWidth, barHeight);

    const ratio = Math.max(0, hp / maxHp);
    bar.fillStyle(isElite ? COLORS.ELITE_TINT : 0x00ff00, 1);
    bar.fillRect(bx, by, barWidth * ratio, barHeight);
  }

  private syncHero() {
    const lane = this.gameController.getHeroLane();
    const targetY = LANES[lane].y;
    if (Math.abs(this.heroSprite.y - targetY) > 1) {
      this.heroSprite.y += (targetY - this.heroSprite.y) * 0.15;
    }
  }

  protected createBackground() {
    const bg = this.add.graphics();
    bg.setDepth(-1);

    // UI area
    bg.fillStyle(0x1a1a2e, 1);
    bg.fillRect(0, 0, GAME_CONFIG.WIDTH, LAYOUT.UI_AREA_PX);

    // Game area lanes
    const gameStartY = LAYOUT.GAME_AREA_START_Y;
    const laneHeight = LAYOUT.GAME_AREA_PX / 3;
    const colors = [0x3d6b3d, 0x4a7a4a, 0x3d6b3d];

    LANE_ORDER.forEach((_lane: string, index: number) => {
      bg.fillStyle(colors[index], 1);
      bg.fillRect(0, gameStartY + index * laneHeight, GAME_CONFIG.WIDTH, laneHeight);
    });

    // Lane dividers
    bg.lineStyle(2, 0x555555, 0.5);
    bg.lineBetween(0, LANES.top.y + laneHeight / 2, GAME_CONFIG.WIDTH, LANES.top.y + laneHeight / 2);
    bg.lineBetween(0, LANES.mid.y + laneHeight / 2, GAME_CONFIG.WIDTH, LANES.mid.y + laneHeight / 2);
  }

  protected createWall() {
    this.wallGraphics = this.add.graphics();
    this.wallGraphics.setDepth(5);
    this.wallGraphics.fillStyle(0x8b4513, 1);
    this.wallGraphics.fillRect(0, LAYOUT.GAME_AREA_START_Y, DOMAIN_LAYOUT.wallX, LAYOUT.GAME_AREA_PX);
  }

  protected setupInput() {
    this.input.keyboard?.on('keydown-UP', () => this.gameController.moveHeroUp());
    this.input.keyboard?.on('keydown-DOWN', () => this.gameController.moveHeroDown());

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < this.heroSprite.y - 30) {
        this.gameController.moveHeroUp();
      } else if (pointer.y > this.heroSprite.y + 30) {
        this.gameController.moveHeroDown();
      }
    });
  }

  shutdown() {
    this.enemySprites.forEach(s => s.destroy());
    this.enemySprites.clear();
    this.enemyHealthBars.forEach(h => h.destroy());
    this.enemyHealthBars.clear();
  }
}
