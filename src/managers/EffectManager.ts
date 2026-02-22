// Effect Manager - Shared effect utilities for GameScene and PracticeScene

export interface EffectConfig {
  scale?: number;
  tint?: number;
  depth?: number;
  duration?: number;
}

/**
 * EffectManager - 모든 시각 효과를 관리하는 싱글톤 클래스
 * GameScene과 PracticeScene에서 동일한 이펙트를 사용하도록 함
 */
export class EffectManager {
  private scene: Phaser.Scene;
  private static instance: EffectManager | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  static init(scene: Phaser.Scene): EffectManager {
    EffectManager.instance = new EffectManager(scene);
    return EffectManager.instance;
  }

  static getInstance(): EffectManager | null {
    return EffectManager.instance;
  }

  setScene(scene: Phaser.Scene): void {
    this.scene = scene;
  }

  // ==========================================
  // 기본 피격 이펙트 (일반 공격)
  // ==========================================
  showImpactEffect(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0; // 기본 2배
    const depth = config.depth || 21;

    // 주 이펙트: symmetrical_impact_001 (large)
    if (this.scene.anims.exists('impact_large_anim')) {
      const impact = this.scene.add.sprite(x, y, 'impact_large_0');
      impact.setDepth(depth);
      impact.setScale(scale);
      if (config.tint) impact.setTint(config.tint);
      impact.play('impact_large_anim');
      impact.once('animationcomplete', () => impact.destroy());
    } else if (this.scene.textures.exists('impact_0')) {
      const impact = this.scene.add.sprite(x, y, 'impact_0');
      impact.setDepth(depth);
      impact.setScale(scale * 1.6);
      if (config.tint) impact.setTint(config.tint);
      if (this.scene.anims.exists('impact_anim')) {
        impact.play('impact_anim');
        impact.once('animationcomplete', () => impact.destroy());
      } else {
        this.animateFrames(impact, 'impact', 7);
      }
    }

    // 추가 스파크 파티클
    this.showSparkParticles(x, y, 5, { scale: scale * 0.3, tint: config.tint || 0xffff00 });
  }

  // ==========================================
  // 관통 피격 이펙트 (더 강조됨)
  // ==========================================
  showPierceImpactEffect(x: number, y: number): void {
    // 메인 임팩트
    this.showImpactEffect(x, y, { scale: 1.5, tint: 0x00ffff });

    // 추가 방향성 임팩트
    if (this.scene.textures.exists('directional_impact_0')) {
      const dirImpact = this.scene.add.sprite(x, y, 'directional_impact_0');
      dirImpact.setDepth(22);
      dirImpact.setScale(2.5);
      dirImpact.setTint(0x00ffff);
      if (this.scene.anims.exists('directional_impact_anim')) {
        dirImpact.play('directional_impact_anim');
        dirImpact.once('animationcomplete', () => dirImpact.destroy());
      } else {
        this.animateFrames(dirImpact, 'directional_impact', 8);
      }
    }

    // 관통 파티클 트레일
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      this.scene.time.delayedCall(i * 20, () => {
        this.showSparkParticles(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15, 2, {
          scale: 0.6,
          tint: 0x88ffff,
        });
      });
    }
  }

  // ==========================================
  // 폭발 이펙트 (폭발 화살, 유성)
  // ==========================================
  showExplosionEffect(x: number, y: number, radius: number = 80, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0 * (radius / 80);
    const depth = config.depth || 25;

    // Epic Explosion 사용 (대형)
    if (this.scene.textures.exists('epic_explosion_0')) {
      const explosion = this.scene.add.sprite(x, y, 'epic_explosion_0');
      explosion.setDepth(depth);
      explosion.setScale(scale);
      if (config.tint) explosion.setTint(config.tint);
      if (this.scene.anims.exists('epic_explosion_anim')) {
        explosion.play('epic_explosion_anim');
        explosion.once('animationcomplete', () => explosion.destroy());
      } else {
        this.animateFrames(explosion, 'epic_explosion', 13);
      }
    } else if (this.scene.textures.exists('explosion_ts_01')) {
      // Tiny Swords 폭발 fallback
      const explosion = this.scene.add.sprite(x, y, 'explosion_ts_01');
      explosion.setDepth(depth);
      explosion.setScale(scale * 2);
      this.scene.tweens.add({
        targets: explosion,
        scaleX: scale * 3,
        scaleY: scale * 3,
        alpha: 0,
        duration: 400,
        ease: 'Power2',
        onComplete: () => explosion.destroy(),
      });
    }

    // 화염 파티클 추가
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const dist = radius * 0.5;
      this.scene.time.delayedCall(i * 30, () => {
        this.showFireParticle(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, {
          scale: scale * 0.5,
        });
      });
    }

    // 카메라 쉐이크
    this.scene.cameras.main.shake(100, 0.01 * scale);
  }

  // ==========================================
  // 번개 이펙트 (연쇄 번개, 뇌신)
  // ==========================================
  showLightningEffect(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.5;
    const depth = config.depth || 100;

    // Lightning burst (대형)
    if (this.scene.textures.exists('lightning_burst_large_0')) {
      const lightning = this.scene.add.sprite(x, y, 'lightning_burst_large_0');
      lightning.setDepth(depth);
      lightning.setScale(scale);
      if (this.scene.anims.exists('lightning_burst_large_anim')) {
        lightning.play('lightning_burst_large_anim');
        lightning.once('animationcomplete', () => lightning.destroy());
      } else {
        this.animateFrames(lightning, 'lightning_burst_large', 8);
      }
    } else if (this.scene.textures.exists('lightning_burst_0')) {
      const lightning = this.scene.add.sprite(x, y, 'lightning_burst_0');
      lightning.setDepth(depth);
      lightning.setScale(scale * 1.5);
      if (this.scene.anims.exists('lightning_burst_anim')) {
        lightning.play('lightning_burst_anim');
        lightning.once('animationcomplete', () => lightning.destroy());
      } else {
        this.animateFrames(lightning, 'lightning_burst', 8);
      }
    }

    // 추가 스파크
    this.showSparkParticles(x, y, 6, { scale: scale * 0.4, tint: 0x88ffff });
  }

  // ==========================================
  // 체인 라이트닝 라인 이펙트
  // ==========================================
  showChainLightningArc(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    config: EffectConfig = {}
  ): void {
    const scale = (config.scale || 1.0) * 1.5;
    const segments = 6;
    const particles: Phaser.GameObjects.Sprite[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = fromX + (toX - fromX) * t;
      const py = fromY + (toY - fromY) * t;
      const offsetX = i > 0 && i < segments ? (Math.random() - 0.5) * 30 : 0;
      const offsetY = i > 0 && i < segments ? (Math.random() - 0.5) * 30 : 0;

      if (this.scene.textures.exists('lightning_burst_0')) {
        const spark = this.scene.add.sprite(px + offsetX, py + offsetY, 'lightning_burst_0');
        spark.setDepth(100);
        spark.setScale(scale * 0.4);
        spark.setTint(0x00ffff);
        particles.push(spark);
      }
    }

    // 양 끝점에 큰 번개
    this.showLightningEffect(fromX, fromY, { scale: 0.5 });
    this.showLightningEffect(toX, toY, { scale: 0.7 });

    // 페이드 아웃
    this.scene.time.delayedCall(200, () => {
      particles.forEach((p) => p.destroy());
    });
  }

  // ==========================================
  // 화상 이펙트 (화염 타격, 지옥불)
  // ==========================================
  showBurnEffect(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0;

    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 100, () => {
        this.showFireParticle(x + (Math.random() - 0.5) * 20, y, { scale });
      });
    }
  }

  // ==========================================
  // 화염 파티클
  // ==========================================
  showFireParticle(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 1.5;
    const fireKey = `fire_0${Math.floor(Math.random() * 3) + 1}`;

    if (this.scene.textures.exists(fireKey)) {
      const fire = this.scene.add.sprite(x, y, fireKey);
      fire.setDepth(99);
      fire.setScale(scale);

      this.scene.tweens.add({
        targets: fire,
        y: y - 40,
        alpha: 0,
        scaleX: scale * 0.3,
        scaleY: scale * 0.3,
        duration: 500,
        ease: 'Power2',
        onComplete: () => fire.destroy(),
      });
    }
  }

  // ==========================================
  // 얼음 이펙트 (서리 오라, 절대 영도)
  // ==========================================
  showIceEffect(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0;

    if (this.scene.textures.exists('ice_0')) {
      const ice = this.scene.add.sprite(x, y, 'ice_0');
      ice.setDepth(101);
      ice.setScale(scale);
      ice.setTint(0x88ffff);

      if (this.scene.anims.exists('ice')) {
        ice.play('ice');
        ice.once('animationcomplete', () => ice.destroy());
      } else {
        this.animateFrames(ice, 'ice', 18);
      }
    }

    // 얼음 파티클
    this.showSparkParticles(x, y, 6, { scale: scale * 0.4, tint: 0x88ffff });
  }

  // ==========================================
  // 스파크 파티클
  // ==========================================
  showSparkParticles(x: number, y: number, count: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 0.5) * 1.5;
    const tint = config.tint || 0xffff00;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 20 + Math.random() * 30;

      let spark: Phaser.GameObjects.Sprite;
      if (this.scene.textures.exists('spark_0')) {
        spark = this.scene.add.sprite(x, y, 'spark_0');
      } else if (this.scene.textures.exists('sparkle_0')) {
        spark = this.scene.add.sprite(x, y, 'sparkle_0');
      } else {
        continue;
      }

      spark.setDepth(22);
      spark.setScale(scale);
      spark.setTint(tint);

      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scaleX: scale * 0.3,
        scaleY: scale * 0.3,
        duration: 300 + Math.random() * 200,
        ease: 'Power2',
        onComplete: () => spark.destroy(),
      });
    }
  }

  // ==========================================
  // 분열 이펙트 (분열탄)
  // ==========================================
  showSplitEffect(x: number, y: number, directions: number = 4): void {
    // 분열 지점 이펙트
    if (this.scene.textures.exists('stylized_explosion_violet_0')) {
      const split = this.scene.add.sprite(x, y, 'stylized_explosion_violet_0');
      split.setDepth(21);
      split.setScale(2.0);
      if (this.scene.anims.exists('stylized_explosion_violet_anim')) {
        split.play('stylized_explosion_violet_anim');
        split.once('animationcomplete', () => split.destroy());
      } else {
        this.animateFrames(split, 'stylized_explosion_violet', 10);
      }
    } else {
      // Fallback: sparkle burst
      this.showSparkParticles(x, y, 8, { scale: 1.0, tint: 0xff88ff });
    }

    // 방향별 스파크
    for (let i = 0; i < directions; i++) {
      const angle = (i / directions) * Math.PI * 2;
      this.scene.time.delayedCall(50, () => {
        this.showSparkParticles(x + Math.cos(angle) * 20, y + Math.sin(angle) * 20, 3, {
          scale: 0.5,
          tint: 0xcc66ff,
        });
      });
    }
  }

  // ==========================================
  // 유성 이펙트
  // ==========================================
  showMeteorEffect(x: number, y: number, radius: number = 80): void {
    // 대형 폭발
    this.showExplosionEffect(x, y, radius, { scale: 1.5, tint: 0xff6600 });

    // 추가 화염
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const dist = radius * 0.6;
      this.scene.time.delayedCall(i * 50, () => {
        this.showFireParticle(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, {
          scale: 1.5,
        });
      });
    }

    // 먼지/충격파
    if (this.scene.textures.exists('dust_01')) {
      const dust = this.scene.add.sprite(x, y + 20, 'dust_01');
      dust.setDepth(20);
      dust.setScale(2.0);
      this.scene.tweens.add({
        targets: dust,
        scaleX: 4.0,
        scaleY: 4.0,
        alpha: 0,
        duration: 600,
        onComplete: () => dust.destroy(),
      });
    }
  }

  // ==========================================
  // 워프/분신 이펙트
  // ==========================================
  showWarpEffect(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0;

    if (this.scene.textures.exists('scifi_warp_0')) {
      const warp = this.scene.add.sprite(x, y, 'scifi_warp_0');
      warp.setDepth(100);
      warp.setScale(scale);
      warp.setTint(config.tint || 0x8888ff);
      if (this.scene.anims.exists('scifi_warp_anim')) {
        warp.play('scifi_warp_anim');
        warp.once('animationcomplete', () => warp.destroy());
      } else {
        this.animateFrames(warp, 'scifi_warp', 10);
      }
    }
  }

  // ==========================================
  // 근접 공격 슬래시 이펙트
  // ==========================================
  showSlashEffect(fromX: number, fromY: number, toX: number, toY: number): void {
    const midX = (fromX + toX) / 2;
    const midY = (fromY + toY) / 2;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const distance = Phaser.Math.Distance.Between(fromX, fromY, toX, toY);

    // 방향성 임팩트 사용
    if (this.scene.textures.exists('directional_impact_yellow_0')) {
      const slash = this.scene.add.sprite(midX, midY, 'directional_impact_yellow_0');
      slash.setDepth(15);
      slash.setScale(distance / 50);
      slash.setRotation(angle);
      if (this.scene.anims.exists('directional_impact_yellow_anim')) {
        slash.play('directional_impact_yellow_anim');
        slash.once('animationcomplete', () => slash.destroy());
      } else {
        this.animateFrames(slash, 'directional_impact_yellow', 8);
      }
    }

    // 스파크 트레일
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const px = fromX + (toX - fromX) * t;
      const py = fromY + (toY - fromY) * t;
      this.showSparkParticles(px, py, 2, { scale: 0.4, tint: 0xff8800 });
    }

    // 타격점 이펙트
    this.showImpactEffect(toX, toY, { scale: 0.8, tint: 0xff8800 });
  }

  // ==========================================
  // 프레임 애니메이션 헬퍼
  // ==========================================
  private animateFrames(sprite: Phaser.GameObjects.Sprite, key: string, frameCount: number): void {
    let frame = 0;
    const timer = this.scene.time.addEvent({
      delay: 50,
      callback: () => {
        frame++;
        if (frame < frameCount && this.scene.textures.exists(`${key}_${frame}`)) {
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

export const effectManager = {
  instance: null as EffectManager | null,
  init(scene: Phaser.Scene): EffectManager {
    this.instance = EffectManager.init(scene);
    return this.instance;
  },
  get(): EffectManager | null {
    return this.instance;
  },
};
