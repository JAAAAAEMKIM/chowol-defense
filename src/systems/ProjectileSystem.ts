// ProjectileSystem - 강화된 투사체 시스템
// 트레일, 발광, 궤적 변화, 화면 효과 등 임팩트 있는 투사체 처리

import Phaser from 'phaser';
import { GAME_CONFIG, PROJECTILE_CONFIG } from '../config/Constants';
import { EffectSystem } from './EffectSystem';
import { CombatSystem } from './CombatSystem';
import type { AugmentEffect, Lane } from '../types/GameTypes';

export interface ProjectileTarget {
  x: number;
  y: number;
  lane?: Lane;
  active?: boolean;
  hp?: number;
  maxHp?: number;
}

export interface ProjectileCallbacks {
  onHit: (target: ProjectileTarget, damage: number, isCrit: boolean) => void;
  findTargetsInRadius: (x: number, y: number, radius: number) => ProjectileTarget[];
  findTargetsInLane: (lane: Lane) => ProjectileTarget[];
}

/**
 * ProjectileSystem - 임팩트 있는 투사체 시스템
 */
export class ProjectileSystem {
  private scene: Phaser.Scene;
  private effectSystem: EffectSystem;
  private combatSystem: CombatSystem;
  private callbacks: ProjectileCallbacks;
  private projectileIdCounter: number = 0;

  constructor(
    scene: Phaser.Scene,
    effectSystem: EffectSystem,
    combatSystem: CombatSystem,
    callbacks: ProjectileCallbacks
  ) {
    this.scene = scene;
    this.effectSystem = effectSystem;
    this.combatSystem = combatSystem;
    this.callbacks = callbacks;
  }

  setScene(scene: Phaser.Scene): void {
    this.scene = scene;
  }

  // ==========================================
  // 기본 투사체 (강화된 버전)
  // ==========================================

  /**
   * 기본 투사체 발사 - 트레일, 발광, 임팩트 강화
   */
  fireBasic(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    damage: number,
    isCrit: boolean,
    options: { tint?: number; scale?: number; alpha?: number } = {}
  ): void {
    const baseScale = options.scale || 0.8;
    const baseTint = options.tint || (isCrit ? 0xffff00 : 0x88ccff);

    // === 발사 이펙트 ===
    this.showMuzzleFlash(fromX, fromY, baseTint);

    // === 메인 투사체 ===
    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setScale(baseScale * (isCrit ? 1.3 : 1.0));
    projectile.setDepth(20);
    if (options.alpha) projectile.setAlpha(options.alpha);
    projectile.setTint(baseTint);

    // === 발광 효과 (Graphics 오라) ===
    const glow = this.scene.add.graphics();
    glow.setDepth(19);
    this.updateGlow(glow, fromX, fromY, isCrit ? 18 : 12, baseTint, 0.4);

    // === 트레일 시스템 ===
    const trailPositions: { x: number; y: number; age: number }[] = [];
    const trailGraphics = this.scene.add.graphics();
    trailGraphics.setDepth(18);

    const angle = Phaser.Math.Angle.Between(fromX, fromY, target.x, target.y);
    projectile.setRotation(angle);

    const duration = 280;
    const startTime = this.scene.time.now;
    let progress = 0;

    // === 업데이트 루프 ===
    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        progress = (this.scene.time.now - startTime) / duration;

        if (progress >= 1) {
          updateEvent.destroy();
          this.onProjectileHit(projectile, glow, trailGraphics, target, damage, isCrit, baseTint);
          return;
        }

        // 현재 위치 계산 (살짝 곡선 궤적)
        const t = progress;
        const arcHeight = isCrit ? 15 : 8;
        const currentX = fromX + (target.x - fromX) * t;
        const currentY = fromY + (target.y - fromY) * t - Math.sin(t * Math.PI) * arcHeight;

        projectile.x = currentX;
        projectile.y = currentY;

        // 트레일 위치 저장
        trailPositions.push({ x: currentX, y: currentY, age: 0 });

        // 발광 업데이트
        const pulseScale = 1 + Math.sin(progress * Math.PI * 4) * 0.2;
        this.updateGlow(glow, currentX, currentY, (isCrit ? 18 : 12) * pulseScale, baseTint, 0.3 + progress * 0.2);

        // 트레일 그리기
        this.drawTrail(trailGraphics, trailPositions, baseTint, isCrit);

        // 오래된 트레일 제거
        trailPositions.forEach(p => p.age++);
        while (trailPositions.length > 0 && trailPositions[0].age > 8) {
          trailPositions.shift();
        }

        // 회전 업데이트
        const nextX = fromX + (target.x - fromX) * Math.min(1, t + 0.05);
        const nextY = fromY + (target.y - fromY) * Math.min(1, t + 0.05) - Math.sin(Math.min(1, t + 0.05) * Math.PI) * arcHeight;
        projectile.setRotation(Math.atan2(nextY - currentY, nextX - currentX));

        // 색상 변화 (비행 중)
        const colorProgress = Math.sin(progress * Math.PI);
        const r = ((baseTint >> 16) & 0xff) + Math.floor(colorProgress * 50);
        const g = ((baseTint >> 8) & 0xff) + Math.floor(colorProgress * 30);
        const b = (baseTint & 0xff);
        projectile.setTint(Phaser.Display.Color.GetColor(Math.min(255, r), Math.min(255, g), b));
      },
    });
  }

  /**
   * 투사체 피격 처리
   */
  private onProjectileHit(
    projectile: Phaser.GameObjects.Sprite,
    glow: Phaser.GameObjects.Graphics,
    trail: Phaser.GameObjects.Graphics,
    target: ProjectileTarget,
    damage: number,
    isCrit: boolean,
    tint: number
  ): void {
    const hitX = target.x;
    const hitY = target.y;

    // 정리
    projectile.destroy();
    glow.destroy();
    trail.destroy();

    // === 피격 이펙트 ===
    this.showEnhancedImpact(hitX, hitY, isCrit, tint);

    // 콜백
    this.callbacks.onHit(target, damage, isCrit);
  }

  /**
   * 강화된 피격 이펙트
   */
  private showEnhancedImpact(x: number, y: number, isCrit: boolean, tint: number): void {
    // 기본 이펙트
    this.effectSystem.showImpact(x, y, { scale: isCrit ? 1.8 : 1.2, tint });

    // 크리티컬: 추가 이펙트
    if (isCrit) {
      // 화면 흔들림
      this.scene.cameras.main.shake(80, 0.008);

      // 충격파 링
      this.showShockwave(x, y, tint);

      // 추가 스파크
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        this.scene.time.delayedCall(i * 20, () => {
          this.effectSystem.showSparks(
            x + Math.cos(angle) * 15,
            y + Math.sin(angle) * 15,
            2,
            { scale: 0.6, tint: 0xffff88 }
          );
        });
      }
    }
  }

  /**
   * 충격파 효과
   */
  private showShockwave(x: number, y: number, tint: number): void {
    const ring = this.scene.add.graphics();
    ring.setDepth(25);

    let radius = 10;
    const maxRadius = 60;
    const duration = 200;
    const startTime = this.scene.time.now;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        const progress = (this.scene.time.now - startTime) / duration;
        if (progress >= 1) {
          ring.destroy();
          updateEvent.destroy();
          return;
        }

        radius = 10 + (maxRadius - 10) * progress;
        const alpha = 0.6 * (1 - progress);
        const thickness = 4 * (1 - progress) + 1;

        ring.clear();
        ring.lineStyle(thickness, tint, alpha);
        ring.strokeCircle(x, y, radius);
      },
    });
  }

  /**
   * 발사 플래시 효과
   */
  private showMuzzleFlash(x: number, y: number, tint: number): void {
    const flash = this.scene.add.graphics();
    flash.setDepth(25);
    flash.fillStyle(tint, 0.8);
    flash.fillCircle(x + 20, y, 15);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 100,
      onComplete: () => flash.destroy(),
    });

    // 작은 스파크들
    for (let i = 0; i < 4; i++) {
      const angle = -0.3 + Math.random() * 0.6;
      const spark = this.scene.add.graphics();
      spark.setDepth(24);
      spark.fillStyle(0xffffff, 0.9);
      spark.fillCircle(0, 0, 3);
      spark.x = x + 25;
      spark.y = y;

      this.scene.tweens.add({
        targets: spark,
        x: spark.x + Math.cos(angle) * 30,
        y: spark.y + Math.sin(angle) * 20,
        alpha: 0,
        duration: 150,
        onComplete: () => spark.destroy(),
      });
    }
  }

  /**
   * 발광 효과 업데이트
   */
  private updateGlow(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    radius: number,
    color: number,
    alpha: number
  ): void {
    graphics.clear();

    // 외부 발광
    graphics.fillStyle(color, alpha * 0.3);
    graphics.fillCircle(x, y, radius * 1.5);

    // 중간 발광
    graphics.fillStyle(color, alpha * 0.5);
    graphics.fillCircle(x, y, radius);

    // 코어
    graphics.fillStyle(0xffffff, alpha * 0.8);
    graphics.fillCircle(x, y, radius * 0.4);
  }

  /**
   * 트레일 그리기
   */
  private drawTrail(
    graphics: Phaser.GameObjects.Graphics,
    positions: { x: number; y: number; age: number }[],
    color: number,
    isCrit: boolean
  ): void {
    graphics.clear();

    if (positions.length < 2) return;

    for (let i = 1; i < positions.length; i++) {
      const prev = positions[i - 1];
      const curr = positions[i];
      const alpha = (1 - curr.age / 10) * 0.6;
      const thickness = (1 - curr.age / 10) * (isCrit ? 6 : 4);

      if (alpha > 0 && thickness > 0) {
        graphics.lineStyle(thickness, color, alpha);
        graphics.lineBetween(prev.x, prev.y, curr.x, curr.y);
      }
    }
  }

  // ==========================================
  // 다중 사격 (부채꼴) - 강화
  // ==========================================

  fireMulti(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    baseDamage: number,
    effect: AugmentEffect,
    isCrit: boolean
  ): void {
    if (effect.type !== 'projectile_multi') return;

    const count = effect.count;
    const damageRatio = effect.damageRatio;
    const spread = effect.spread || 15;
    const adjustedDamage = Math.floor(baseDamage * damageRatio);

    // 발사 플래시
    this.showMuzzleFlash(fromX, fromY, 0xffaa00);

    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const radians = (angleOffset * Math.PI) / 180;

      this.scene.time.delayedCall(i * 40, () => {
        const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
        projectile.setScale(0.7);
        projectile.setDepth(20);
        projectile.setTint(0xffcc44);

        // 트레일
        const trail = this.scene.add.graphics();
        trail.setDepth(19);
        const trailPos: { x: number; y: number }[] = [];

        const baseAngle = Phaser.Math.Angle.Between(fromX, fromY, target.x, target.y);
        const finalAngle = baseAngle + radians;
        projectile.setRotation(finalAngle);

        const distance = Phaser.Math.Distance.Between(fromX, fromY, target.x, target.y);
        const targetX = fromX + Math.cos(finalAngle) * distance;
        const targetY = fromY + Math.sin(finalAngle) * distance;

        const duration = 250;
        const startTime = this.scene.time.now;

        const updateEvent = this.scene.time.addEvent({
          delay: 16,
          loop: true,
          callback: () => {
            const progress = (this.scene.time.now - startTime) / duration;

            if (progress >= 1) {
              updateEvent.destroy();
              projectile.destroy();
              trail.destroy();

              this.effectSystem.showImpact(targetX, targetY, { scale: 0.8, tint: 0xffaa00 });

              const dist = Phaser.Math.Distance.Between(targetX, targetY, target.x, target.y);
              if (dist < 50 && target.active !== false) {
                this.callbacks.onHit(target, adjustedDamage, isCrit);
              }
              return;
            }

            const t = Phaser.Math.Easing.Quadratic.Out(progress);
            projectile.x = fromX + (targetX - fromX) * t;
            projectile.y = fromY + (targetY - fromY) * t;

            // 트레일
            trailPos.push({ x: projectile.x, y: projectile.y });
            if (trailPos.length > 6) trailPos.shift();

            trail.clear();
            for (let j = 1; j < trailPos.length; j++) {
              const alpha = j / trailPos.length * 0.5;
              trail.lineStyle(3 * (j / trailPos.length), 0xffaa00, alpha);
              trail.lineBetween(trailPos[j-1].x, trailPos[j-1].y, trailPos[j].x, trailPos[j].y);
            }
          },
        });
      });
    }
  }

  // ==========================================
  // 관통 투사체 - 강화
  // ==========================================

  firePiercing(
    fromX: number,
    fromY: number,
    lane: Lane,
    baseDamage: number,
    effect: AugmentEffect,
    isCrit: boolean,
    options: { tint?: number } = {}
  ): void {
    if (effect.type !== 'projectile_pierce') return;

    this.projectileIdCounter++;
    const projectileId = `pierce_${this.projectileIdCounter}`;

    let currentDamage = baseDamage;
    let remainingPierces = effect.pierceCount;
    const damageDecay = effect.damageDecay;
    const hitTargets = new Set<ProjectileTarget>();

    const tint = options.tint || 0x00ffff;

    // 강한 발사 플래시
    this.showMuzzleFlash(fromX, fromY, tint);

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(1.0);
    projectile.setTint(tint);
    projectile.setData('id', projectileId);

    // 발광 오라
    const glow = this.scene.add.graphics();
    glow.setDepth(19);

    // 트레일
    const trail = this.scene.add.graphics();
    trail.setDepth(18);
    const trailPos: { x: number; y: number }[] = [];

    const speed = PROJECTILE_CONFIG.SPEED * 1.5; // 빠른 속도
    let hasExpired = false;
    let pierceCount = 0;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasExpired || !projectile.active) {
          updateEvent.destroy();
          glow.destroy();
          trail.destroy();
          return;
        }

        projectile.x += speed * (16 / 1000);

        // 트레일 업데이트
        trailPos.push({ x: projectile.x, y: projectile.y });
        if (trailPos.length > 15) trailPos.shift();

        // 발광 효과 (맥동)
        const pulse = 1 + Math.sin(this.scene.time.now * 0.02) * 0.2;
        this.updateGlow(glow, projectile.x, projectile.y, 15 * pulse, tint, 0.4);

        // 트레일 그리기
        trail.clear();
        for (let i = 1; i < trailPos.length; i++) {
          const alpha = (i / trailPos.length) * 0.6;
          const width = (i / trailPos.length) * 5;
          trail.lineStyle(width, tint, alpha);
          trail.lineBetween(trailPos[i-1].x, trailPos[i-1].y, trailPos[i].x, trailPos[i].y);
        }

        if (projectile.x > GAME_CONFIG.WIDTH) {
          projectile.destroy();
          glow.destroy();
          trail.destroy();
          updateEvent.destroy();
          return;
        }

        // 충돌 체크
        const targets = this.callbacks.findTargetsInLane(lane);
        for (const target of targets) {
          if (hitTargets.has(target)) continue;
          if (target.active === false) continue;

          const dist = Phaser.Math.Distance.Between(projectile.x, projectile.y, target.x, target.y);
          if (dist < 30) {
            hitTargets.add(target);
            pierceCount++;

            // 관통 피격 이펙트
            this.showPierceHitEffect(target.x, target.y, tint, pierceCount);
            this.callbacks.onHit(target, currentDamage, isCrit);

            remainingPierces--;
            currentDamage = Math.floor(currentDamage * (1 - damageDecay));

            // 화면 흔들림 (관통할 때마다)
            this.scene.cameras.main.shake(40, 0.004);

            if (remainingPierces <= 0) {
              projectile.destroy();
              glow.destroy();
              trail.destroy();
              updateEvent.destroy();
              hasExpired = true;
              return;
            }
          }
        }
      },
    });

    // 타임아웃
    this.scene.time.delayedCall(3000, () => {
      if (!hasExpired && projectile.active) {
        projectile.destroy();
        glow.destroy();
        trail.destroy();
        updateEvent.destroy();
      }
    });
  }

  /**
   * 관통 피격 이펙트
   */
  private showPierceHitEffect(x: number, y: number, tint: number, hitCount: number): void {
    // 기본 이펙트
    this.effectSystem.showPierceImpact(x, y);

    // 관통 횟수에 따라 이펙트 강화
    const scale = 1 + hitCount * 0.15;

    // 추가 링 이펙트
    const ring = this.scene.add.graphics();
    ring.setDepth(25);
    ring.lineStyle(3, tint, 0.8);
    ring.strokeCircle(x, y, 10);

    this.scene.tweens.add({
      targets: ring,
      alpha: 0,
      duration: 200,
      onUpdate: () => {
        const progress = ring.alpha;
        ring.clear();
        ring.lineStyle(3 * progress, tint, progress * 0.8);
        ring.strokeCircle(x, y, 10 + (1 - progress) * 40 * scale);
      },
      onComplete: () => ring.destroy(),
    });
  }

  // ==========================================
  // 폭발 투사체 - 강화
  // ==========================================

  fireExplosive(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    baseDamage: number,
    effect: AugmentEffect,
    isCrit: boolean
  ): void {
    if (effect.type !== 'projectile_explosive') return;

    const radius = effect.radius;
    const splashRatio = effect.splashRatio;

    // 발사 플래시
    this.showMuzzleFlash(fromX, fromY, 0xff6600);

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(1.1);
    projectile.setTint(0xff6600);

    // 화염 오라
    const glow = this.scene.add.graphics();
    glow.setDepth(19);

    // 화염 트레일
    const trail = this.scene.add.graphics();
    trail.setDepth(18);
    const trailPos: { x: number; y: number }[] = [];

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          glow.destroy();
          trail.destroy();
          return;
        }

        const targetX = target.active !== false ? target.x : projectile.x + 100;
        const targetY = target.active !== false ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        // 트레일 업데이트
        trailPos.push({ x: projectile.x, y: projectile.y });
        if (trailPos.length > 10) trailPos.shift();

        // 화염 발광 (맥동, 색상 변화)
        const pulse = 1 + Math.sin(this.scene.time.now * 0.03) * 0.3;
        const colorShift = Math.sin(this.scene.time.now * 0.02);
        const color = colorShift > 0 ? 0xff6600 : 0xff4400;
        this.updateGlow(glow, projectile.x, projectile.y, 20 * pulse, color, 0.5);

        // 화염 트레일 그리기
        trail.clear();
        for (let i = 1; i < trailPos.length; i++) {
          const alpha = (i / trailPos.length) * 0.7;
          const width = (i / trailPos.length) * 8;
          const trailColor = i % 2 === 0 ? 0xff6600 : 0xff8800;
          trail.lineStyle(width, trailColor, alpha);
          trail.lineBetween(trailPos[i-1].x, trailPos[i-1].y, trailPos[i].x, trailPos[i].y);
        }

        // 비행 중 파티클
        if (Math.random() < 0.3) {
          this.showFireParticle(projectile.x, projectile.y);
        }

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();
          glow.destroy();
          trail.destroy();

          // === 대폭발 이펙트 ===
          this.showMassiveExplosion(hitX, hitY, radius);

          // 범위 내 타겟에 피해
          const targets = this.callbacks.findTargetsInRadius(hitX, hitY, radius);
          for (const t of targets) {
            const isCenterHit = t === target;
            const finalDamage = isCenterHit ? baseDamage : Math.floor(baseDamage * splashRatio);
            this.callbacks.onHit(t, finalDamage, isCrit && isCenterHit);
          }

          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    // 타임아웃
    this.scene.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        projectile.destroy();
        glow.destroy();
        trail.destroy();
        updateEvent.destroy();
      }
    });
  }

  /**
   * 화염 파티클 (비행 중)
   */
  private showFireParticle(x: number, y: number): void {
    const particle = this.scene.add.graphics();
    particle.setDepth(17);
    particle.fillStyle(Math.random() > 0.5 ? 0xff6600 : 0xff8800, 0.8);
    particle.fillCircle(0, 0, 3 + Math.random() * 3);
    particle.x = x + (Math.random() - 0.5) * 10;
    particle.y = y + (Math.random() - 0.5) * 10;

    this.scene.tweens.add({
      targets: particle,
      y: particle.y - 20,
      alpha: 0,
      scaleX: 0.3,
      scaleY: 0.3,
      duration: 300,
      onComplete: () => particle.destroy(),
    });
  }

  /**
   * 대폭발 이펙트
   */
  private showMassiveExplosion(x: number, y: number, radius: number): void {
    // 화면 어둡게
    this.flashScreen(0xff6600, 0.3, 100);

    // 강한 화면 흔들림
    this.scene.cameras.main.shake(200, 0.02);

    // 기본 폭발
    this.effectSystem.showExplosion(x, y, radius, { scale: 1.5 });

    // 다중 충격파
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 50, () => {
        this.showShockwave(x, y, 0xff6600);
      });
    }

    // 파편
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      this.scene.time.delayedCall(i * 15, () => {
        this.showDebris(x, y, angle, radius);
      });
    }
  }

  /**
   * 파편 효과
   */
  private showDebris(x: number, y: number, angle: number, distance: number): void {
    const debris = this.scene.add.graphics();
    debris.setDepth(24);
    debris.fillStyle(0xff8800, 1);
    debris.fillRect(-3, -3, 6, 6);
    debris.x = x;
    debris.y = y;

    const endX = x + Math.cos(angle) * distance * 0.8;
    const endY = y + Math.sin(angle) * distance * 0.8;

    this.scene.tweens.add({
      targets: debris,
      x: endX,
      y: endY,
      alpha: 0,
      rotation: Math.random() * Math.PI * 4,
      duration: 400,
      ease: 'Power2',
      onComplete: () => debris.destroy(),
    });
  }

  /**
   * 화면 플래시
   */
  private flashScreen(color: number, alpha: number, duration: number): void {
    const flash = this.scene.add.graphics();
    flash.setDepth(1000);
    flash.fillStyle(color, alpha);
    flash.fillRect(0, 0, GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration,
      onComplete: () => flash.destroy(),
    });
  }

  // ==========================================
  // 분열 투사체 - 강화
  // ==========================================

  fireSplit(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    baseDamage: number,
    effect: AugmentEffect,
    isCrit: boolean
  ): void {
    if (effect.type !== 'projectile_split') return;

    const splitCount = effect.splitCount;
    const splitRatio = effect.splitRatio;

    // 보라색 발사 플래시
    this.showMuzzleFlash(fromX, fromY, 0xcc66ff);

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow_purple');
    projectile.setDepth(20);
    projectile.setScale(1.0);

    // 마법 오라
    const glow = this.scene.add.graphics();
    glow.setDepth(19);

    // 나선형 트레일
    const trail = this.scene.add.graphics();
    trail.setDepth(18);
    const trailPos: { x: number; y: number; angle: number }[] = [];
    let spiralAngle = 0;

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          glow.destroy();
          trail.destroy();
          return;
        }

        const targetX = target.active !== false ? target.x : projectile.x + 100;
        const targetY = target.active !== false ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        // 나선형 트레일
        spiralAngle += 0.3;
        trailPos.push({
          x: projectile.x + Math.cos(spiralAngle) * 8,
          y: projectile.y + Math.sin(spiralAngle) * 8,
          angle: spiralAngle
        });
        if (trailPos.length > 12) trailPos.shift();

        // 마법 발광 (색상 변화)
        const hueShift = Math.sin(this.scene.time.now * 0.01) * 0.5 + 0.5;
        const color = Phaser.Display.Color.HSVToRGB(0.75 + hueShift * 0.15, 0.8, 1).color;
        this.updateGlow(glow, projectile.x, projectile.y, 16, color, 0.5);

        // 나선 트레일 그리기
        trail.clear();
        for (let i = 1; i < trailPos.length; i++) {
          const alpha = (i / trailPos.length) * 0.6;
          const width = (i / trailPos.length) * 4;
          trail.lineStyle(width, 0xcc66ff, alpha);
          trail.lineBetween(trailPos[i-1].x, trailPos[i-1].y, trailPos[i].x, trailPos[i].y);
        }

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();
          glow.destroy();
          trail.destroy();

          // 주 타겟 피해
          if (target.active !== false) {
            this.effectSystem.showImpact(target.x, target.y, { scale: 1.2, tint: 0xcc66ff });
            this.callbacks.onHit(target, baseDamage, isCrit);
          }

          // 분열 투사체 생성 (강화)
          this.createEnhancedSplitProjectiles(hitX, hitY, baseDamage, splitCount, splitRatio);

          return;
        }

        const vx = (dx / dist) * speed * (16 / 1000);
        const vy = (dy / dist) * speed * (16 / 1000);
        projectile.x += vx;
        projectile.y += vy;
      },
    });

    // 타임아웃
    this.scene.time.delayedCall(3000, () => {
      if (!hasHit && projectile.active) {
        projectile.destroy();
        glow.destroy();
        trail.destroy();
        updateEvent.destroy();
      }
    });
  }

  /**
   * 강화된 분열 투사체 생성
   */
  private createEnhancedSplitProjectiles(
    x: number,
    y: number,
    baseDamage: number,
    count: number,
    ratio: number
  ): void {
    const splitDamage = Math.floor(baseDamage * ratio);

    // 분열 이펙트
    this.effectSystem.showSplit(x, y, count);

    // 화면 흔들림
    this.scene.cameras.main.shake(60, 0.006);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;

      this.scene.time.delayedCall(i * 30, () => {
        const proj = this.scene.add.sprite(x, y, 'arrow');
        proj.setDepth(20);
        proj.setScale(0.7);
        proj.setTint(0xee88ff);
        proj.setRotation(angle);

        // 각 분열탄에 발광 효과
        const glow = this.scene.add.graphics();
        glow.setDepth(19);

        const endX = x + Math.cos(angle) * 150;
        const endY = y + Math.sin(angle) * 150;

        const hitTargets = new Set<ProjectileTarget>();
        const duration = 250;
        const startTime = this.scene.time.now;

        const updateEvent = this.scene.time.addEvent({
          delay: 16,
          loop: true,
          callback: () => {
            const progress = (this.scene.time.now - startTime) / duration;

            if (progress >= 1 || !proj.active) {
              updateEvent.destroy();
              if (proj.active) proj.destroy();
              glow.destroy();
              return;
            }

            const t = Phaser.Math.Easing.Quadratic.Out(progress);
            proj.x = x + (endX - x) * t;
            proj.y = y + (endY - y) * t;

            // 발광
            const fadeAlpha = 0.5 * (1 - progress);
            this.updateGlow(glow, proj.x, proj.y, 10 * (1 - progress * 0.5), 0xcc66ff, fadeAlpha);

            // 충돌 체크
            const targets = this.callbacks.findTargetsInRadius(proj.x, proj.y, 25);
            for (const target of targets) {
              if (hitTargets.has(target)) continue;
              hitTargets.add(target);

              this.effectSystem.showImpact(target.x, target.y, { scale: 0.8, tint: 0xcc66ff });
              this.callbacks.onHit(target, splitDamage, false);
              proj.destroy();
              glow.destroy();
              updateEvent.destroy();
              return;
            }
          },
        });
      });
    }
  }

  // ==========================================
  // 증강에 따른 투사체 발사
  // ==========================================

  fireWithAugment(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    lane: Lane,
    baseDamage: number,
    isCrit: boolean
  ): boolean {
    const augment = this.combatSystem.getProjectileAugment();

    if (!augment) {
      return false;
    }

    const effect = augment.effect;

    switch (effect.type) {
      case 'projectile_multi':
        this.fireMulti(fromX, fromY, target, baseDamage, effect, isCrit);
        return true;
      case 'projectile_pierce':
        this.firePiercing(fromX, fromY, lane, baseDamage, effect, isCrit);
        return true;
      case 'projectile_explosive':
        this.fireExplosive(fromX, fromY, target, baseDamage, effect, isCrit);
        return true;
      case 'projectile_split':
        this.fireSplit(fromX, fromY, target, baseDamage, effect, isCrit);
        return true;
      default:
        return false;
    }
  }

  reset(): void {
    this.projectileIdCounter = 0;
  }
}
