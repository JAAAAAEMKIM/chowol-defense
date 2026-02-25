// GraphicService - 그래픽 렌더링 서비스
// Scene 직접 참조 금지 - 필요한 인터페이스만 주입받음

import { Effect } from '../objects/Effect';
import type {
  ITimer,
  ITween,
  IGameObjectFactory,
  ICamera,
  ITextures,
  IAnims,
  IGraphicService,
} from './interfaces';

/**
 * GraphicService 생성에 필요한 의존성
 */
export interface GraphicServiceDeps {
  timer: ITimer;
  tween: ITween;
  factory: IGameObjectFactory;
  camera: ICamera;
  textures: ITextures;
  anims: IAnims;
}

/**
 * GraphicService - 시각 효과 렌더링 담당
 * Effect 객체를 받아 렌더링
 */
export class GraphicService implements IGraphicService {
  private timer: ITimer;
  private tween: ITween;
  private factory: IGameObjectFactory;
  private camera: ICamera;
  private textures: ITextures;
  private anims: IAnims;

  constructor(deps: GraphicServiceDeps) {
    this.timer = deps.timer;
    this.tween = deps.tween;
    this.factory = deps.factory;
    this.camera = deps.camera;
    this.textures = deps.textures;
    this.anims = deps.anims;
  }

  /**
   * Effect 객체 렌더링
   */
  render(effect: Effect): void {
    switch (effect.type) {
      case 'impact':
        this.renderImpact(effect);
        break;
      case 'explosion':
        this.renderExplosion(effect);
        break;
      case 'slash':
        this.renderSlash(effect);
        break;
      case 'lightning':
        this.renderLightning(effect);
        break;
      case 'spark':
        this.renderSpark(effect);
        break;
      case 'shockwave':
        this.renderShockwave(effect);
        break;
      case 'fire':
        this.renderFire(effect);
        break;
      case 'ice':
        this.renderIce(effect);
        break;
      case 'beam':
        this.renderBeam(effect);
        break;
      case 'aura':
        this.renderAura(effect);
        break;
    }
  }

  /**
   * 데미지 숫자 표시
   */
  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    const color = isCrit ? '#ffff00' : '#ffffff';
    const size = isCrit ? '24px' : '18px';

    const text = this.factory.text(x, y, Math.floor(damage).toString(), {
      font: `bold ${size} Arial`,
      color,
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(100);

    this.tween.add({
      targets: text,
      y: y - 40,
      alpha: 0,
      duration: 800,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  /**
   * 화면 흔들림
   */
  shakeCamera(duration: number, intensity: number): void {
    this.camera.shake(duration, intensity);
  }

  /**
   * 화면 플래시
   */
  flashScreen(color: number, alpha: number, duration: number): void {
    const flash = this.factory.graphics();
    flash.setDepth(1000);
    flash.fillStyle(color, alpha);
    flash.fillRect(0, 0, this.camera.width, this.camera.height);

    this.tween.add({
      targets: flash,
      alpha: 0,
      duration,
      onComplete: () => flash.destroy(),
    });
  }

  /**
   * 배경 어둡게
   */
  darkenBackground(duration: number): void {
    const overlay = this.factory.graphics();
    overlay.setDepth(150);
    overlay.fillStyle(0x000000, 0.5);
    overlay.fillRect(0, 0, this.camera.width, this.camera.height);

    this.tween.add({
      targets: overlay,
      alpha: 0,
      duration: 500,
      delay: duration,
      ease: 'Power2',
      onComplete: () => overlay.destroy(),
    });
  }

  // === Private Render Methods ===

  private renderImpact(effect: Effect): void {
    const { x, y, scale, tint, depth } = effect;
    const actualScale = scale * 2.0;

    if (this.textures.exists('impact_large_0')) {
      const impact = this.factory.sprite(x, y, 'impact_large_0');
      impact.setDepth(depth);
      impact.setScale(actualScale);
      if (tint) impact.setTint(tint);

      if (this.anims.exists('impact_large_anim')) {
        impact.play('impact_large_anim');
        impact.once('animationcomplete', () => impact.destroy());
      } else {
        this.animateFrames(impact, 'impact_large', 7);
      }
    } else {
      this.renderSparkleRing(x, y, actualScale, tint || 0xffff00);
    }

    this.renderSparks(x, y, 5, actualScale * 0.3, tint || 0xffff00);
  }

  private renderExplosion(effect: Effect): void {
    const { x, y, scale, tint, depth } = effect;
    const actualScale = scale * 2.0;

    if (this.textures.exists('epic_explosion_0')) {
      const explosion = this.factory.sprite(x, y, 'epic_explosion_0');
      explosion.setDepth(depth);
      explosion.setScale(actualScale);
      if (tint) explosion.setTint(tint);

      if (this.anims.exists('epic_explosion_anim')) {
        explosion.play('epic_explosion_anim');
        explosion.once('animationcomplete', () => explosion.destroy());
      } else {
        this.animateFrames(explosion, 'epic_explosion', 13);
      }
    }

    this.shakeCamera(100, 0.01 * actualScale);
  }

  private renderSlash(effect: Effect): void {
    const { x, y, scale, rotation, tint, depth } = effect;

    if (this.textures.exists('directional_impact_white_0')) {
      const slash = this.factory.sprite(x, y, 'directional_impact_white_0');
      slash.setDepth(depth);
      slash.setScale(scale);
      slash.setRotation(rotation);
      if (tint) slash.setTint(tint);

      if (this.anims.exists('directional_impact_white_anim')) {
        slash.play('directional_impact_white_anim');
        slash.once('animationcomplete', () => slash.destroy());
      } else {
        this.animateFrames(slash, 'directional_impact_white', 7);
      }
    }
  }

  private renderLightning(effect: Effect): void {
    const { x, y, scale, depth } = effect;
    const actualScale = scale * 2.5;

    if (this.textures.exists('lightning_burst_large_0')) {
      const lightning = this.factory.sprite(x, y, 'lightning_burst_large_0');
      lightning.setDepth(depth);
      lightning.setScale(actualScale);

      if (this.anims.exists('lightning_burst_large_anim')) {
        lightning.play('lightning_burst_large_anim');
        lightning.once('animationcomplete', () => lightning.destroy());
      } else {
        this.animateFrames(lightning, 'lightning_burst_large', 10);
      }
    }

    this.renderSparks(x, y, 6, actualScale * 0.4, 0x88ffff);
  }

  private renderSpark(effect: Effect): void {
    const { x, y, scale, tint } = effect;
    this.renderSparks(x, y, 1, scale, tint || 0xffff00);
  }

  private renderShockwave(effect: Effect): void {
    const { x, y, scale, tint, duration } = effect;
    const color = tint || 0xffffff;

    const ring = this.factory.graphics();
    ring.setDepth(25);

    let radius = 10;
    const maxRadius = 60 * scale;
    const startTime = this.timer.now;

    const updateEvent = this.timer.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        const progress = (this.timer.now - startTime) / duration;
        if (progress >= 1) {
          ring.destroy();
          updateEvent.destroy();
          return;
        }

        radius = 10 + (maxRadius - 10) * progress;
        const alpha = 0.6 * (1 - progress);
        const thickness = 4 * (1 - progress) + 1;

        ring.clear();
        ring.lineStyle(thickness, color, alpha);
        ring.strokeCircle(x, y, radius);
      },
    });
  }

  private renderFire(effect: Effect): void {
    const { x, y, scale } = effect;
    const actualScale = scale * 1.5;
    const fireKey = `fire_0${Math.floor(Math.random() * 3) + 1}`;

    if (this.textures.exists(fireKey)) {
      const fire = this.factory.sprite(x, y, fireKey);
      fire.setDepth(99);
      fire.setScale(actualScale);

      this.tween.add({
        targets: fire,
        y: y - 40,
        alpha: 0,
        scaleX: actualScale * 0.3,
        scaleY: actualScale * 0.3,
        duration: 500,
        ease: 'Power2',
        onComplete: () => fire.destroy(),
      });
    }
  }

  private renderIce(effect: Effect): void {
    const { x, y, scale, depth } = effect;
    const actualScale = scale * 2.0;

    if (this.textures.exists('ice_0')) {
      const ice = this.factory.sprite(x, y, 'ice_0');
      ice.setDepth(depth);
      ice.setScale(actualScale);
      ice.setTint(0x88ffff);

      if (this.anims.exists('ice_anim')) {
        ice.play('ice_anim');
        ice.once('animationcomplete', () => ice.destroy());
      } else {
        this.animateFrames(ice, 'ice', 18);
      }
    }

    this.renderSparks(x, y, 6, actualScale * 0.4, 0x88ffff);
  }

  private renderBeam(effect: Effect): void {
    const { x, y, scale, tint, duration } = effect;
    const width = this.camera.width;
    const height = 80 * scale;

    const beam = this.factory.graphics();
    beam.setDepth(100);
    beam.fillStyle(tint || 0x00ffff, 0.6);
    beam.fillRect(x, y - height / 2, width - x, height);

    this.tween.add({
      targets: beam,
      alpha: 0,
      duration: duration,
      ease: 'Power2',
      onComplete: () => beam.destroy(),
    });
  }

  private renderAura(effect: Effect): void {
    const { x, y, scale, tint, duration } = effect;
    const color = tint || 0xff0000;
    const radius = 50 * scale;

    const aura = this.factory.graphics();
    aura.setDepth(14);
    aura.lineStyle(4, color, 0.8);
    aura.strokeCircle(x, y, radius);

    this.tween.add({
      targets: aura,
      scaleX: 1.5,
      scaleY: 1.5,
      alpha: 0,
      duration: duration,
      ease: 'Power2',
      onComplete: () => aura.destroy(),
    });
  }

  // === Helper Methods ===

  private renderSparks(x: number, y: number, count: number, scale: number, tint: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 20 + Math.random() * 30;

      let spark: ReturnType<IGameObjectFactory['sprite']> | null = null;
      if (this.textures.exists('spark_0')) {
        spark = this.factory.sprite(x, y, 'spark_0');
      } else if (this.textures.exists('sparkle_0')) {
        spark = this.factory.sprite(x, y, 'sparkle_0');
      }

      if (spark) {
        spark.setDepth(22);
        spark.setScale(scale);
        spark.setTint(tint);

        this.tween.add({
          targets: spark,
          x: x + Math.cos(angle) * dist,
          y: y + Math.sin(angle) * dist,
          alpha: 0,
          scaleX: scale * 0.3,
          scaleY: scale * 0.3,
          duration: 300 + Math.random() * 200,
          ease: 'Power2',
          onComplete: () => spark?.destroy(),
        });
      }
    }
  }

  private renderSparkleRing(x: number, y: number, scale: number, tint: number): void {
    const sparkleKey = this.textures.exists('sparkle_0') ? 'sparkle_0' : 'spark_0';

    if (this.textures.exists(sparkleKey)) {
      const ring = this.factory.sprite(x, y, sparkleKey);
      ring.setDepth(21);
      ring.setScale(scale * 0.5);
      ring.setTint(tint);

      this.tween.add({
        targets: ring,
        scaleX: scale * 1.5,
        scaleY: scale * 1.5,
        alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => ring.destroy(),
      });
    }
  }

  private animateFrames(sprite: ReturnType<IGameObjectFactory['sprite']>, key: string, frameCount: number): void {
    let frame = 0;
    const timer = this.timer.addEvent({
      delay: 50,
      callback: () => {
        frame++;
        if (frame < frameCount && this.textures.exists(`${key}_${frame}`)) {
          sprite.setTexture(`${key}_${frame}`);
        } else {
          timer.destroy();
          sprite.destroy();
        }
      },
      repeat: frameCount - 1,
    });
  }
}

export default GraphicService;
