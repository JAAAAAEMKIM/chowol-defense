import Phaser from 'phaser';
import type { GameController } from '../../domain/services/GameController';
import type { GameEvent } from '../../domain/services/GameController';
import { getHeroRenderConfig } from '../../domain/constants/HeroRenderConfig';
import { LANES } from '../../config/Constants';
import { LAYOUT as DOMAIN_LAYOUT } from '../../domain/constants/BalanceConstants';
import type { SkillKey } from '../../domain/data/SkillData';
import type { IRenderer } from './IRenderer';
import type { EffectRenderer } from './EffectRenderer';

export class HeroRenderer implements IRenderer {
  private scene!: Phaser.Scene;
  private gc!: GameController;
  private effectRenderer: EffectRenderer;

  heroSprite!: Phaser.GameObjects.Sprite;
  isMovingLane: boolean = false;
  buffAura: Phaser.GameObjects.Graphics | null = null;

  constructor(effectRenderer: EffectRenderer) {
    this.effectRenderer = effectRenderer;
  }

  init(scene: Phaser.Scene, gc: GameController): void {
    this.scene = scene;
    this.gc = gc;
    // Hero sprite is created via createHeroSprite() called from BaseGameWorld.createHero()
    // (or its override in PracticeWorld.createHero()) — not here.
  }

  handleEvent(event: GameEvent): void {
    if (event.type === 'hero_attack_windup') {
      this.playHeroAttack(event.targetId, event.windupMs);
    }
  }

  syncPerTick(gc: GameController, _elapsedMs: number): void {
    if (!this.heroSprite || !this.heroSprite.active) return;
    const lane = gc.getHeroLane();
    const targetY = gc.getLaneManager().laneY(lane);
    if (!this.isMovingLane && Math.abs(this.heroSprite.y - targetY) > 1) {
      this.heroSprite.y = targetY;
    }
  }

  destroy(): void {
    if (this.buffAura) { this.buffAura.destroy(); this.buffAura = null; }
    if (this.heroSprite) this.heroSprite.destroy();
  }

  // ── Public API used by BaseGameWorld / subclasses ────────────────────────────

  animateHeroMove(): void {
    const lane = this.gc.getHeroLane();
    const targetY = this.gc.getLaneManager().laneY(lane);
    this.isMovingLane = true;
    this.scene.tweens.add({
      targets: this.heroSprite,
      y: targetY,
      duration: 150,
      ease: 'Power2',
      onComplete: () => { this.isMovingLane = false; },
    });
  }

  showBuffAura(): void {
    if (this.buffAura) this.buffAura.destroy();
    this.buffAura = this.scene.add.graphics();
    this.buffAura.setDepth(9);
    this.buffAura.fillStyle(0xffd700, 0.15);
    this.buffAura.fillCircle(0, 0, 60);
    this.buffAura.fillStyle(0xffd700, 0.25);
    this.buffAura.fillCircle(0, 0, 40);
    this.buffAura.fillStyle(0xffff00, 0.4);
    this.buffAura.fillCircle(0, 0, 20);
    this.buffAura.setPosition(this.heroSprite.x, this.heroSprite.y);

    this.scene.tweens.add({
      targets: this.buffAura,
      alpha: { from: 1.0, to: 0.4 },
      scale: { from: 1.0, to: 1.5 },
      duration: 400,
      yoyo: true,
      repeat: 7,
      onUpdate: () => {
        if (this.buffAura) this.buffAura.setPosition(this.heroSprite.x, this.heroSprite.y);
      },
      onComplete: () => {
        if (this.buffAura) { this.buffAura.destroy(); this.buffAura = null; }
      },
    });

    this.heroSprite.setTint(0xffd700);
    this.scene.time.delayedCall(3000, () => { this.heroSprite.clearTint(); });
  }

  showSkillEffect(key: SkillKey): void {
    const heroType = this.gc.getHeroType();
    const heroX = this.heroSprite.x;
    const heroY = this.heroSprite.y;
    const lane = this.gc.getHeroLane();
    const effectKey = `${heroType}_${key.toLowerCase()}`;
    const es = this.effectRenderer.effectSystem;

    const effectMap: Record<string, () => void> = {
      'knight_q': () => es.showKnightQEffect(heroX, heroY, lane),
      'knight_w': () => { es.showKnightWEffect(heroX, heroY); this.showBuffAura(); },
      'knight_e': () => es.showKnightEEffect(heroY),
      'knight_r': () => es.showKnightREffect(),
      'archer_q': () => es.showArcherQEffect(heroX, heroY),
      'archer_w': () => es.showArcherWEffect(heroX, heroY),
      'archer_e': () => es.showArcherEEffect(),
      'archer_r': () => es.showArcherREffect(),
    };

    const fn = effectMap[effectKey];
    if (fn) fn();
  }

  // ── Public: called from BaseGameWorld.createHero() / PracticeWorld.createHero() ──

  createHeroSprite(heroX?: number): void {
    if (this.heroSprite) { this.heroSprite.destroy(); }
    const heroType = this.gc.getHeroType();
    const renderConfig = getHeroRenderConfig(heroType);
    const x = heroX !== undefined ? heroX : (DOMAIN_LAYOUT.wallX + DOMAIN_LAYOUT.heroXOffset);

    this.heroSprite = this.scene.add.sprite(x, LANES.mid.y, renderConfig.idleTexture);
    this.heroSprite.setDepth(10);
    this.heroSprite.setScale(renderConfig.scale);
    this.heroSprite.setOrigin(0.5, renderConfig.feetOriginY ?? 0.75);

    if (this.scene.anims.exists(renderConfig.idleTexture)) {
      this.heroSprite.play(renderConfig.idleTexture);
    }
  }

  private playHeroAttack(targetId: string, windupMs?: number): void {
    const renderConfig = getHeroRenderConfig(this.gc.getHeroType());

    if (this.scene.anims.exists(renderConfig.attackTexture)) {
      const anim = this.scene.anims.get(renderConfig.attackTexture);
      const frameRate = windupMs && anim && anim.frames.length > 0
        ? (anim.frames.length * 1000) / windupMs
        : 12;
      this.heroSprite.play({ key: renderConfig.attackTexture, frameRate });
      this.heroSprite.once('animationcomplete', () => {
        if (this.scene.anims.exists(renderConfig.idleTexture)) {
          this.heroSprite.play(renderConfig.idleTexture);
        }
      });
    }

    if (!renderConfig.isRanged) {
      // Melee slash: find the enemy sprite via the EnemyRenderer accessor — but
      // HeroRenderer doesn't hold a direct reference to avoid circular deps.
      // We emit the slash at a fixed forward offset instead.
      // If callers need the enemy sprite, they should call showSlash directly.
      // The onEnemySprite callback pattern is passed at construction time via BaseGameWorld.
      if (this.enemySpriteGetter) {
        const targetSprite = this.enemySpriteGetter(targetId);
        if (targetSprite) {
          this.effectRenderer.showSlash(
            { x: this.heroSprite.x, y: this.heroSprite.y },
            { x: targetSprite.x, y: targetSprite.y },
          );
        }
      }
    }
  }

  // Injected by BaseGameWorld after EnemyRenderer is created
  enemySpriteGetter: ((id: string) => Phaser.GameObjects.Sprite | undefined) | null = null;
}
