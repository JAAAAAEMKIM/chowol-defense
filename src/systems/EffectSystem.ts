// EffectSystem - 모든 시각 이펙트를 관리하는 시스템
// GameScene과 PracticeScene에서 공통으로 사용

import Phaser from 'phaser';

export interface EffectConfig {
  scale?: number;
  tint?: number;
  depth?: number;
  duration?: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * EffectSystem - 게임의 모든 시각 효과를 처리
 * Scene에 주입되어 사용됨
 */
export class EffectSystem {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Scene 교체 (씬 전환 시 사용)
   */
  setScene(scene: Phaser.Scene): void {
    this.scene = scene;
  }

  // ==========================================
  // 피격 이펙트
  // ==========================================

  /**
   * 기본 피격 이펙트 (일반 공격)
   */
  showImpact(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0; // 기본 2배
    const depth = config.depth || 21;

    // 주 이펙트: impact_large 또는 impact
    if (this.scene.textures.exists('impact_large_0')) {
      const impact = this.scene.add.sprite(x, y, 'impact_large_0');
      impact.setDepth(depth);
      impact.setScale(scale);
      if (config.tint) impact.setTint(config.tint);

      if (this.scene.anims.exists('impact_large_anim')) {
        impact.play('impact_large_anim');
        impact.once('animationcomplete', () => impact.destroy());
      } else {
        this.animateFrames(impact, 'impact_large', 7);
      }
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
    } else {
      // Fallback: sparkle ring
      this.showSparkleRing(x, y, scale, config.tint || 0xffff00);
    }

    // 스파크 파티클
    this.showSparks(x, y, 5, { scale: scale * 0.3, tint: config.tint || 0xffff00 });
  }

  /**
   * 관통 피격 이펙트 (시안색 방향성 이펙트)
   */
  showPierceImpact(x: number, y: number): void {
    // 메인 임팩트 (시안 틴트)
    this.showImpact(x, y, { scale: 1.0, tint: 0x00ffff });

    // 방향성 임팩트 추가
    if (this.scene.textures.exists('directional_impact_0')) {
      const dirImpact = this.scene.add.sprite(x, y, 'directional_impact_0');
      dirImpact.setDepth(22);
      dirImpact.setScale(2.5);
      dirImpact.setTint(0x00ffff);

      if (this.scene.anims.exists('directional_impact_anim')) {
        dirImpact.play('directional_impact_anim');
        dirImpact.once('animationcomplete', () => dirImpact.destroy());
      } else {
        this.animateFrames(dirImpact, 'directional_impact', 7);
      }
    }

    // 시안색 스파크 버스트
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      this.scene.time.delayedCall(i * 15, () => {
        this.showSparks(
          x + Math.cos(angle) * 12,
          y + Math.sin(angle) * 12,
          2,
          { scale: 0.8, tint: 0x88ffff }
        );
      });
    }
  }

  // ==========================================
  // 폭발 이펙트
  // ==========================================

  /**
   * 폭발 이펙트 (폭발 화살, 유성 등)
   */
  showExplosion(x: number, y: number, radius: number = 80, config: EffectConfig = {}): void {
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
    } else if (this.scene.textures.exists('explosion_0')) {
      const explosion = this.scene.add.sprite(x, y, 'explosion_0');
      explosion.setDepth(depth);
      explosion.setScale(scale);

      if (this.scene.anims.exists('explosion_anim')) {
        explosion.play('explosion_anim');
        explosion.once('animationcomplete', () => explosion.destroy());
      } else {
        this.animateFrames(explosion, 'explosion', 9);
      }
    }

    // 화염 파티클 추가
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const dist = radius * 0.5;
      this.scene.time.delayedCall(i * 30, () => {
        this.showFireParticle(
          x + Math.cos(angle) * dist,
          y + Math.sin(angle) * dist,
          { scale: scale * 0.5 }
        );
      });
    }

    // 카메라 쉐이크
    this.scene.cameras.main.shake(100, 0.01 * scale);
  }

  /**
   * 유성 폭발 이펙트
   */
  showMeteorExplosion(x: number, y: number, radius: number = 80): void {
    this.showExplosion(x, y, radius, { scale: 1.5, tint: 0xff6600 });

    // 추가 화염
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const dist = radius * 0.6;
      this.scene.time.delayedCall(i * 50, () => {
        this.showFireParticle(
          x + Math.cos(angle) * dist,
          y + Math.sin(angle) * dist,
          { scale: 1.5 }
        );
      });
    }

    // 먼지/연기
    if (this.scene.textures.exists('smoke_0')) {
      const smoke = this.scene.add.sprite(x, y + 20, 'smoke_0');
      smoke.setDepth(20);
      smoke.setScale(2.0);

      if (this.scene.anims.exists('smoke_anim')) {
        smoke.play('smoke_anim');
        smoke.once('animationcomplete', () => smoke.destroy());
      } else {
        this.scene.tweens.add({
          targets: smoke,
          scaleX: 4.0,
          scaleY: 4.0,
          alpha: 0,
          duration: 600,
          onComplete: () => smoke.destroy(),
        });
      }
    }

    // 강한 카메라 쉐이크
    this.scene.cameras.main.shake(150, 0.015);
  }

  // ==========================================
  // 번개 이펙트
  // ==========================================

  /**
   * 번개 폭발 이펙트 (연쇄 번개, 뇌신)
   */
  showLightning(x: number, y: number, config: EffectConfig = {}): void {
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
        this.animateFrames(lightning, 'lightning_burst_large', 10);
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

    // 스파크
    this.showSparks(x, y, 6, { scale: scale * 0.4, tint: 0x88ffff });
  }

  /**
   * 체인 라이트닝 아크 (두 점 사이)
   */
  showLightningArc(from: Point, to: Point, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 1.5;
    const segments = 6;
    const particles: Phaser.GameObjects.Sprite[] = [];

    // 중간 지점들에 번개 스파크
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = from.x + (to.x - from.x) * t;
      const py = from.y + (to.y - from.y) * t;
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

    // 양 끝점에 번개 이펙트
    this.showLightning(from.x, from.y, { scale: 0.5 });
    this.showLightning(to.x, to.y, { scale: 0.7 });

    // 페이드 아웃
    this.scene.time.delayedCall(200, () => {
      particles.forEach(p => p.destroy());
    });
  }

  // ==========================================
  // 화염/화상 이펙트
  // ==========================================

  /**
   * 화상 이펙트 (적에게 화상 적용 시)
   */
  showBurn(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0;

    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 100, () => {
        this.showFireParticle(
          x + (Math.random() - 0.5) * 20,
          y,
          { scale }
        );
      });
    }
  }

  /**
   * 화염 파티클 (단일)
   */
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
  // 얼음 이펙트
  // ==========================================

  /**
   * 얼음/동결 이펙트
   */
  showIce(x: number, y: number, config: EffectConfig = {}): void {
    const scale = (config.scale || 1.0) * 2.0;

    if (this.scene.textures.exists('ice_0')) {
      const ice = this.scene.add.sprite(x, y, 'ice_0');
      ice.setDepth(101);
      ice.setScale(scale);
      ice.setTint(0x88ffff);

      if (this.scene.anims.exists('ice_anim')) {
        ice.play('ice_anim');
        ice.once('animationcomplete', () => ice.destroy());
      } else {
        this.animateFrames(ice, 'ice', 18);
      }
    }

    // 얼음 파티클
    this.showSparks(x, y, 6, { scale: scale * 0.4, tint: 0x88ffff });
  }

  // ==========================================
  // 스파크/파티클 이펙트
  // ==========================================

  /**
   * 스파크 파티클 방출
   */
  showSparks(x: number, y: number, count: number, config: EffectConfig = {}): void {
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

  /**
   * 스파클 링 이펙트
   */
  showSparkleRing(x: number, y: number, scale: number = 1.0, tint: number = 0xffff00): void {
    const sparkleKey = this.scene.textures.exists('sparkle_0') ? 'sparkle_0' : 'spark_0';

    if (this.scene.textures.exists(sparkleKey)) {
      const ring = this.scene.add.sprite(x, y, sparkleKey);
      ring.setDepth(21);
      ring.setScale(scale * 0.5);
      ring.setTint(tint);

      this.scene.tweens.add({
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

  // ==========================================
  // 분열 이펙트
  // ==========================================

  /**
   * 분열 이펙트 (분열탄 적중 시)
   */
  showSplit(x: number, y: number, directions: number = 4): void {
    // 분열 지점 이펙트
    if (this.scene.textures.exists('magic_burst_red_0')) {
      const split = this.scene.add.sprite(x, y, 'magic_burst_red_0');
      split.setDepth(21);
      split.setScale(2.0);

      if (this.scene.anims.exists('magic_burst_red_anim')) {
        split.play('magic_burst_red_anim');
        split.once('animationcomplete', () => split.destroy());
      } else {
        this.animateFrames(split, 'magic_burst_red', 17);
      }
    } else {
      // Fallback: sparkle burst
      this.showSparks(x, y, 8, { scale: 1.0, tint: 0xff88ff });
    }

    // 방향별 스파크
    for (let i = 0; i < directions; i++) {
      const angle = (i / directions) * Math.PI * 2;
      this.scene.time.delayedCall(50, () => {
        this.showSparks(
          x + Math.cos(angle) * 20,
          y + Math.sin(angle) * 20,
          3,
          { scale: 0.5, tint: 0xcc66ff }
        );
      });
    }
  }

  // ==========================================
  // 데미지 숫자
  // ==========================================

  /**
   * 데미지 숫자 표시
   */
  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void {
    const color = isCrit ? '#ffff00' : '#ffffff';
    const size = isCrit ? '24px' : '18px';

    const text = this.scene.add.text(x, y, Math.floor(damage).toString(), {
      font: `bold ${size} Arial`,
      color,
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(100);

    this.scene.tweens.add({
      targets: text,
      y: y - 40,
      alpha: 0,
      duration: 800,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  // ==========================================
  // 슬래시/근접 공격 이펙트
  // ==========================================

  /**
   * 근접 슬래시 이펙트 (Knight 전용 - 크고 시각적으로 강조)
   */
  showSlash(from: Point, to: Point): void {
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const distance = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);

    // 방향성 임팩트 사용 (크기 2배 증가)
    if (this.scene.textures.exists('directional_impact_white_0')) {
      const slash = this.scene.add.sprite(midX, midY, 'directional_impact_white_0');
      slash.setDepth(15);
      slash.setScale(Math.max(3.0, distance / 25)); // 기존 distance/50 → distance/25, 최소 3.0
      slash.setRotation(angle);
      slash.setTint(0xffaa00); // 주황색 틴트로 시각적 강조

      if (this.scene.anims.exists('directional_impact_white_anim')) {
        slash.play('directional_impact_white_anim');
        slash.once('animationcomplete', () => slash.destroy());
      } else {
        this.animateFrames(slash, 'directional_impact_white', 7);
      }
    }

    // 스파크 트레일 (더 많고 크게)
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const px = from.x + (to.x - from.x) * t;
      const py = from.y + (to.y - from.y) * t;
      this.showSparks(px, py, 3, { scale: 0.8, tint: 0xff8800 });
    }

    // 타격점 이펙트 (더 크게)
    this.showImpact(to.x, to.y, { scale: 1.5, tint: 0xff8800 });
  }

  // ==========================================
  // 스킬 이펙트
  // ==========================================

  /**
   * 스킬 1 이펙트 (단일 대상)
   */
  showSkill1Effect(x: number, y: number): void {
    // 대형 폭발
    if (this.scene.anims.exists('explosion_anim') || this.scene.textures.exists('explosion_0')) {
      const explosion = this.scene.add.sprite(x, y, 'explosion_0');
      explosion.setDepth(100);
      explosion.setScale(3.0);

      if (this.scene.anims.exists('explosion_anim')) {
        explosion.play('explosion_anim');
        explosion.once('animationcomplete', () => explosion.destroy());
      } else {
        this.animateFrames(explosion, 'explosion', 9);
      }
    }

    // 카메라 쉐이크
    this.scene.cameras.main.shake(100, 0.01);
  }

  /**
   * 스킬 2 이펙트 (게이트 영역)
   */
  showSkill2Effect(gateX: number, range: number): void {
    // 수직 빔 이펙트
    const beam = this.scene.add.graphics();
    beam.setDepth(100);
    beam.fillStyle(0x00ffff, 0.6);
    beam.fillRect(gateX, 0, range, this.scene.cameras.main.height);

    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 500,
      ease: 'Power2',
      onComplete: () => beam.destroy(),
    });

    // 얼음 파티클
    for (let i = 0; i < 10; i++) {
      const px = gateX + Math.random() * range;
      const py = 200 + Math.random() * 400;
      this.scene.time.delayedCall(i * 50, () => {
        this.showIce(px, py, { scale: 0.5 });
      });
    }
  }

  /**
   * 스킬 3 이펙트 (레인 전체)
   */
  showSkill3Effect(laneY: number): void {
    // 레인 전체 빔
    const beam = this.scene.add.graphics();
    beam.setDepth(100);
    beam.fillStyle(0xff6600, 0.6);
    beam.fillRect(0, laneY - 50, this.scene.cameras.main.width, 100);

    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 400,
      ease: 'Power2',
      onComplete: () => beam.destroy(),
    });

    // 화염 파티클
    for (let i = 0; i < 15; i++) {
      const px = Math.random() * this.scene.cameras.main.width;
      this.scene.time.delayedCall(i * 30, () => {
        this.showFireParticle(px, laneY, { scale: 1.5 });
      });
    }

    // 카메라 쉐이크
    this.scene.cameras.main.shake(150, 0.012);
  }

  // ==========================================
  // 헬퍼 메서드
  // ==========================================

  /**
   * 프레임 기반 애니메이션 (애니메이션 키가 없을 때)
   */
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
