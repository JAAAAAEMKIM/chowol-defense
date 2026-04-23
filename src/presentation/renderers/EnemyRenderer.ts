import Phaser from 'phaser';
import type { GameController } from '../../domain/services/GameController';
import type { GameEvent } from '../../domain/services/GameController';
import type { EnemyModel } from '../../domain/models/EnemyModel';
import { getEnemyRenderConfig } from '../../domain/constants/HeroRenderConfig';
import type { Lane } from '../../domain/interfaces/types';
import { COLORS } from '../../config/Constants';
import type { IRenderer } from './IRenderer';
import type { EffectRenderer } from './EffectRenderer';

type StateMachineConfig = NonNullable<ReturnType<typeof getEnemyRenderConfig>['stateMachine']>;

/**
 * Pure function — picks the target animation key from state.
 * Extracted for unit testing (no Phaser dependency).
 */
export function pickAnimKey(
  state: ReturnType<EnemyModel['getAnimState']>,
  sm: StateMachineConfig,
): string {
  switch (state) {
    case 'walking':   return sm.walkKey;
    case 'attacking': return sm.attackKey;
    case 'attacked':  return sm.attackedKey;
    default:          return sm.deathKey; // 'dying'
  }
}

export class EnemyRenderer implements IRenderer {
  private scene!: Phaser.Scene;
  private gc!: GameController;
  private effectRenderer: EffectRenderer;

  private enemySprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private enemyHealthBars: Map<string, Phaser.GameObjects.Graphics> = new Map();

  constructor(effectRenderer: EffectRenderer) {
    this.effectRenderer = effectRenderer;
  }

  init(scene: Phaser.Scene, gc: GameController): void {
    this.scene = scene;
    this.gc = gc;
  }

  handleEvent(event: GameEvent): void {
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
      case 'berserk':
        this.onBerserk(event.enemyId);
        break;
      case 'clone_spawned':
        this.onCloneSpawned(event.cloneId);
        break;
      case 'reflect_start':
        this.onReflectStart(event.enemyId);
        break;
      case 'reflect_end':
        this.onReflectEnd(event.enemyId);
        break;
      case 'portal_created':
        this.effectRenderer.showPortal(event.position);
        break;
      case 'enemy_split':
        // child sprites appear via enemy_spawned events
        break;
      case 'lane_shift':
        // visual position handled by syncPerTick
        break;
    }
  }

  syncPerTick(gc: GameController, elapsedMs: number): void {
    const enemies = gc.getEnemies();
    const enemyMap = new Map(enemies.map(e => [e.id, e]));

    for (const [id, sprite] of this.enemySprites) {
      const enemy = enemyMap.get(id);
      const config = enemy ? getEnemyRenderConfig(enemy.type) : null;

      if (!enemy) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      if (!config?.stateMachine && !enemy.isAlive()) {
        sprite.destroy();
        this.enemySprites.delete(id);
        const hb = this.enemyHealthBars.get(id);
        if (hb) { hb.destroy(); this.enemyHealthBars.delete(id); }
        continue;
      }

      const pos = enemy.getPosition();
      sprite.x = pos.x;
      sprite.y = pos.y;

      if (config?.stateMachine) {
        this.syncStateMachineAnim(sprite, enemy, config.stateMachine, elapsedMs);
      }

      if (enemy.isFrozen()) {
        sprite.setTint(0x00ffff);
      } else if (enemy.isSlowed()) {
        sprite.setTint(0x888888);
      } else if (enemy.hasBurn()) {
        sprite.setTint(0xff6600);
      }

      if (enemy.isAlive()) {
        this.updateEnemyHealthBar(id, enemy.getHp(), enemy.getMaxHp(), pos.x, pos.y, enemy.isElite);
      }
    }

    // Late-join: enemy exists in domain but we have no sprite yet
    for (const enemy of enemies) {
      if (!this.enemySprites.has(enemy.id) && enemy.isAlive()) {
        const pos = enemy.getPosition();
        this.onEnemySpawned({
          enemyId: enemy.id,
          enemyType: enemy.type,
          isElite: enemy.isElite,
          x: pos.x,
          y: pos.y,
          lane: enemy.getLane(),
        });
      }
    }
  }

  destroy(): void {
    this.enemySprites.forEach(s => s.destroy());
    this.enemySprites.clear();
    this.enemyHealthBars.forEach(h => h.destroy());
    this.enemyHealthBars.clear();
  }

  // ── Sprite accessors (used by ProjectileRenderer / HeroRenderer) ────────────

  getEnemySprite(enemyId: string): Phaser.GameObjects.Sprite | undefined {
    return this.enemySprites.get(enemyId);
  }

  // ── Private helpers ──────────────────────────────────────────────────────────

  private onEnemySpawned(event: { enemyId: string; enemyType: string; isElite: boolean; x: number; y: number; lane?: Lane }): void {
    const enemyConfig = getEnemyRenderConfig(event.enemyType);
    const runKey = enemyConfig.runTexture;
    const fallbackKey = `enemy_${event.enemyType}`;
    const textureKey = this.scene.textures.exists(runKey) ? runKey
      : (this.scene.textures.exists(fallbackKey) ? fallbackKey : 'enemy_basic_run');

    const sprite = this.scene.add.sprite(event.x, event.y, textureKey);
    sprite.setDepth(5);
    sprite.setFlipX(true);
    sprite.setOrigin(0.5, enemyConfig.feetOriginY ?? 1.0);

    const useAnimated = this.scene.textures.exists(runKey);
    const baseScale = useAnimated ? enemyConfig.scale : 4.5;

    if (event.isElite) {
      sprite.setTint(COLORS.ELITE_TINT);
      sprite.setScale(baseScale * 1.5);
    } else {
      sprite.setScale(baseScale);
    }

    const initialAnim = enemyConfig.stateMachine ? enemyConfig.stateMachine.walkKey : runKey;
    if (this.scene.anims.exists(initialAnim)) {
      sprite.play(initialAnim);
    }

    this.enemySprites.set(event.enemyId, sprite);

    const healthBar = this.scene.add.graphics();
    healthBar.setDepth(15);
    this.enemyHealthBars.set(event.enemyId, healthBar);
  }

  private onEnemyDamaged(event: { enemyId: string; damage: number; isCrit: boolean }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite) return;

    this.effectRenderer.showDamageNumber(sprite.x, sprite.y - 30, event.damage, event.isCrit);
    sprite.setTint(0xffffff);

    const enemy = this.gc.getEnemies().find(e => e.id === event.enemyId);
    const config = enemy ? getEnemyRenderConfig(enemy.type) : null;

    if (!config?.stateMachine) {
      const knockbackDist = event.isCrit ? 25 : 12;
      this.scene.tweens.add({
        targets: sprite,
        x: sprite.x + knockbackDist,
        duration: 80,
        ease: 'Power2',
        yoyo: true,
        onComplete: () => {
          if (sprite.active) this.restoreEnemyTint(event.enemyId);
        },
      });
      if (event.isCrit) {
        this.scene.tweens.add({
          targets: sprite,
          y: sprite.y - 5,
          duration: 50,
          yoyo: true,
          repeat: 2,
        });
      }
    } else {
      this.scene.time.delayedCall(80, () => {
        if (sprite.active) this.restoreEnemyTint(event.enemyId);
      });
    }
  }

  private onEnemyKilled(event: { enemyId: string }): void {
    const sprite = this.enemySprites.get(event.enemyId);
    if (!sprite || !sprite.active) return;

    const enemy = this.gc.getEnemies().find(e => e.id === event.enemyId);
    const config = enemy ? getEnemyRenderConfig(enemy.type) : null;

    if (!config?.stateMachine) {
      this.effectRenderer.showImpact(sprite.x, sprite.y, { scale: 1.0 });
    }

    if (config?.stateMachine) {
      const hb = this.enemyHealthBars.get(event.enemyId);
      if (hb) {
        hb.destroy();
        this.enemyHealthBars.delete(event.enemyId);
      }
      return;
    }

    this.enemySprites.delete(event.enemyId);
    sprite.setTint(0xff0000);
    this.scene.tweens.add({
      targets: sprite,
      alpha: 0,
      scaleX: sprite.scaleX * 0.3,
      scaleY: sprite.scaleY * 0.3,
      y: sprite.y + 10,
      duration: 300,
      ease: 'Power2',
      onComplete: () => sprite.destroy(),
    });

    const healthBar = this.enemyHealthBars.get(event.enemyId);
    if (healthBar) {
      healthBar.destroy();
      this.enemyHealthBars.delete(event.enemyId);
    }
  }

  private onBerserk(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (!sprite) return;
    sprite.setTint(0xff0000);
    this.scene.tweens.add({
      targets: sprite,
      scaleX: sprite.scaleX * 1.2,
      scaleY: sprite.scaleY * 1.2,
      duration: 200,
      yoyo: true,
      repeat: 2,
    });
  }

  private onCloneSpawned(cloneId: string): void {
    this.scene.time.delayedCall(50, () => {
      const sprite = this.enemySprites.get(cloneId);
      if (sprite) sprite.setAlpha(0.5);
    });
  }

  private onReflectStart(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) sprite.setTint(0xc0c0c0);
  }

  private onReflectEnd(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (sprite) this.restoreEnemyTint(enemyId);
  }

  private restoreEnemyTint(enemyId: string): void {
    const sprite = this.enemySprites.get(enemyId);
    if (!sprite) return;
    const enemies = this.gc.getEnemies();
    const enemy = enemies.find(e => e.id === enemyId);
    if (!enemy) { sprite.clearTint(); return; }
    if (enemy.isFrozen())       sprite.setTint(0x00ffff);
    else if (enemy.isSlowed())  sprite.setTint(0x888888);
    else if (enemy.hasBurn())   sprite.setTint(0xff6600);
    else if (enemy.isElite)     sprite.setTint(COLORS.ELITE_TINT);
    else                        sprite.clearTint();
  }

  private syncStateMachineAnim(
    sprite: Phaser.GameObjects.Sprite,
    enemy: EnemyModel,
    sm: StateMachineConfig,
    nowMs: number,
  ): void {
    const state = enemy.getAnimState();
    const targetKey = pickAnimKey(state, sm);
    const currentKey = sprite.anims.currentAnim?.key;
    if (currentKey !== targetKey && this.scene.anims.exists(targetKey)) {
      sprite.play(targetKey, true);
    }

    if (state === 'dying') {
      const elapsedInState = enemy.getStateElapsedMs(nowMs);
      if (elapsedInState >= 1000) {
        const on = Math.floor(elapsedInState / 62.5) % 2 === 0;
        sprite.setAlpha(on ? 1 : 0.3);
      } else {
        sprite.setAlpha(1);
      }
    } else if (sprite.alpha !== 1) {
      sprite.setAlpha(1);
    }
  }

  private updateEnemyHealthBar(id: string, hp: number, maxHp: number, x: number, _y: number, isElite: boolean): void {
    const bar = this.enemyHealthBars.get(id);
    if (!bar) return;
    bar.clear();

    const barWidth = 40;
    const barHeight = 5;
    const bx = x - barWidth / 2;
    const sprite = this.enemySprites.get(id);
    const topY = sprite
      ? sprite.y - sprite.displayHeight * sprite.originY
      : _y - 26;
    const by = topY - barHeight - 5;

    bar.fillStyle(0x333333, 0.8);
    bar.fillRect(bx, by, barWidth, barHeight);

    const ratio = Math.max(0, hp / maxHp);
    bar.fillStyle(isElite ? COLORS.ELITE_TINT : 0x00ff00, 1);
    bar.fillRect(bx, by, barWidth * ratio, barHeight);
  }
}
