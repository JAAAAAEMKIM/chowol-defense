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

    // 1. 메인 슬래시 (방향성 임팩트)
    if (this.scene.textures.exists('directional_impact_white_0')) {
      const slash = this.scene.add.sprite(midX, midY, 'directional_impact_white_0');
      slash.setDepth(15);
      slash.setScale(Math.max(3.0, distance / 25));
      slash.setRotation(angle);
      slash.setTint(0xffaa00);

      if (this.scene.anims.exists('directional_impact_white_anim')) {
        slash.play('directional_impact_white_anim');
        slash.once('animationcomplete', () => slash.destroy());
      } else {
        this.animateFrames(slash, 'directional_impact_white', 7);
      }
    }

    // 2. 다중 잔상 효과 (3-4개의 페이딩 트레일)
    const afterimageCount = 4;
    for (let i = 0; i < afterimageCount; i++) {
      const delay = i * 30; // 30ms 간격
      const alpha = 1.0 - (i / afterimageCount) * 0.7; // 점점 투명해짐
      const scale = Math.max(3.0, distance / 25) * (1.0 - i * 0.1);

      this.scene.time.delayedCall(delay, () => {
        if (this.scene.textures.exists('directional_impact_white_0')) {
          const afterimage = this.scene.add.sprite(midX, midY, 'directional_impact_white_0');
          afterimage.setDepth(14);
          afterimage.setScale(scale);
          afterimage.setRotation(angle);
          afterimage.setTint(0xffaa00);
          afterimage.setAlpha(alpha);

          this.scene.tweens.add({
            targets: afterimage,
            alpha: 0,
            duration: 200,
            ease: 'Power2',
            onComplete: () => afterimage.destroy(),
          });
        }
      });
    }

    // 3. 충격파 링 (슬래시 끝점에서 확산)
    const shockwaveCount = 2;
    for (let i = 0; i < shockwaveCount; i++) {
      this.scene.time.delayedCall(i * 50, () => {
        const ring = this.scene.add.graphics();
        ring.setDepth(14);
        ring.lineStyle(3, 0xffaa00, 1.0);
        ring.strokeCircle(to.x, to.y, 10);

        this.scene.tweens.add({
          targets: ring,
          alpha: 0,
          duration: 400,
          ease: 'Power2',
          onUpdate: () => {
            ring.clear();
            const radius = 10 + (1 - ring.alpha) * 60;
            const width = 3 * ring.alpha;
            ring.lineStyle(width, 0xffaa00, ring.alpha);
            ring.strokeCircle(to.x, to.y, radius);
          },
          onComplete: () => ring.destroy(),
        });
      });
    }

    // 4. 스파크 폭발 (타격점에서 8-12개)
    const sparkCount = 10 + Math.floor(Math.random() * 3); // 10-12개
    const sparkColors = [0xff8800, 0xffaa00, 0xffcc00, 0xffffff]; // 주황, 노랑, 흰색

    for (let i = 0; i < sparkCount; i++) {
      const sparkAngle = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.3;
      const sparkDist = 30 + Math.random() * 40;
      const sparkColor = sparkColors[Math.floor(Math.random() * sparkColors.length)];

      let spark: Phaser.GameObjects.Sprite | null = null;
      if (this.scene.textures.exists('spark_0')) {
        spark = this.scene.add.sprite(to.x, to.y, 'spark_0');
      } else if (this.scene.textures.exists('sparkle_0')) {
        spark = this.scene.add.sprite(to.x, to.y, 'sparkle_0');
      }

      if (spark) {
        spark.setDepth(22);
        spark.setScale(0.6 + Math.random() * 0.4);
        spark.setTint(sparkColor);

        this.scene.tweens.add({
          targets: spark,
          x: to.x + Math.cos(sparkAngle) * sparkDist,
          y: to.y + Math.sin(sparkAngle) * sparkDist,
          alpha: 0,
          scaleX: 0.2,
          scaleY: 0.2,
          duration: 250 + Math.random() * 200,
          ease: 'Power2',
          onComplete: () => spark?.destroy(),
        });
      }
    }

    // 5. "휙" 느낌의 아크 라인 (슬래시 시작점)
    const arcGraphics = this.scene.add.graphics();
    arcGraphics.setDepth(16);
    arcGraphics.lineStyle(4, 0xffffff, 1.0);

    // 슬래시 방향의 역방향으로 호 그리기
    const arcStartAngle = angle - Math.PI / 6;
    const arcEndAngle = angle + Math.PI / 6;
    const arcRadius = distance * 0.3;

    arcGraphics.beginPath();
    arcGraphics.arc(from.x, from.y, arcRadius, arcStartAngle, arcEndAngle, false);
    arcGraphics.strokePath();

    this.scene.tweens.add({
      targets: arcGraphics,
      alpha: 0,
      duration: 150,
      ease: 'Power3',
      onComplete: () => arcGraphics.destroy(),
    });

    // 6. 스파크 트레일 (경로를 따라)
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const px = from.x + (to.x - from.x) * t;
      const py = from.y + (to.y - from.y) * t;
      this.showSparks(px, py, 3, { scale: 0.8, tint: 0xff8800 });
    }

    // 7. 타격점 이펙트
    this.showImpact(to.x, to.y, { scale: 1.5, tint: 0xff8800 });

    // 8. 화면 흔들림 (작은 강도)
    this.scene.cameras.main.shake(80, 0.005);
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
  // 궁극기 배경 이펙트
  // ==========================================

  /**
   * 궁극기용 배경 어둡게 효과
   */
  showUltimateBackground(): void {
    const overlay = this.scene.add.graphics();
    overlay.setDepth(150);
    overlay.fillStyle(0x000000, 0.5);
    overlay.fillRect(0, 0, this.scene.cameras.main.width, this.scene.cameras.main.height);

    // 1-2초 후 페이드 아웃
    this.scene.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 1500,
      delay: 1000,
      ease: 'Power2',
      onComplete: () => overlay.destroy(),
    });
  }

  /**
   * 배경 어둡게 효과 (지속 시간 지정)
   */
  darkenBackground(duration: number): void {
    const overlay = this.scene.add.graphics();
    overlay.setDepth(150);
    overlay.fillStyle(0x000000, 0.5);
    overlay.fillRect(0, 0, this.scene.cameras.main.width, this.scene.cameras.main.height);

    // 지정된 지속 시간 후 페이드 아웃
    this.scene.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: 500,
      delay: duration,
      ease: 'Power2',
      onComplete: () => overlay.destroy(),
    });
  }

  // ==========================================
  // Knight 스킬 이펙트
  // ==========================================

  /**
   * Knight Q - 대지 가르기 (3레인 동시 슬래시)
   */
  showKnightQEffect(x: number, _y: number, _targetLane: string): void {
    // Convert lane to Y coordinates for all 3 lanes
    const LANES = { top: { y: 200 }, middle: { y: 400 }, bottom: { y: 600 } };
    const laneYs = [LANES.top.y, LANES.middle.y, LANES.bottom.y];
    // 3레인 동시 슬래시
    laneYs.forEach((laneY, index) => {
      this.scene.time.delayedCall(index * 50, () => {
        // 레인 가로지르는 슬래시
        const beam = this.scene.add.graphics();
        beam.setDepth(100);
        beam.fillStyle(0xff8800, 0.7);
        beam.fillRect(0, laneY - 30, this.scene.cameras.main.width, 60);

        this.scene.tweens.add({
          targets: beam,
          alpha: 0,
          duration: 300,
          ease: 'Power2',
          onComplete: () => beam.destroy(),
        });

        // 방향성 슬래시 이펙트
        if (this.scene.textures.exists('directional_impact_white_0')) {
          const slash = this.scene.add.sprite(x, laneY, 'directional_impact_white_0');
          slash.setDepth(101);
          slash.setScale(4.0);
          slash.setRotation(0);
          slash.setTint(0xffaa00);

          if (this.scene.anims.exists('directional_impact_white_anim')) {
            slash.play('directional_impact_white_anim');
            slash.once('animationcomplete', () => slash.destroy());
          } else {
            this.animateFrames(slash, 'directional_impact_white', 7);
          }
        }

        // 땅에서 솟아오르는 충격파 (스파크로 표현)
        for (let i = 0; i < 10; i++) {
          const px = x + i * 80;
          if (px < this.scene.cameras.main.width) {
            this.scene.time.delayedCall(i * 30, () => {
              this.showSparks(px, laneY, 5, { scale: 1.2, tint: 0xff8800 });
              // 충격파 폭발
              if (this.scene.textures.exists('impact_large_0')) {
                const impact = this.scene.add.sprite(px, laneY, 'impact_large_0');
                impact.setDepth(99);
                impact.setScale(2.0);
                impact.setTint(0xffaa00);
                if (this.scene.anims.exists('impact_large_anim')) {
                  impact.play('impact_large_anim');
                  impact.once('animationcomplete', () => impact.destroy());
                } else {
                  this.animateFrames(impact, 'impact_large', 7);
                }
              }
            });
          }
        }
      });
    });

    // 강한 화면 흔들림
    this.scene.cameras.main.shake(200, 0.02);
  }

  /**
   * Knight W - 폭주 버프 (영웅 주변 빨간 오라)
   */
  showKnightWEffect(x: number, y: number): void {
    // 빨간 오라 링
    const aura = this.scene.add.graphics();
    aura.setDepth(14);
    aura.lineStyle(4, 0xff0000, 0.8);
    aura.strokeCircle(x, y, 50);

    // 펄스 애니메이션
    this.scene.tweens.add({
      targets: aura,
      scaleX: 1.5,
      scaleY: 1.5,
      alpha: 0,
      duration: 500,
      ease: 'Power2',
      onComplete: () => aura.destroy(),
    });

    // 추가 오라 웨이브
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 150, () => {
        const wave = this.scene.add.graphics();
        wave.setDepth(14);
        wave.lineStyle(3, 0xff0000, 0.6);
        wave.strokeCircle(x, y, 40);

        this.scene.tweens.add({
          targets: wave,
          scaleX: 2.0,
          scaleY: 2.0,
          alpha: 0,
          duration: 600,
          ease: 'Power2',
          onComplete: () => wave.destroy(),
        });
      });
    }

    // 스피드 라인 효과
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const line = this.scene.add.graphics();
      line.setDepth(13);
      line.lineStyle(2, 0xff4444, 0.7);
      const startX = x + Math.cos(angle) * 60;
      const startY = y + Math.sin(angle) * 60;
      const endX = x + Math.cos(angle) * 100;
      const endY = y + Math.sin(angle) * 100;
      line.lineBetween(startX, startY, endX, endY);

      this.scene.tweens.add({
        targets: line,
        alpha: 0,
        duration: 400,
        ease: 'Power2',
        onComplete: () => line.destroy(),
      });
    }

    // 화염 파티클
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      this.showFireParticle(
        x + Math.cos(angle) * 40,
        y + Math.sin(angle) * 40,
        { scale: 1.0 }
      );
    }
  }

  /**
   * Knight E - 검기 (레인 전체 가로지르는 검기 빔)
   */
  showKnightEEffect(laneY: number): void {
    const x = 0; // Start from left edge
    const y = laneY;
    // 메인 검기 빔
    const beam = this.scene.add.graphics();
    beam.setDepth(100);
    beam.fillStyle(0xffff00, 0.8);
    beam.fillRect(x, y - 40, this.scene.cameras.main.width - x, 80);

    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 400,
      ease: 'Power2',
      onComplete: () => beam.destroy(),
    });

    // 검기 코어 (더 밝은 중앙선)
    const core = this.scene.add.graphics();
    core.setDepth(101);
    core.fillStyle(0xffffff, 0.9);
    core.fillRect(x, y - 15, this.scene.cameras.main.width - x, 30);

    this.scene.tweens.add({
      targets: core,
      alpha: 0,
      duration: 300,
      ease: 'Power2',
      onComplete: () => core.destroy(),
    });

    // 방향성 슬래시 잔상
    if (this.scene.textures.exists('directional_impact_white_0')) {
      for (let i = 0; i < 5; i++) {
        const offsetX = x + i * 150;
        this.scene.time.delayedCall(i * 30, () => {
          const slash = this.scene.add.sprite(offsetX, y, 'directional_impact_white_0');
          slash.setDepth(102);
          slash.setScale(3.5);
          slash.setRotation(0);
          slash.setTint(0xffff00);

          if (this.scene.anims.exists('directional_impact_white_anim')) {
            slash.play('directional_impact_white_anim');
            slash.once('animationcomplete', () => slash.destroy());
          } else {
            this.animateFrames(slash, 'directional_impact_white', 7);
          }
        });
      }
    }

    // 스파크 트레일
    for (let i = 0; i < 15; i++) {
      const px = x + i * 60;
      if (px < this.scene.cameras.main.width) {
        this.scene.time.delayedCall(i * 20, () => {
          this.showSparks(px, y, 4, { scale: 1.0, tint: 0xffff00 });
        });
      }
    }

    // 화면 흔들림
    this.scene.cameras.main.shake(120, 0.01);
  }

  /**
   * Knight R - 초월의 분노 (궁극기)
   */
  showKnightREffect(): void {
    const x = this.scene.cameras.main.width / 2;
    const y = this.scene.cameras.main.height / 2;
    // 배경 어둡게
    this.showUltimateBackground();

    // 필드 전체 화염 파티클 (격자 패턴)
    for (let i = 0; i < 30; i++) {
      const px = Math.random() * this.scene.cameras.main.width;
      const py = Math.random() * this.scene.cameras.main.height;
      this.scene.time.delayedCall(i * 50, () => {
        this.showFireParticle(px, py, { scale: 2.0 });
      });
    }

    // 중앙 폭발 (Epic Explosion)
    if (this.scene.textures.exists('epic_explosion_0')) {
      const explosion = this.scene.add.sprite(x, y, 'epic_explosion_0');
      explosion.setDepth(151);
      explosion.setScale(5.0);

      if (this.scene.anims.exists('epic_explosion_anim')) {
        explosion.play('epic_explosion_anim');
        explosion.once('animationcomplete', () => explosion.destroy());
      } else {
        this.animateFrames(explosion, 'epic_explosion', 13);
      }
    }

    // 화염 링 확장
    for (let i = 0; i < 5; i++) {
      this.scene.time.delayedCall(i * 100, () => {
        const ring = this.scene.add.graphics();
        ring.setDepth(152);
        ring.lineStyle(6, 0xff4400, 0.8);
        ring.strokeCircle(x, y, 100 + i * 50);

        this.scene.tweens.add({
          targets: ring,
          scaleX: 3.0,
          scaleY: 3.0,
          alpha: 0,
          duration: 800,
          ease: 'Power2',
          onComplete: () => ring.destroy(),
        });
      });
    }

    // 매우 강한 화면 흔들림
    this.scene.cameras.main.shake(400, 0.025);
  }

  // ==========================================
  // Archer 스킬 이펙트 (화려한 파티클 버전)
  // ==========================================

  // 파티클 색상 팔레트
  private readonly ARCHER_COLORS = [
    0xff6600, 0xffaa00, 0xffff00, 0xff3300, 0xffcc00, // 오렌지/노랑 계열
    0x00ffff, 0x00aaff, 0x66ffff, 0x00ff99, 0x33ccff, // 시안/청록 계열
  ];

  // 도트 파티클 그리기 헬퍼
  private drawDotParticle(g: Phaser.GameObjects.Graphics, shape: 'dot' | 'cross' | 'star' | 'diamond', size: number, color: number): void {
    g.fillStyle(color, 1);
    g.lineStyle(1, color, 1);

    switch (shape) {
      case 'dot':
        g.fillCircle(0, 0, size);
        break;
      case 'cross':
        g.fillRect(-size, -1, size * 2, 2);
        g.fillRect(-1, -size, 2, size * 2);
        break;
      case 'star':
        // 4각 별
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2;
          g.fillTriangle(
            0, 0,
            Math.cos(angle - 0.3) * size * 0.5, Math.sin(angle - 0.3) * size * 0.5,
            Math.cos(angle) * size, Math.sin(angle) * size
          );
          g.fillTriangle(
            0, 0,
            Math.cos(angle + 0.3) * size * 0.5, Math.sin(angle + 0.3) * size * 0.5,
            Math.cos(angle) * size, Math.sin(angle) * size
          );
        }
        break;
      case 'diamond':
        g.fillTriangle(0, -size, size * 0.6, 0, 0, size);
        g.fillTriangle(0, -size, -size * 0.6, 0, 0, size);
        break;
    }
  }

  // 미니 폭발 이펙트
  private showMicroExplosion(x: number, y: number, baseColor: number): void {
    const shapes: ('dot' | 'cross' | 'star')[] = ['dot', 'cross', 'star'];
    const count = 6 + Math.floor(Math.random() * 4);

    for (let i = 0; i < count; i++) {
      const color = Math.random() > 0.5 ? baseColor : this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = 1.5 + Math.random() * 3;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 10 + Math.random() * 25;

      const particle = this.scene.add.graphics();
      particle.setDepth(103);
      this.drawDotParticle(particle, shape, size, color);
      particle.setPosition(x, y);

      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.3,
        duration: 200 + Math.random() * 150,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  // 주변부 폭발 이펙트
  private showPeripheralExplosions(centerX: number, centerY: number, radius: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const dist = radius * (0.6 + Math.random() * 0.4);
      const px = centerX + Math.cos(angle) * dist;
      const py = centerY + Math.sin(angle) * dist;

      this.scene.time.delayedCall(i * 30 + Math.random() * 50, () => {
        const color = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
        this.showMicroExplosion(px, py, color);

        // 추가 링 이펙트
        const ring = this.scene.add.graphics();
        ring.setDepth(101);
        ring.lineStyle(2, color, 0.7);
        ring.strokeCircle(px, py, 5);

        this.scene.tweens.add({
          targets: ring,
          scaleX: 3,
          scaleY: 3,
          alpha: 0,
          duration: 250,
          ease: 'Power2',
          onComplete: () => ring.destroy(),
        });
      });
    }
  }

  // 미사일 커브 경로 타입
  private readonly CURVE_TYPES = ['S', 'J', 'zigzag', 'arc', 'wave', 'spiral'] as const;

  // 커브 미사일 발사 (S자, J자, 지그재그 등)
  private fireCurvedMissile(
    startX: number, startY: number,
    targetX: number, targetY: number,
    curveType: typeof this.CURVE_TYPES[number],
    color: number,
    delay: number = 0
  ): void {
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];
    const missileSize = 4 + Math.random() * 3;
    const trailHistory: { x: number; y: number }[] = [];
    const maxTrailLength = 15;

    this.scene.time.delayedCall(delay, () => {
      // 미사일 헤드
      const missile = this.scene.add.graphics();
      missile.setDepth(105);
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      this.drawDotParticle(missile, shape, missileSize, color);
      missile.setPosition(startX, startY);

      // 트레일 그래픽
      const trail = this.scene.add.graphics();
      trail.setDepth(104);

      let progress = 0;
      const duration = 250 + Math.random() * 100;
      const startTime = Date.now();

      const timer = this.scene.time.addEvent({
        delay: 10,
        callback: () => {
          progress = (Date.now() - startTime) / duration;
          if (progress >= 1) {
            timer.destroy();
            // 도착 폭발
            this.showMissileImpact(targetX, targetY, color);
            missile.destroy();
            trail.destroy();
            return;
          }

          // 커브 경로 계산
          const { x: curveX, y: curveY } = this.calculateCurvePath(
            startX, startY, targetX, targetY, progress, curveType
          );

          // 트레일 기록
          trailHistory.push({ x: curveX, y: curveY });
          if (trailHistory.length > maxTrailLength) {
            trailHistory.shift();
          }

          // 트레일 그리기 (그라데이션)
          trail.clear();
          for (let i = 1; i < trailHistory.length; i++) {
            const alpha = (i / trailHistory.length) * 0.8;
            const thickness = (i / trailHistory.length) * 3;
            trail.lineStyle(thickness, color, alpha);
            trail.lineBetween(
              trailHistory[i - 1].x, trailHistory[i - 1].y,
              trailHistory[i].x, trailHistory[i].y
            );
          }

          // 경로에 작은 파티클 남기기
          if (Math.random() > 0.6) {
            const sparkColor = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
            const spark = this.scene.add.graphics();
            spark.setDepth(103);
            this.drawDotParticle(spark, 'dot', 2, sparkColor);
            spark.setPosition(curveX, curveY);
            this.scene.tweens.add({
              targets: spark,
              alpha: 0,
              scale: 0.5,
              duration: 150,
              onComplete: () => spark.destroy(),
            });
          }

          missile.setPosition(curveX, curveY);
          missile.setScale(1 + Math.sin(progress * Math.PI * 4) * 0.2);
        },
        loop: true,
      });
    });
  }

  // 커브 경로 계산
  private calculateCurvePath(
    startX: number, startY: number,
    endX: number, endY: number,
    t: number,
    curveType: typeof this.CURVE_TYPES[number]
  ): { x: number; y: number } {
    const dx = endX - startX;
    const dy = endY - startY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const perpX = -dy / distance;
    const perpY = dx / distance;

    let offset = 0;
    const amplitude = distance * 0.3;

    switch (curveType) {
      case 'S':
        // S자 커브: 두 번 휘어짐
        offset = Math.sin(t * Math.PI * 2) * amplitude * (1 - t);
        break;
      case 'J':
        // J자 커브: 처음에 크게 휘었다가 직진
        offset = Math.sin(t * Math.PI * 0.8) * amplitude * (1 - t * t);
        break;
      case 'zigzag':
        // 지그재그: 빠른 좌우 흔들림
        offset = Math.sin(t * Math.PI * 6) * amplitude * 0.3 * (1 - t);
        break;
      case 'arc':
        // 아크: 한 방향으로 크게 휘어짐
        offset = Math.sin(t * Math.PI) * amplitude * 0.8;
        break;
      case 'wave':
        // 웨이브: 파동 형태
        offset = Math.sin(t * Math.PI * 3) * amplitude * 0.4 * Math.sin(t * Math.PI);
        break;
      case 'spiral':
        // 나선: 점점 작아지는 회전
        offset = Math.sin(t * Math.PI * 4) * amplitude * (1 - t) * 0.6;
        break;
    }

    return {
      x: startX + dx * t + perpX * offset,
      y: startY + dy * t + perpY * offset,
    };
  }

  // 미사일 착탄 이펙트
  private showMissileImpact(x: number, y: number, baseColor: number): void {
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];

    // 중심 폭발
    const centralBurst = this.scene.add.graphics();
    centralBurst.setDepth(106);
    centralBurst.fillStyle(0xffffff, 1);
    centralBurst.fillCircle(x, y, 8);
    this.scene.tweens.add({
      targets: centralBurst,
      scale: 3,
      alpha: 0,
      duration: 150,
      onComplete: () => centralBurst.destroy(),
    });

    // 파티클 폭발 (다양한 색상, 모양, 크기)
    const count = 12 + Math.floor(Math.random() * 6);
    for (let i = 0; i < count; i++) {
      const color = Math.random() > 0.3 ? baseColor : this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = 2 + Math.random() * 4;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 20 + Math.random() * 35;
      const speed = 150 + Math.random() * 100;

      const particle = this.scene.add.graphics();
      particle.setDepth(107);
      this.drawDotParticle(particle, shape, size, color);
      particle.setPosition(x, y);

      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.3,
        duration: speed,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }

    // 충격파 링 (다중)
    for (let r = 0; r < 2; r++) {
      this.scene.time.delayedCall(r * 40, () => {
        const ringColor = r === 0 ? baseColor : 0xffffff;
        const ring = this.scene.add.graphics();
        ring.setDepth(105);
        ring.lineStyle(3 - r, ringColor, 0.9);
        ring.strokeCircle(x, y, 5);

        this.scene.tweens.add({
          targets: ring,
          scaleX: 4 + r,
          scaleY: 4 + r,
          alpha: 0,
          duration: 250,
          ease: 'Power2',
          onComplete: () => ring.destroy(),
        });
      });
    }
  }

  /**
   * Archer Q - 멀티샷 발사 (미사일 커브 경로 버전)
   */
  showArcherQEffect(x: number, y: number, targetX?: number, targetY?: number): void {
    // 타겟 포인트들 생성
    const targetPoints: Point[] = [];
    const baseTargetX = targetX ?? x + 300;
    const baseTargetY = targetY ?? y;

    for (let i = 0; i < 7; i++) {
      targetPoints.push({
        x: baseTargetX + (Math.random() - 0.5) * 100,
        y: baseTargetY + (Math.random() - 0.5) * 80,
      });
    }

    // 발사 플래시 (다중 레이어)
    const flashColors = [0xffffff, 0xffff00, 0xffaa00];
    flashColors.forEach((color, i) => {
      const flash = this.scene.add.graphics();
      flash.setDepth(100 - i);
      flash.fillStyle(color, 0.9 - i * 0.2);
      flash.fillCircle(x, y, 30 - i * 8);

      this.scene.tweens.add({
        targets: flash,
        alpha: 0,
        scale: 2.5 - i * 0.3,
        duration: 200 + i * 50,
        onComplete: () => flash.destroy(),
      });
    });

    // 각 타겟으로 다양한 커브 미사일 발사
    targetPoints.forEach((target, index) => {
      const curveType = this.CURVE_TYPES[index % this.CURVE_TYPES.length];
      const color = this.ARCHER_COLORS[Math.floor(Math.random() * 5)]; // 오렌지/노랑 계열

      // 메인 미사일
      this.fireCurvedMissile(x, y, target.x, target.y, curveType, color, index * 60);

      // 추가 작은 미사일들
      if (Math.random() > 0.5) {
        const smallColor = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
        const offsetTarget = {
          x: target.x + (Math.random() - 0.5) * 30,
          y: target.y + (Math.random() - 0.5) * 30,
        };
        this.fireCurvedMissile(x, y, offsetTarget.x, offsetTarget.y,
          this.CURVE_TYPES[Math.floor(Math.random() * this.CURVE_TYPES.length)],
          smallColor, index * 60 + 30);
      }
    });

    // 화면 흔들림
    this.scene.cameras.main.shake(100, 0.008);
  }

  /**
   * Archer W - 속사 버프 (다채로운 회전 파티클)
   */
  showArcherWEffect(x: number, y: number): void {
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];

    // 다중 오라 링 (다색)
    const auraColors = [0xffff00, 0xffaa00, 0xff6600];
    auraColors.forEach((color, index) => {
      const aura = this.scene.add.graphics();
      aura.setDepth(14 - index);
      aura.lineStyle(4 - index, color, 0.8 - index * 0.2);
      aura.strokeCircle(x, y, 40 + index * 15);

      this.scene.tweens.add({
        targets: aura,
        scaleX: 1.8,
        scaleY: 1.8,
        alpha: 0,
        duration: 500 + index * 100,
        ease: 'Power2',
        onComplete: () => aura.destroy(),
      });
    });

    // 나선형 회전 파티클들 (두루루루!)
    const particleCount = 24;
    for (let i = 0; i < particleCount; i++) {
      const color = this.ARCHER_COLORS[Math.floor(Math.random() * 5)]; // 오렌지/노랑 계열
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = 2 + Math.random() * 4;
      const startAngle = (i / particleCount) * Math.PI * 2;
      const startRadius = 20 + Math.random() * 20;

      const particle = this.scene.add.graphics();
      particle.setDepth(15);
      this.drawDotParticle(particle, shape, size, color);

      const px = x + Math.cos(startAngle) * startRadius;
      const py = y + Math.sin(startAngle) * startRadius;
      particle.setPosition(px, py);

      // 나선형으로 바깥으로 회전하며 퍼짐
      let angle = startAngle;
      let radius = startRadius;
      const rotationSpeed = 0.15 + Math.random() * 0.1;
      const expandSpeed = 2 + Math.random() * 1.5;

      const timer = this.scene.time.addEvent({
        delay: 16,
        callback: () => {
          angle += rotationSpeed;
          radius += expandSpeed;

          if (radius > 120) {
            timer.destroy();
            particle.destroy();
            return;
          }

          particle.setPosition(
            x + Math.cos(angle) * radius,
            y + Math.sin(angle) * radius
          );
          particle.setAlpha(1 - (radius - startRadius) / 100);
        },
        loop: true,
      });
    }

    // 중심 폭발 파티클
    for (let i = 0; i < 16; i++) {
      const color = this.ARCHER_COLORS[Math.floor(Math.random() * 5)];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = 3 + Math.random() * 3;
      const angle = (i / 16) * Math.PI * 2;
      const dist = 30 + Math.random() * 40;

      const particle = this.scene.add.graphics();
      particle.setDepth(16);
      this.drawDotParticle(particle, shape, size, color);
      particle.setPosition(x, y);

      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.5,
        duration: 400 + Math.random() * 200,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }

    // 스피드 라인 효과
    for (let i = 0; i < 8; i++) {
      const line = this.scene.add.graphics();
      line.setDepth(13);
      const lineColor = this.ARCHER_COLORS[Math.floor(Math.random() * 5)];
      line.lineStyle(2, lineColor, 0.6);

      const angle = Math.random() * Math.PI * 2;
      const innerR = 30;
      const outerR = 80 + Math.random() * 40;

      line.lineBetween(
        x + Math.cos(angle) * innerR,
        y + Math.sin(angle) * innerR,
        x + Math.cos(angle) * outerR,
        y + Math.sin(angle) * outerR
      );

      this.scene.tweens.add({
        targets: line,
        alpha: 0,
        duration: 400,
        delay: i * 30,
        ease: 'Power2',
        onComplete: () => line.destroy(),
      });
    }
  }

  /**
   * Archer E - 관통 사격 (화려한 투사체 + 폭발 트레일)
   */
  showArcherEEffect(): void {
    const LANES = { top: { y: 200 }, middle: { y: 400 }, bottom: { y: 600 } };
    const laneYs = [LANES.top.y, LANES.middle.y, LANES.bottom.y];
    const screenWidth = this.scene.cameras.main.width;
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];

    laneYs.forEach((laneY, laneIndex) => {
      this.scene.time.delayedCall(laneIndex * 80, () => {
        // 발사 플래시
        const muzzleFlash = this.scene.add.graphics();
        muzzleFlash.setDepth(110);
        muzzleFlash.fillStyle(0x00ffff, 1);
        muzzleFlash.fillCircle(80, laneY, 30);
        this.scene.tweens.add({
          targets: muzzleFlash,
          scale: 2,
          alpha: 0,
          duration: 150,
          onComplete: () => muzzleFlash.destroy(),
        });

        // 메인 투사체 (큰 화살/탄환)
        const projectile = this.scene.add.graphics();
        projectile.setDepth(115);
        projectile.fillStyle(0xffffff, 1);
        projectile.fillTriangle(-15, 0, 25, -8, 25, 8); // 삼각형 화살
        projectile.fillStyle(0x00ffff, 0.8);
        projectile.fillRect(-30, -4, 30, 8); // 꼬리
        projectile.setPosition(80, laneY);

        // 투사체 트레일 히스토리
        const trailHistory: { x: number; y: number; time: number }[] = [];
        const trailGraphics = this.scene.add.graphics();
        trailGraphics.setDepth(108);

        // 폭발 포인트 기록
        let lastExplosionX = 80;
        const explosionInterval = 80;

        const projectileTimer = this.scene.time.addEvent({
          delay: 8,
          callback: () => {
            projectile.x += 35;

            // 약간의 진동
            projectile.y = laneY + Math.sin(projectile.x * 0.05) * 3;

            // 트레일 기록
            trailHistory.push({ x: projectile.x, y: projectile.y, time: Date.now() });
            if (trailHistory.length > 25) trailHistory.shift();

            // 트레일 그리기 (화려한 다색 그라데이션)
            trailGraphics.clear();
            const trailColors = [0x0066ff, 0x00aaff, 0x00ffff, 0x66ffff, 0xffffff];
            for (let layer = 0; layer < trailColors.length; layer++) {
              const width = 12 - layer * 2;
              for (let i = 1; i < trailHistory.length; i++) {
                const alpha = (i / trailHistory.length) * (0.8 - layer * 0.15);
                trailGraphics.lineStyle(width, trailColors[layer], alpha);
                trailGraphics.lineBetween(
                  trailHistory[i - 1].x, trailHistory[i - 1].y,
                  trailHistory[i].x, trailHistory[i].y
                );
              }
            }

            // 지나간 자리에 폭발 남기기
            if (projectile.x - lastExplosionX >= explosionInterval) {
              lastExplosionX = projectile.x;
              this.showPierceExplosion(projectile.x - 20, laneY);
            }

            // 트레일 파티클 뿌리기
            if (Math.random() > 0.4) {
              const color = this.ARCHER_COLORS[5 + Math.floor(Math.random() * 5)];
              const shape = shapes[Math.floor(Math.random() * shapes.length)];
              const spark = this.scene.add.graphics();
              spark.setDepth(107);
              this.drawDotParticle(spark, shape, 3 + Math.random() * 3, color);
              spark.setPosition(projectile.x - 20, projectile.y + (Math.random() - 0.5) * 20);

              this.scene.tweens.add({
                targets: spark,
                x: spark.x - 30 - Math.random() * 20,
                y: spark.y + (Math.random() - 0.5) * 30,
                alpha: 0,
                scale: 0.3,
                duration: 200,
                onComplete: () => spark.destroy(),
              });
            }

            // 화면 끝 도달
            if (projectile.x > screenWidth + 50) {
              projectileTimer.destroy();
              projectile.destroy();
              trailGraphics.destroy();

              // 최종 폭발
              this.showPierceExplosion(screenWidth - 50, laneY);
              this.showPeripheralExplosions(screenWidth - 50, laneY, 60, 6);
            }
          },
          loop: true,
        });

        // 후방 파동 빔 (투사체 뒤에 남는 잔상)
        this.scene.time.delayedCall(100, () => {
          const waveBeam = this.scene.add.graphics();
          waveBeam.setDepth(106);

          let waveX = 80;
          const waveTimer = this.scene.time.addEvent({
            delay: 15,
            callback: () => {
              waveBeam.clear();

              // 파동 빔 그리기
              const beamLength = Math.min(waveX - 80, 200);
              if (beamLength > 0) {
                waveBeam.fillStyle(0x00ffff, 0.3);
                waveBeam.fillRect(waveX - beamLength, laneY - 25, beamLength, 50);
                waveBeam.fillStyle(0x66ffff, 0.5);
                waveBeam.fillRect(waveX - beamLength, laneY - 12, beamLength, 24);
              }

              waveX += 30;

              if (waveX > screenWidth + 200) {
                waveTimer.destroy();
                waveBeam.destroy();
              }
            },
            loop: true,
          });
        });
      });
    });

    // 화면 흔들림
    this.scene.cameras.main.shake(200, 0.015);
  }

  // 관통 폭발 이펙트
  private showPierceExplosion(x: number, y: number): void {
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];

    // 중앙 플래시
    const flash = this.scene.add.graphics();
    flash.setDepth(109);
    flash.fillStyle(0xffffff, 1);
    flash.fillCircle(x, y, 15);
    this.scene.tweens.add({
      targets: flash,
      scale: 2.5,
      alpha: 0,
      duration: 120,
      onComplete: () => flash.destroy(),
    });

    // 충격파 링
    const ringColors = [0x00ffff, 0x66ffff, 0xffffff];
    ringColors.forEach((color, i) => {
      this.scene.time.delayedCall(i * 25, () => {
        const ring = this.scene.add.graphics();
        ring.setDepth(108 - i);
        ring.lineStyle(4 - i, color, 0.9 - i * 0.2);
        ring.strokeCircle(x, y, 8);

        this.scene.tweens.add({
          targets: ring,
          scaleX: 4 - i * 0.5,
          scaleY: 4 - i * 0.5,
          alpha: 0,
          duration: 200,
          ease: 'Power2',
          onComplete: () => ring.destroy(),
        });
      });
    });

    // 파티클 폭발
    const count = 10 + Math.floor(Math.random() * 6);
    for (let i = 0; i < count; i++) {
      const color = this.ARCHER_COLORS[5 + Math.floor(Math.random() * 5)];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const size = 2 + Math.random() * 4;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 15 + Math.random() * 30;

      const particle = this.scene.add.graphics();
      particle.setDepth(110);
      this.drawDotParticle(particle, shape, size, color);
      particle.setPosition(x, y);

      this.scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.4,
        duration: 180 + Math.random() * 100,
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  /**
   * Archer R - 레이저 바주카 (궁극기) - 진짜 초필살기 버전
   */
  showArcherREffect(): void {
    const y = this.scene.cameras.main.height / 2;
    const screenWidth = this.scene.cameras.main.width;
    const screenHeight = this.scene.cameras.main.height;
    const shapes: ('dot' | 'cross' | 'star' | 'diamond')[] = ['dot', 'cross', 'star', 'diamond'];

    // ========================================
    // 1단계: 배경 극도로 어둡게 (초필살기 연출)
    // ========================================
    const ultimateDarkness = this.scene.add.rectangle(
      screenWidth / 2, screenHeight / 2,
      screenWidth, screenHeight,
      0x000000, 0
    );
    ultimateDarkness.setDepth(140);

    this.scene.tweens.add({
      targets: ultimateDarkness,
      alpha: 0.85, // 매우 어둡게
      duration: 150,
      ease: 'Power2',
    });

    // ========================================
    // 2단계: 충전 이펙트 (사방에서 에너지 수렴)
    // ========================================
    const chargeCenter = { x: 100, y };

    // 화면 전체에서 파티클 모이기
    for (let wave = 0; wave < 3; wave++) {
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        const startDist = 200 + wave * 80 + Math.random() * 100;
        const color = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const size = 3 + Math.random() * 5;

        const particle = this.scene.add.graphics();
        particle.setDepth(150 + wave);
        this.drawDotParticle(particle, shape, size, color);
        particle.setPosition(
          chargeCenter.x + Math.cos(angle) * startDist,
          chargeCenter.y + Math.sin(angle) * startDist
        );

        this.scene.tweens.add({
          targets: particle,
          x: chargeCenter.x,
          y: chargeCenter.y,
          alpha: 0,
          scale: 0.5,
          duration: 200 + wave * 50,
          delay: wave * 60 + i * 3,
          ease: 'Power3',
          onComplete: () => particle.destroy(),
        });
      }
    }

    // 충전 오라 (점점 밝아짐)
    const chargeAura = this.scene.add.graphics();
    chargeAura.setDepth(149);
    let chargeSize = 10;
    const chargeTimer = this.scene.time.addEvent({
      delay: 20,
      callback: () => {
        chargeAura.clear();
        chargeSize += 3;
        const alpha = Math.min(chargeSize / 60, 1);
        chargeAura.fillStyle(0xffffff, alpha * 0.5);
        chargeAura.fillCircle(chargeCenter.x, chargeCenter.y, chargeSize);
        chargeAura.lineStyle(3, 0x00ffff, alpha);
        chargeAura.strokeCircle(chargeCenter.x, chargeCenter.y, chargeSize * 1.2);

        if (chargeSize > 60) {
          chargeTimer.destroy();
        }
      },
      loop: true,
    });

    // ========================================
    // 3단계: 메인 빔 발사 (진짜 필살기)
    // ========================================
    this.scene.time.delayedCall(300, () => {
      chargeAura.destroy();

      // 화면 플래시 (눈부심)
      const superFlash = this.scene.add.rectangle(
        screenWidth / 2, screenHeight / 2,
        screenWidth, screenHeight,
        0xffffff, 1
      );
      superFlash.setDepth(200);
      this.scene.tweens.add({
        targets: superFlash,
        alpha: 0,
        duration: 200,
        onComplete: () => superFlash.destroy(),
      });

      // 초대형 빔 (다중 레이어, 화면 전체 높이의 1/3)
      const beamLayers = [
        { height: 250, color: 0x000066, alpha: 0.5 },
        { height: 200, color: 0x0066ff, alpha: 0.6 },
        { height: 160, color: 0x00aaff, alpha: 0.7 },
        { height: 120, color: 0x00ffff, alpha: 0.85 },
        { height: 80, color: 0x66ffff, alpha: 0.95 },
        { height: 40, color: 0xffffff, alpha: 1.0 },
      ];

      beamLayers.forEach((layer, index) => {
        const beam = this.scene.add.graphics();
        beam.setDepth(160 + index);
        beam.fillStyle(layer.color, layer.alpha);
        beam.fillRect(0, y - layer.height / 2, screenWidth, layer.height);

        this.scene.tweens.add({
          targets: beam,
          alpha: 0,
          duration: 800 - index * 80,
          ease: 'Power2',
          onComplete: () => beam.destroy(),
        });
      });

      // 빔 경로 대량 파티클 (두루루루루루!)
      const particleCount = 80;
      for (let i = 0; i < particleCount; i++) {
        const color = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const size = 3 + Math.random() * 6;
        const startY = y + (Math.random() - 0.5) * 100;

        this.scene.time.delayedCall(i * 6, () => {
          const particle = this.scene.add.graphics();
          particle.setDepth(165);
          this.drawDotParticle(particle, shape, size, color);
          particle.setPosition(80, startY);

          // S자 또는 나선형 경로
          let progress = 0;
          const amplitude = 30 + Math.random() * 40;
          const freq = 2 + Math.random() * 3;
          const yOffset = (Math.random() - 0.5) * 60;

          const timer = this.scene.time.addEvent({
            delay: 6,
            callback: () => {
              progress += 0.05;
              if (progress >= 1) {
                timer.destroy();
                this.showMicroExplosion(particle.x, particle.y, color);
                particle.destroy();
                return;
              }

              particle.x = 80 + progress * (screenWidth - 80);
              particle.y = y + yOffset + Math.sin(progress * Math.PI * freq) * amplitude * (1 - progress * 0.3);
              particle.setAlpha(1 - progress * 0.4);
            },
            loop: true,
          });
        });
      }

      // 빔 경로 연속 폭발
      for (let i = 0; i < 15; i++) {
        const explosionX = 120 + (i / 14) * (screenWidth - 200);
        this.scene.time.delayedCall(i * 30, () => {
          this.showMicroExplosion(explosionX, y + (Math.random() - 0.5) * 40, this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)]);
          this.showPeripheralExplosions(explosionX, y, 60, 5);
        });
      }

      // ========================================
      // 4단계: 최종 대폭발 (오만 이펙트 다 터짐)
      // ========================================
      const finalX = screenWidth - 100;
      this.scene.time.delayedCall(400, () => {
        // 배경 더 어둡게 (폭발 강조)
        this.scene.tweens.add({
          targets: ultimateDarkness,
          alpha: 0.95,
          duration: 100,
          yoyo: true,
          repeat: 2,
        });

        // 대폭발 플래시
        const explosionFlash = this.scene.add.rectangle(
          finalX, y, 400, 400, 0xffffff, 1
        );
        explosionFlash.setDepth(180);
        this.scene.tweens.add({
          targets: explosionFlash,
          alpha: 0,
          scaleX: 3,
          scaleY: 3,
          duration: 300,
          onComplete: () => explosionFlash.destroy(),
        });

        // 메가 충격파 링들 (다색, 다중)
        for (let ring = 0; ring < 10; ring++) {
          this.scene.time.delayedCall(ring * 40, () => {
            const ringColors = [0xffffff, 0x00ffff, 0x66ffff, 0x00aaff, 0xff6600, 0xffff00];
            const color = ringColors[ring % ringColors.length];
            const explosionRing = this.scene.add.graphics();
            explosionRing.setDepth(175 - ring);
            explosionRing.lineStyle(8 - ring * 0.6, color, 1);
            explosionRing.strokeCircle(finalX, y, 20 + ring * 15);

            this.scene.tweens.add({
              targets: explosionRing,
              scaleX: 4,
              scaleY: 4,
              alpha: 0,
              duration: 600,
              ease: 'Power2',
              onComplete: () => explosionRing.destroy(),
            });
          });
        }

        // 초대량 파티클 폭발 (100개 이상!)
        for (let i = 0; i < 120; i++) {
          const angle = (i / 120) * Math.PI * 2 + Math.random() * 0.3;
          const dist = 50 + Math.random() * 200;
          const color = this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)];
          const shape = shapes[Math.floor(Math.random() * shapes.length)];
          const size = 2 + Math.random() * 7;

          const particle = this.scene.add.graphics();
          particle.setDepth(170);
          this.drawDotParticle(particle, shape, size, color);
          particle.setPosition(finalX, y);

          this.scene.tweens.add({
            targets: particle,
            x: finalX + Math.cos(angle) * dist,
            y: y + Math.sin(angle) * dist,
            alpha: 0,
            scale: 0.2,
            rotation: Math.random() * Math.PI * 2,
            duration: 400 + Math.random() * 400,
            delay: Math.random() * 150,
            ease: 'Power2',
            onComplete: () => particle.destroy(),
          });
        }

        // 사방 연쇄 폭발 (화면 전체)
        const explosionPoints = [
          { x: finalX, y: y },
          { x: finalX - 100, y: y - 80 },
          { x: finalX - 100, y: y + 80 },
          { x: finalX + 50, y: y - 60 },
          { x: finalX + 50, y: y + 60 },
          { x: finalX - 180, y: y },
          { x: screenWidth - 50, y: y - 100 },
          { x: screenWidth - 50, y: y + 100 },
        ];

        explosionPoints.forEach((point, idx) => {
          this.scene.time.delayedCall(idx * 50, () => {
            this.showPeripheralExplosions(point.x, point.y, 80, 8);
            this.showMicroExplosion(point.x, point.y, this.ARCHER_COLORS[Math.floor(Math.random() * this.ARCHER_COLORS.length)]);
          });
        });

        // 스프라이트 폭발 (있으면)
        if (this.scene.textures.exists('epic_explosion_0')) {
          for (let ex = 0; ex < 3; ex++) {
            this.scene.time.delayedCall(ex * 80, () => {
              const explosion = this.scene.add.sprite(
                finalX + (Math.random() - 0.5) * 100,
                y + (Math.random() - 0.5) * 100,
                'epic_explosion_0'
              );
              explosion.setDepth(178);
              explosion.setScale(3 + Math.random() * 2);
              explosion.setTint([0x00ffff, 0xffff00, 0xff6600][ex]);

              if (this.scene.anims.exists('epic_explosion_anim')) {
                explosion.play('epic_explosion_anim');
                explosion.once('animationcomplete', () => explosion.destroy());
              } else {
                this.animateFrames(explosion, 'epic_explosion', 13);
              }
            });
          }
        }

        // 세로 빔 폭발 (추가 연출)
        for (let v = 0; v < 5; v++) {
          this.scene.time.delayedCall(v * 60 + 100, () => {
            const vBeam = this.scene.add.graphics();
            vBeam.setDepth(168);
            const vx = finalX + (v - 2) * 50;
            vBeam.fillStyle([0x00ffff, 0xffffff, 0x66ffff, 0xffff00, 0xff6600][v], 0.8);
            vBeam.fillRect(vx - 8, 0, 16, screenHeight);

            this.scene.tweens.add({
              targets: vBeam,
              alpha: 0,
              scaleX: 3,
              duration: 300,
              onComplete: () => vBeam.destroy(),
            });
          });
        }
      });

      // ========================================
      // 5단계: 배경 복원
      // ========================================
      this.scene.time.delayedCall(1200, () => {
        this.scene.tweens.add({
          targets: ultimateDarkness,
          alpha: 0,
          duration: 500,
          ease: 'Power2',
          onComplete: () => ultimateDarkness.destroy(),
        });
      });
    });

    // 초강력 화면 흔들림 (지속)
    this.scene.cameras.main.shake(500, 0.035);
    this.scene.time.delayedCall(300, () => {
      this.scene.cameras.main.shake(800, 0.045);
    });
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
