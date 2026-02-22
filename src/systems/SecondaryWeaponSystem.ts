// SecondaryWeaponSystem - 보조 무기 관리
// 드론, 분신, 포탑, 궤도 검 등

import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { EffectSystem } from './EffectSystem';
import type { AugmentEffect } from '../types/GameTypes';

export interface SecondaryTarget {
  x: number;
  y: number;
  active?: boolean;
  hp?: number;
  maxHp?: number;
  name?: string;
}

export interface SecondaryWeaponCallbacks {
  onHit: (target: SecondaryTarget, damage: number, isCrit: boolean) => void;
  findNearestEnemy: () => SecondaryTarget | null;
  findNearestEnemyInLane: () => SecondaryTarget | null;
  findEnemiesInRange: (x: number, y: number, range: number) => SecondaryTarget[];
}

interface DroneData {
  sprite: Phaser.GameObjects.Sprite;
  lastAttackTime: number;
  damage: number;
  interval: number;
}

interface TurretData {
  lastFireTime: number;
  damage: number;
  interval: number;
  knockback?: boolean;
}

interface BladeData {
  sprite: Phaser.GameObjects.Sprite;
  damage: number;
  range: number;
  lastAttackTime: number;
  interval: number;
}

/**
 * SecondaryWeaponSystem - 보조 무기 관리
 */
export class SecondaryWeaponSystem {
  private scene: Phaser.Scene;
  private effectSystem: EffectSystem;
  private callbacks: SecondaryWeaponCallbacks;

  // 보조 무기 데이터
  private attackDrones: DroneData[] = [];
  private mirrorHero?: Phaser.GameObjects.Sprite;
  private gateTurret?: TurretData;
  private gateMeleeBlades: BladeData[] = [];
  private orbitalBlades: Phaser.GameObjects.Sprite[] = [];
  private orbitalAngle: number = 0;

  // 영웅 참조 (위치 추적용)
  private heroRef?: Phaser.GameObjects.Sprite;
  private wallX: number = 50;

  constructor(
    scene: Phaser.Scene,
    effectSystem: EffectSystem,
    callbacks: SecondaryWeaponCallbacks
  ) {
    this.scene = scene;
    this.effectSystem = effectSystem;
    this.callbacks = callbacks;
  }

  /**
   * Scene 교체
   */
  setScene(scene: Phaser.Scene): void {
    this.scene = scene;
  }

  /**
   * 영웅 참조 설정
   */
  setHeroRef(hero: Phaser.GameObjects.Sprite): void {
    this.heroRef = hero;
  }

  /**
   * 벽 위치 설정
   */
  setWallX(x: number): void {
    this.wallX = x;
  }

  /**
   * 드론 초기화
   */
  setupDrones(): void {
    if (this.attackDrones.length > 0) return;

    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'secondary_drone') {
        const effect = augment.effect;
        const damage = effect.damage;

        for (let i = 0; i < effect.count; i++) {
          const offsetY = (i - (effect.count - 1) / 2) * 40;
          const drone = this.scene.add.sprite(
            (this.heroRef?.x ?? 100) - 30,
            (this.heroRef?.y ?? GAME_CONFIG.HEIGHT / 2) + offsetY,
            'drone'
          );

          if (!this.scene.textures.exists('drone')) {
            drone.setTexture('spark_0');
            drone.setTint(0x00ff88);
          }

          drone.setScale(0.5);
          drone.setDepth(9);
          drone.setAlpha(0.9);

          this.attackDrones.push({
            sprite: drone,
            lastAttackTime: 0,
            damage,
            interval: effect.interval,
          });
        }
        break;
      }
    }
  }

  /**
   * 드론 업데이트
   */
  updateDrones(time: number): void {
    if (this.attackDrones.length === 0 || !this.heroRef) return;

    for (let i = 0; i < this.attackDrones.length; i++) {
      const drone = this.attackDrones[i];
      if (!drone.sprite.active) continue;

      // 영웅 따라다니기
      const offsetY = (i - (this.attackDrones.length - 1) / 2) * 40;
      drone.sprite.x = this.heroRef.x - 30;
      drone.sprite.y = this.heroRef.y + offsetY;

      // 드론 공격
      if (time - drone.lastAttackTime >= drone.interval) {
        const target = this.callbacks.findNearestEnemy();
        if (target && target.active !== false) {
          drone.lastAttackTime = time;
          this.fireDroneProjectile(drone, target);
        }
      }
    }
  }

  /**
   * 드론 투사체 발사
   */
  private fireDroneProjectile(drone: DroneData, target: SecondaryTarget): void {
    const projectile = this.scene.add.sprite(drone.sprite.x, drone.sprite.y, 'spark_0');
    projectile.setDepth(20);
    projectile.setScale(0.4);
    projectile.setTint(0x00ff88);

    this.scene.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 200,
      ease: 'Linear',
      onComplete: () => {
        projectile.destroy();
        if (target.active !== false) {
          this.effectSystem.showImpact(target.x, target.y);
          this.callbacks.onHit(target, drone.damage, false);
        }
      },
    });
  }

  /**
   * 분신 초기화
   */
  setupMirrorHero(): void {
    if (this.mirrorHero) return;

    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'secondary_mirror') {
        this.mirrorHero = this.scene.add.sprite(
          (this.heroRef?.x ?? 100) - 40,
          this.heroRef?.y ?? GAME_CONFIG.HEIGHT / 2,
          'hero_idle'
        );
        this.mirrorHero.setScale(0.35);
        this.mirrorHero.setAlpha(0.6);
        this.mirrorHero.setTint(0x8888ff);
        this.mirrorHero.setDepth(9);

        if (this.scene.anims.exists('hero_idle')) {
          this.mirrorHero.play('hero_idle');
        }
        break;
      }
    }
  }

  /**
   * 분신 업데이트
   */
  updateMirrorHero(
    time: number,
    fireCallback: (fromX: number, fromY: number, target: SecondaryTarget, damage: number, isCrit: boolean) => void
  ): void {
    if (!this.mirrorHero || !this.heroRef) return;

    const mirrorAugment = this.getAugmentByType('secondary_mirror');
    if (!mirrorAugment || mirrorAugment.effect.type !== 'secondary_mirror') return;

    const effect = mirrorAugment.effect;
    const hero = gameState.getHero();

    // 영웅 따라다니기
    this.mirrorHero.y = this.heroRef.y;

    // 분신 공격
    const mirrorAttackInterval = 1000 / (hero.atkSpeed * effect.atkSpeedRatio);
    const lastMirrorAttack = (this.mirrorHero.getData('lastAttack') as number) || 0;

    if (time - lastMirrorAttack >= mirrorAttackInterval) {
      this.mirrorHero.setData('lastAttack', time);

      const target = this.callbacks.findNearestEnemyInLane();
      if (target) {
        const damage = Math.floor(hero.atk * effect.damageRatio);
        fireCallback(this.mirrorHero.x, this.mirrorHero.y, target, damage, false);
      }
    }
  }

  /**
   * 분신 위치 반환
   */
  getMirrorPosition(): { x: number; y: number } | null {
    if (!this.mirrorHero) return null;
    return { x: this.mirrorHero.x, y: this.mirrorHero.y };
  }

  /**
   * 포탑 초기화
   */
  setupTurret(): void {
    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'gate_turret') {
        const effect = augment.effect;
        this.gateTurret = {
          lastFireTime: 0,
          damage: effect.damage,
          interval: effect.interval,
          knockback: effect.knockback,
        };
        break;
      }
    }
  }

  /**
   * 포탑 업데이트
   */
  updateTurret(
    time: number,
    targets: SecondaryTarget[],
    applyKnockback?: (target: SecondaryTarget) => void
  ): void {
    if (!this.gateTurret) return;

    if (time - this.gateTurret.lastFireTime >= this.gateTurret.interval) {
      // 가장 가까운 적 찾기
      let nearest: SecondaryTarget | null = null;
      let minDist = Infinity;

      for (const target of targets) {
        if (target.active === false) continue;
        const dist = target.x - this.wallX;
        if (dist < minDist) {
          minDist = dist;
          nearest = target;
        }
      }

      if (nearest) {
        this.gateTurret.lastFireTime = time;
        this.fireTurretProjectile(nearest, applyKnockback);
      }
    }
  }

  /**
   * 포탑 투사체 발사
   */
  private fireTurretProjectile(
    target: SecondaryTarget,
    applyKnockback?: (target: SecondaryTarget) => void
  ): void {
    if (!this.gateTurret) return;

    const startX = this.wallX + 20;
    const startY = target.y;

    const projectile = this.scene.add.sprite(startX, startY, 'arrow');
    projectile.setDepth(20);
    projectile.setScale(0.8);
    projectile.setTint(0xff8800);
    projectile.setRotation(0);

    this.scene.tweens.add({
      targets: projectile,
      x: target.x,
      y: target.y,
      duration: 150,
      ease: 'Linear',
      onComplete: () => {
        projectile.destroy();

        if (target.active !== false && this.gateTurret) {
          this.effectSystem.showImpact(target.x, target.y);
          this.callbacks.onHit(target, this.gateTurret.damage, false);

          if (this.gateTurret.knockback && applyKnockback) {
            applyKnockback(target);
          }
        }
      },
    });
  }

  /**
   * 궤도 검 초기화
   */
  setupOrbitalBlades(): void {
    if (this.orbitalBlades.length > 0) return;

    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'secondary_orbital') {
        const effect = augment.effect;
        const count = effect.count;

        for (let i = 0; i < count; i++) {
          const blade = this.scene.add.sprite(0, 0, 'sword');

          if (!this.scene.textures.exists('sword')) {
            blade.setTexture('arrow');
            blade.setTint(0xffcc00);
          }

          blade.setScale(0.6);
          blade.setDepth(12);
          blade.setAlpha(0.9);

          this.orbitalBlades.push(blade);
        }
        break;
      }
    }
  }

  /**
   * 궤도 검 업데이트
   */
  updateOrbitalBlades(time: number, delta: number): void {
    if (this.orbitalBlades.length === 0 || !this.heroRef) return;

    const augment = this.getAugmentByType('secondary_orbital');
    if (!augment || augment.effect.type !== 'secondary_orbital') return;

    const effect = augment.effect;
    const radius = effect.radius;
    const rotationSpeed = 2; // 기본 회전 속도
    const damage = effect.damage;

    // 회전
    this.orbitalAngle += rotationSpeed * (delta / 1000);

    const centerX = this.heroRef.x;
    const centerY = this.heroRef.y;
    const bladeCount = this.orbitalBlades.length;

    for (let i = 0; i < bladeCount; i++) {
      const blade = this.orbitalBlades[i];
      const angle = this.orbitalAngle + (i / bladeCount) * Math.PI * 2;

      blade.x = centerX + Math.cos(angle) * radius;
      blade.y = centerY + Math.sin(angle) * radius;
      blade.setRotation(angle + Math.PI / 2);

      // 충돌 체크
      const targets = this.callbacks.findEnemiesInRange(blade.x, blade.y, 30);
      for (const target of targets) {
        const lastHitTime = blade.getData(`lastHit_${target.name}`) as number || 0;
        if (time - lastHitTime > 500) {
          blade.setData(`lastHit_${target.name}`, time);
          this.effectSystem.showSlash({ x: blade.x, y: blade.y }, { x: target.x, y: target.y });
          this.callbacks.onHit(target, damage, false);
        }
      }
    }
  }

  /**
   * 근접 검 초기화 (secondary_melee 증강 사용)
   */
  setupMeleeBlades(): void {
    if (this.gateMeleeBlades.length > 0) return;

    const augments = gameState.getAugments();
    for (const augment of augments) {
      if (augment.effect.type === 'secondary_melee') {
        const effect = augment.effect;
        const damage = effect.damage;

        // 벽 앞에 검 배치
        const bladeY = [
          GAME_CONFIG.HEIGHT * 0.35,
          GAME_CONFIG.HEIGHT * 0.5,
          GAME_CONFIG.HEIGHT * 0.65,
        ];

        const bladeCount = Math.min(effect.count, 3);
        for (let i = 0; i < bladeCount; i++) {
          const blade = this.scene.add.sprite(this.wallX + 30, bladeY[i], 'sword');

          if (!this.scene.textures.exists('sword')) {
            blade.setTexture('arrow');
            blade.setTint(0xaaaaff);
          }

          blade.setScale(0.7);
          blade.setDepth(11);
          blade.setRotation(0);

          this.gateMeleeBlades.push({
            sprite: blade,
            damage,
            range: effect.range,
            lastAttackTime: 0,
            interval: effect.interval || 500,
          });
        }
        break;
      }
    }
  }

  /**
   * 근접 검 업데이트
   */
  updateMeleeBlades(time: number): void {
    for (const blade of this.gateMeleeBlades) {
      if (!blade.sprite.active) continue;

      if (time - blade.lastAttackTime >= blade.interval) {
        const targets = this.callbacks.findEnemiesInRange(
          blade.sprite.x,
          blade.sprite.y,
          blade.range
        );

        if (targets.length > 0) {
          blade.lastAttackTime = time;

          // 검 휘두르기 애니메이션
          this.scene.tweens.add({
            targets: blade.sprite,
            rotation: Math.PI,
            duration: 150,
            yoyo: true,
            ease: 'Power2',
          });

          // 피해 적용
          for (const target of targets) {
            const bladePos = { x: blade.sprite.x, y: blade.sprite.y };
            const targetPos = { x: target.x, y: target.y };
            this.effectSystem.showSlash(bladePos, targetPos);
            this.callbacks.onHit(target, blade.damage, false);
          }
        }
      }
    }
  }

  /**
   * 특정 타입의 증강 가져오기
   */
  private getAugmentByType(type: string): { effect: AugmentEffect } | null {
    const augments = gameState.getAugments();
    const augment = augments.find(a => a.effect.type === type);
    return augment ? { effect: augment.effect } : null;
  }

  /**
   * 모든 보조 무기 업데이트
   */
  updateAll(
    time: number,
    delta: number,
    targets: SecondaryTarget[],
    fireCallback: (fromX: number, fromY: number, target: SecondaryTarget, damage: number, isCrit: boolean) => void,
    applyKnockback?: (target: SecondaryTarget) => void
  ): void {
    this.updateDrones(time);
    this.updateMirrorHero(time, fireCallback);
    this.updateTurret(time, targets, applyKnockback);
    this.updateOrbitalBlades(time, delta);
    this.updateMeleeBlades(time);
  }

  /**
   * 모든 보조 무기 초기화
   */
  setupAll(): void {
    this.setupDrones();
    this.setupMirrorHero();
    this.setupTurret();
    this.setupOrbitalBlades();
    this.setupMeleeBlades();
  }

  /**
   * 상태 초기화
   */
  reset(): void {
    // 드론 정리
    for (const drone of this.attackDrones) {
      drone.sprite.destroy();
    }
    this.attackDrones = [];

    // 분신 정리
    if (this.mirrorHero) {
      this.mirrorHero.destroy();
      this.mirrorHero = undefined;
    }

    // 포탑 정리
    this.gateTurret = undefined;

    // 궤도 검 정리
    for (const blade of this.orbitalBlades) {
      blade.destroy();
    }
    this.orbitalBlades = [];
    this.orbitalAngle = 0;

    // 근접 검 정리
    for (const blade of this.gateMeleeBlades) {
      blade.sprite.destroy();
    }
    this.gateMeleeBlades = [];
  }

  /**
   * 분신 존재 여부
   */
  hasMirrorHero(): boolean {
    return !!this.mirrorHero;
  }

  /**
   * 드론 수
   */
  getDroneCount(): number {
    return this.attackDrones.length;
  }

  /**
   * 궤도 검 수
   */
  getOrbitalBladeCount(): number {
    return this.orbitalBlades.length;
  }
}
