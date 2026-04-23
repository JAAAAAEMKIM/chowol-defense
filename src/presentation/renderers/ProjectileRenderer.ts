import Phaser from 'phaser';
import type { GameController } from '../../domain/services/GameController';
import type { GameEvent } from '../../domain/services/GameController';
import type { IRenderer } from './IRenderer';
import type { EffectRenderer } from './EffectRenderer';

export class ProjectileRenderer implements IRenderer {
  private scene!: Phaser.Scene;
  private effectRenderer: EffectRenderer;

  private enemyProjectileSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private heroProjectileSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();

  constructor(effectRenderer: EffectRenderer) {
    this.effectRenderer = effectRenderer;
  }

  init(scene: Phaser.Scene, _gc: GameController): void {
    this.scene = scene;
  }

  handleEvent(event: GameEvent): void {
    switch (event.type) {
      case 'projectile_spawned':
        if (event.kind === 'enemy_to_gate') {
          this.onEnemyProjectileSpawned(event);
        } else {
          this.onHeroProjectileSpawned(event);
        }
        break;
      case 'projectile_hit_gate':
      case 'projectile_expired':
        this.onEnemyProjectileEnded(event.projectileId);
        break;
      case 'projectile_hit_enemy':
        this.onHeroProjectileHit(event);
        break;
    }
  }

  syncPerTick(gc: GameController, _elapsedMs: number): void {
    const heroProjectiles = gc.getHeroProjectiles();
    const heroLive = new Set(heroProjectiles.map(p => p.id));
    for (const p of heroProjectiles) {
      const sprite = this.heroProjectileSprites.get(p.id);
      if (sprite) { sprite.x = p.x; sprite.y = p.y; }
    }
    for (const [id, sprite] of this.heroProjectileSprites) {
      if (!heroLive.has(id)) { sprite.destroy(); this.heroProjectileSprites.delete(id); }
    }

    const enemyProjectiles = gc.getEnemyProjectiles();
    const enemyLive = new Set(enemyProjectiles.map(p => p.id));
    for (const p of enemyProjectiles) {
      const sprite = this.enemyProjectileSprites.get(p.id);
      if (sprite) { sprite.x = p.x; sprite.y = p.y; }
    }
    for (const [id, sprite] of this.enemyProjectileSprites) {
      if (!enemyLive.has(id)) { sprite.destroy(); this.enemyProjectileSprites.delete(id); }
    }
  }

  destroy(): void {
    this.enemyProjectileSprites.forEach(s => s.destroy());
    this.enemyProjectileSprites.clear();
    this.heroProjectileSprites.forEach(s => s.destroy());
    this.heroProjectileSprites.clear();
  }

  // ── Private ──────────────────────────────────────────────────────────────────

  private onEnemyProjectileSpawned(event: { projectileId: string; x: number; y: number }): void {
    const texKey = this.scene.textures.exists('arrow_red') ? 'arrow_red' : 'arrow';
    const sprite = this.scene.add.sprite(event.x, event.y, texKey);
    sprite.setDepth(6);
    sprite.setFlipX(true);
    sprite.setScale(0.8);
    this.enemyProjectileSprites.set(event.projectileId, sprite);
  }

  private onEnemyProjectileEnded(projectileId: string): void {
    const sprite = this.enemyProjectileSprites.get(projectileId);
    if (!sprite) return;
    this.effectRenderer.showImpact(sprite.x, sprite.y, { scale: 0.6 });
    sprite.destroy();
    this.enemyProjectileSprites.delete(projectileId);
  }

  private onHeroProjectileSpawned(event: { projectileId: string; x: number; y: number }): void {
    const texKey = this.scene.textures.exists('freeze_ball') ? 'freeze_ball' : 'arrow';
    const sprite = this.scene.add.sprite(event.x, event.y, texKey);
    sprite.setDepth(7);
    sprite.setScale(1.0);
    if (this.scene.anims.exists('freeze_ball_fly')) {
      sprite.play('freeze_ball_fly');
    }
    this.heroProjectileSprites.set(event.projectileId, sprite);
  }

  private onHeroProjectileHit(event: { projectileId: string; x: number; y: number }): void {
    const sprite = this.heroProjectileSprites.get(event.projectileId);
    if (sprite) {
      sprite.destroy();
      this.heroProjectileSprites.delete(event.projectileId);
    }
    this.effectRenderer.showFreezeImpact(event.x, event.y);
  }
}
