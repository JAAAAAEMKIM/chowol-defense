// ProjectileSystem - 모든 투사체 생성 및 관리
// 기본, 다중, 관통, 폭발, 분열 투사체 처리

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
 * ProjectileSystem - 투사체 생성 및 관리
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

  /**
   * Scene 교체
   */
  setScene(scene: Phaser.Scene): void {
    this.scene = scene;
  }

  /**
   * 기본 투사체 발사 (추적)
   */
  fireBasic(
    fromX: number,
    fromY: number,
    target: ProjectileTarget,
    damage: number,
    isCrit: boolean,
    options: { tint?: number; scale?: number; alpha?: number } = {}
  ): void {
    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setScale(options.scale || 0.8);
    projectile.setDepth(8);
    if (options.alpha) projectile.setAlpha(options.alpha);
    if (options.tint) projectile.setTint(options.tint);

    const angle = Phaser.Math.Angle.Between(fromX, fromY, target.x, target.y);
    projectile.setRotation(angle);

    this.scene.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 300,
      ease: 'Linear',
      onComplete: () => {
        this.effectSystem.showImpact(target.x, target.y);
        projectile.destroy();
        this.callbacks.onHit(target, damage, isCrit);
      },
    });
  }

  /**
   * 다중 사격 (부채꼴)
   */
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

    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const radians = (angleOffset * Math.PI) / 180;

      this.scene.time.delayedCall(i * 50, () => {
        const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
        projectile.setScale(0.7);
        projectile.setDepth(8);

        // 부채꼴 방향으로 오프셋
        const baseAngle = Phaser.Math.Angle.Between(fromX, fromY, target.x, target.y);
        const finalAngle = baseAngle + radians;
        projectile.setRotation(finalAngle);

        // 오프셋된 목표 위치
        const distance = Phaser.Math.Distance.Between(fromX, fromY, target.x, target.y);
        const targetX = fromX + Math.cos(finalAngle) * distance;
        const targetY = fromY + Math.sin(finalAngle) * distance;

        this.scene.tweens.add({
          targets: projectile,
          x: targetX,
          y: targetY,
          duration: 300,
          ease: 'Linear',
          onComplete: () => {
            this.effectSystem.showImpact(targetX, targetY);
            projectile.destroy();

            // 실제 타겟에 가까우면 피해
            const dist = Phaser.Math.Distance.Between(targetX, targetY, target.x, target.y);
            if (dist < 50 && target.active !== false) {
              this.callbacks.onHit(target, adjustedDamage, isCrit);
            }
          },
        });
      });
    }
  }

  /**
   * 관통 투사체
   */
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

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.8);
    projectile.setTint(options.tint || 0x00ffff);
    projectile.setData('id', projectileId);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasExpired = false;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasExpired || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        projectile.x += speed * (16 / 1000);

        if (projectile.x > GAME_CONFIG.WIDTH) {
          projectile.destroy();
          updateEvent.destroy();
          return;
        }

        // 충돌 체크
        const targets = this.callbacks.findTargetsInLane(lane);
        for (const target of targets) {
          if (hitTargets.has(target)) continue;
          if (target.active === false) continue;

          const dist = Phaser.Math.Distance.Between(projectile.x, projectile.y, target.x, target.y);
          if (dist < 25) {
            hitTargets.add(target);

            // 피격 이펙트
            this.effectSystem.showPierceImpact(target.x, target.y);
            this.callbacks.onHit(target, currentDamage, isCrit);

            remainingPierces--;
            currentDamage = Math.floor(currentDamage * (1 - damageDecay));

            if (remainingPierces <= 0) {
              projectile.destroy();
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
        updateEvent.destroy();
      }
    });
  }

  /**
   * 폭발 투사체
   */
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

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.9);
    projectile.setTint(0xff6600);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active !== false ? target.x : projectile.x + 100;
        const targetY = target.active !== false ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();

          // 폭발 이펙트
          this.effectSystem.showExplosion(hitX, hitY, radius);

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
        updateEvent.destroy();
      }
    });
  }

  /**
   * 분열 투사체
   */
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

    const projectile = this.scene.add.sprite(fromX, fromY, 'arrow_purple');
    projectile.setDepth(20);
    projectile.setScale(1.0);

    const speed = PROJECTILE_CONFIG.SPEED;
    let hasHit = false;

    const updateEvent = this.scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (hasHit || !projectile.active) {
          updateEvent.destroy();
          return;
        }

        const targetX = target.active !== false ? target.x : projectile.x + 100;
        const targetY = target.active !== false ? target.y : projectile.y;

        const dx = targetX - projectile.x;
        const dy = targetY - projectile.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        projectile.setRotation(Math.atan2(dy, dx));

        if (dist < 20) {
          hasHit = true;
          updateEvent.destroy();

          const hitX = projectile.x;
          const hitY = projectile.y;
          projectile.destroy();

          // 주 타겟 피해
          if (target.active !== false) {
            this.effectSystem.showImpact(target.x, target.y);
            this.callbacks.onHit(target, baseDamage, isCrit);
          }

          // 분열 투사체 생성
          this.createSplitProjectiles(hitX, hitY, baseDamage, splitCount, splitRatio);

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
        updateEvent.destroy();
      }
    });
  }

  /**
   * 분열 투사체 생성 (내부)
   */
  private createSplitProjectiles(
    x: number,
    y: number,
    baseDamage: number,
    count: number,
    ratio: number
  ): void {
    const splitDamage = Math.floor(baseDamage * ratio);

    // 분열 이펙트
    this.effectSystem.showSplit(x, y, count);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;

      const proj = this.scene.add.sprite(x, y, 'arrow');
      proj.setDepth(20);
      proj.setScale(0.6);
      proj.setTint(0xcc66ff);
      proj.setRotation(angle);

      const endX = x + Math.cos(angle) * 150;
      const endY = y + Math.sin(angle) * 150;

      const hitTargets = new Set<ProjectileTarget>();

      this.scene.tweens.add({
        targets: proj,
        x: endX,
        y: endY,
        duration: 200,
        ease: 'Linear',
        onUpdate: () => {
          // 충돌 체크
          const targets = this.callbacks.findTargetsInRadius(proj.x, proj.y, 25);
          for (const target of targets) {
            if (hitTargets.has(target)) continue;
            hitTargets.add(target);

            this.effectSystem.showImpact(target.x, target.y);
            this.callbacks.onHit(target, splitDamage, false);
            proj.destroy();
          }
        },
        onComplete: () => {
          if (proj.active) proj.destroy();
        },
      });
    }
  }

  /**
   * 증강에 따른 투사체 발사 (자동 선택)
   */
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
      return false; // 투사체 증강 없음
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

  /**
   * 상태 초기화
   */
  reset(): void {
    this.projectileIdCounter = 0;
  }
}
