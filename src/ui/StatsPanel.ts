// StatsPanel — world-injected UI component (task-006 Phase 6c).
// ADR-013 원칙: gameState singleton 의존 제거. constructor 에 IWorld 주입.

import Phaser from 'phaser';
import type { IWorld } from '../presentation/interfaces/IWorld';

export interface StatsPanelConfig {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class StatsPanel {
  private scene: Phaser.Scene;
  private world: IWorld;
  private container: Phaser.GameObjects.Container;
  private config: StatsPanelConfig;

  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private atkText!: Phaser.GameObjects.Text;
  private critText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, world: IWorld, config: StatsPanelConfig) {
    this.scene = scene;
    this.world = world;
    this.config = config;
    this.container = this.scene.add.container(config.x, config.y);
  }

  create(): void {
    const { width, height } = this.config;
    const centerX = width / 2;

    const bg = this.scene.add.graphics();
    bg.fillStyle(0x1a1a2e, 0.9);
    bg.fillRoundedRect(0, 0, width, height, 8);
    bg.lineStyle(2, 0x444444, 1);
    bg.strokeRoundedRect(0, 0, width, height, 8);
    this.container.add(bg);

    const title = this.scene.add.text(centerX, 20, '영웅 상태', {
      font: 'bold 20px Arial', color: '#ffd700',
    });
    title.setOrigin(0.5, 0);
    this.container.add(title);

    this.levelText = this.scene.add.text(20, 50, 'Lv. 1', {
      font: 'bold 18px Arial', color: '#ffd700',
    });
    this.container.add(this.levelText);

    this.hpText = this.scene.add.text(20, 80, 'HP: 0/0', {
      font: '16px Arial', color: '#2ecc71',
    });
    this.container.add(this.hpText);

    this.atkText = this.scene.add.text(20, 105, 'ATK: 0', {
      font: '16px Arial', color: '#e74c3c',
    });
    this.container.add(this.atkText);

    this.critText = this.scene.add.text(20, 130, 'CRIT: 0%', {
      font: '16px Arial', color: '#f39c12',
    });
    this.container.add(this.critText);

    const divider = this.scene.add.graphics();
    divider.lineStyle(1, 0x666666, 1);
    divider.lineBetween(10, 160, width - 10, 160);
    this.container.add(divider);

    this.waveText = this.scene.add.text(20, 175, 'Wave 1', {
      font: 'bold 16px Arial', color: '#ff6b6b',
    });
    this.container.add(this.waveText);

    this.scoreText = this.scene.add.text(20, 200, 'Score: 0', {
      font: '16px Arial', color: '#ffffff',
    });
    this.container.add(this.scoreText);

    this.container.setDepth(103);

    this.update();
  }

  update(): void {
    this.updateLevel();
    this.updateHP();
    this.updateStats();
    this.updateScore();
    // task-006: wave 는 domain 이 아직 소유하지 않음 (legacy concept). eventManager 경유로 외부에서 갱신.
  }

  private updateLevel(): void {
    const level = this.world.getLevel();
    this.levelText.setText(`Lv. ${level}`);
  }

  private updateHP(): void {
    const hero = this.world.getHeroSnapshot();
    this.hpText.setText(`HP: ${Math.floor(hero.hp)}/${Math.floor(hero.maxHp)}`);
  }

  private updateStats(): void {
    const hero = this.world.getHeroSnapshot();
    this.atkText.setText(`ATK: ${Math.floor(hero.atk)}`);
    const critPercent = (hero.critChance * 100).toFixed(1);
    this.critText.setText(`CRIT: ${critPercent}%`);
  }

  /** Wave 는 domain SSoT 가 아직 없으므로 외부(legacy wave system) 가 setWave() 로 강제 설정한다. */
  setWave(wave: number): void {
    this.waveText.setText(`Wave ${wave}`);
  }

  private updateScore(): void {
    const score = this.world.getScore();
    this.scoreText.setText(`Score: ${score.toLocaleString()}`);
  }

  destroy(): void {
    this.container.destroy();
  }
}
