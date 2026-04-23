import Phaser from 'phaser';
import type { GameController } from '../../domain/services/GameController';
import type { GameEvent } from '../../domain/services/GameController';
import { EffectSystem } from '../../systems/EffectSystem';
import type { IRenderer } from './IRenderer';

/**
 * EffectRenderer — pure visual wrapper (leaf, no enemy/hero/projectile state).
 * Exposes showSlash / showImpact / showFreezeImpact for other renderers to call.
 */
export class EffectRenderer implements IRenderer {
  private scene!: Phaser.Scene;
  effectSystem!: EffectSystem;

  init(scene: Phaser.Scene, _gc: GameController): void {
    this.scene = scene;
    this.effectSystem = new EffectSystem(scene);
  }

  handleEvent(_event: GameEvent): void {
    // EffectRenderer is called directly by other renderers — no event routing needed here.
  }

  syncPerTick(_gc: GameController, _elapsedMs: number): void {
    // No per-tick state to sync
  }

  destroy(): void {
    // EffectSystem holds no persistent resources
  }

  // ── Public API used by other renderers ──────────────────────────────────────

  showSlash(from: { x: number; y: number }, to: { x: number; y: number }): void {
    this.effectSystem.showSlash(from, to);
  }

  showImpact(x: number, y: number, config?: { scale?: number; tint?: number }): void {
    this.effectSystem.showImpact(x, y, config);
  }

  showFreezeImpact(x: number, y: number): void {
    if (this.scene.anims.exists('freeze_impact_burst')) {
      const impact = this.scene.add.sprite(x, y, 'freeze_impact');
      impact.setDepth(8);
      impact.setScale(1.2);
      impact.play('freeze_impact_burst');
      impact.once('animationcomplete', () => impact.destroy());
    } else {
      this.effectSystem.showImpact(x, y, { scale: 0.8 });
    }
  }

  showPortal(position: { x: number; y: number }): void {
    const portal = this.scene.add.graphics();
    portal.setDepth(4);
    portal.fillStyle(0x9b59b6, 0.6);
    portal.fillCircle(position.x, position.y, 25);
    portal.lineStyle(3, 0xbb77dd, 1);
    portal.strokeCircle(position.x, position.y, 25);

    this.scene.tweens.add({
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

  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    this.effectSystem.showDamageNumber(x, y, damage, isCrit);
  }
}
