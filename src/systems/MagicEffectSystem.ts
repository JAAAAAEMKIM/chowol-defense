// MagicEffectSystem - 마법 효과 관리
// 연쇄 번개, 화상, 유성우 등

import Phaser from 'phaser';
import { GAME_CONFIG, LANES, LANE_ORDER } from '../config/Constants';
import { gameState } from '../managers/GameStateManager';
import { EffectSystem } from './EffectSystem';
import type { Lane } from '../types/GameTypes';

export interface MagicTarget {
  x: number;
  y: number;
  active?: boolean;
  hp?: number;
  name?: string;
  // 화상 효과용
  burnEffect?: { endTime: number; dps: number; spreadable: boolean };
  isElite?: boolean;
  // 슬로우 효과용
  isSlowed?: boolean;
  slowEndTime?: number;
  speed?: number;
  baseSpeed?: number;
  // 동결 효과용
  isFrozen?: boolean;
  freezeEndTime?: number;
}

export interface MagicEffectCallbacks {
  onHit: (target: MagicTarget, damage: number, isCrit: boolean) => void;
  onKill: (target: MagicTarget) => void;
  findNearestUnchained: (source: MagicTarget, chained: Set<string>, maxDist: number) => MagicTarget | null;
  findEnemiesInRange: (x: number, y: number, range: number) => MagicTarget[];
  getAllEnemies: () => MagicTarget[];
  applyTint: (target: MagicTarget, color: number) => void;
  clearTint: (target: MagicTarget) => void;
  applySlow?: (target: MagicTarget, slowRatio: number, duration: number) => void;
  applyFreeze?: (target: MagicTarget, duration: number) => void;
  getHeroPosition?: () => { x: number; y: number };
}

/**
 * MagicEffectSystem - 마법 효과 관리
 */
export class MagicEffectSystem {
  private scene: Phaser.Scene;
  private effectSystem: EffectSystem;
  private callbacks: MagicEffectCallbacks;

  // 유성우 타이머
  private lastMeteorTime: number = 0;

  // 문 위치
  private wallX: number = 50;

  constructor(
    scene: Phaser.Scene,
    effectSystem: EffectSystem,
    callbacks: MagicEffectCallbacks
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
   * 벽 위치 설정
   */
  setWallX(x: number): void {
    this.wallX = x;
  }

  /**
   * 연쇄 번개 적용
   */
  applyChainLightning(
    source: MagicTarget,
    damage: number,
    chainCount: number,
    chainRatio: number
  ): void {
    const chained = new Set<string>([source.name || `${source.x}_${source.y}`]);
    let current = source;
    let currentDamage = damage;

    for (let i = 0; i < chainCount; i++) {
      const next = this.callbacks.findNearestUnchained(current, chained, 150);
      if (!next) break;

      const nextKey = next.name || `${next.x}_${next.y}`;
      chained.add(nextKey);

      // 번개 이펙트
      this.effectSystem.showLightningArc(current, next);

      // 피해 적용
      currentDamage = Math.floor(currentDamage * chainRatio);
      this.callbacks.onHit(next, currentDamage, false);

      if (next.hp !== undefined && next.hp <= 0) {
        this.callbacks.onKill(next);
      }

      current = next;
    }
  }

  /**
   * 화상 효과 적용
   */
  applyBurnEffect(
    target: MagicTarget,
    duration: number,
    dps: number,
    spreadable: boolean
  ): void {
    target.burnEffect = {
      endTime: Date.now() + duration,
      dps,
      spreadable,
    };
    this.callbacks.applyTint(target, 0xff6600);
  }

  /**
   * 화상 효과 업데이트 (매 프레임 호출)
   */
  updateBurnEffects(delta: number): void {
    const currentTime = Date.now();
    const enemies = this.callbacks.getAllEnemies();

    for (const enemy of enemies) {
      if (enemy.active === false || !enemy.burnEffect) continue;

      if (currentTime > enemy.burnEffect.endTime) {
        // 화상 종료
        enemy.burnEffect = undefined;

        if (enemy.isElite) {
          this.callbacks.applyTint(enemy, 0xff0000); // ELITE_TINT
        } else {
          this.callbacks.clearTint(enemy);
        }
      } else {
        // 틱 피해
        const tickDamage = enemy.burnEffect.dps * (delta / 1000);

        if (enemy.hp !== undefined) {
          enemy.hp -= tickDamage;
        }

        // 화염 파티클 (간헐적)
        if (Math.random() < 0.1) {
          this.showBurnParticle(enemy);
        }

        // 전염 (spreadable)
        if (enemy.burnEffect.spreadable && Math.random() < 0.02) {
          this.spreadBurn(enemy);
        }

        if (enemy.hp !== undefined && enemy.hp <= 0) {
          this.callbacks.onKill(enemy);
        }
      }
    }
  }

  /**
   * 화염 파티클 표시
   */
  private showBurnParticle(enemy: MagicTarget): void {
    const fireKey = `fire_0${Math.floor(Math.random() * 3) + 1}`;
    const startX = enemy.x + (Math.random() - 0.5) * 20;
    const startY = enemy.y;

    if (this.scene.textures.exists(fireKey)) {
      const particle = this.scene.add.sprite(startX, startY, fireKey);
      particle.setScale(0.4);
      particle.setDepth(99);

      this.scene.tweens.add({
        targets: particle,
        y: startY - 30,
        alpha: 0,
        scaleX: 0.2,
        scaleY: 0.2,
        duration: 400,
        onComplete: () => particle.destroy(),
      });
    } else if (this.scene.textures.exists('spark')) {
      const particle = this.scene.add.sprite(startX, startY, 'spark');
      particle.setScale(0.3);
      particle.setTint(0xff6600);
      particle.setDepth(99);

      this.scene.tweens.add({
        targets: particle,
        y: startY - 30,
        alpha: 0,
        duration: 400,
        onComplete: () => particle.destroy(),
      });
    }
  }

  /**
   * 화상 전염
   */
  private spreadBurn(source: MagicTarget): void {
    if (!source.burnEffect) return;

    const enemies = this.callbacks.getAllEnemies();
    for (const enemy of enemies) {
      if (enemy.active === false || enemy === source || enemy.burnEffect) continue;

      const dist = Math.sqrt(Math.pow(source.x - enemy.x, 2) + Math.pow(source.y - enemy.y, 2));
      if (dist < 60) {
        this.applyBurnEffect(
          enemy,
          source.burnEffect.endTime - Date.now(),
          source.burnEffect.dps,
          false
        );
      }
    }
  }

  /**
   * 유성우 업데이트
   */
  updateMeteorShower(time: number): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'magic_periodic' && effect.effect === 'meteor') {
        const interval = effect.interval;

        if (time - this.lastMeteorTime >= interval) {
          this.lastMeteorTime = time;
          this.spawnMeteors(effect.damage);
        }
      }
    }
  }

  /**
   * 유성 생성
   */
  private spawnMeteors(damageMultiplier: number): void {
    const meteorCount = 5;
    const hero = gameState.getHero();
    const damage = Math.floor(hero.atk * damageMultiplier);

    for (let i = 0; i < meteorCount; i++) {
      this.scene.time.delayedCall(i * 200, () => {
        // 랜덤 위치에 유성 낙하
        const targetX = this.wallX + 100 + Math.random() * (GAME_CONFIG.WIDTH - this.wallX - 150);
        const laneIndex = Math.floor(Math.random() * 3);
        const lane = LANE_ORDER[laneIndex] as Lane;
        const targetY = LANES[lane].y;
        const startX = targetX - 100;
        const startY = -50;

        // 유성 스프라이트 (fire 사용)
        const fireKey = `fire_0${(i % 3) + 1}`;
        let meteor: Phaser.GameObjects.Sprite;
        if (this.scene.textures.exists(fireKey)) {
          meteor = this.scene.add.sprite(startX, startY, fireKey);
          meteor.setScale(1.5);
        } else {
          meteor = this.scene.add.sprite(startX, startY, 'spark_0');
          meteor.setScale(1.0);
          meteor.setTint(0xff6600);
        }
        meteor.setDepth(100);
        meteor.setRotation(Math.PI / 4);

        // 낙하 애니메이션
        this.scene.tweens.add({
          targets: meteor,
          x: targetX,
          y: targetY,
          duration: 400,
          ease: 'Power2',
          onComplete: () => {
            meteor.destroy();

            // 폭발 효과
            this.effectSystem.showMeteorExplosion(targetX, targetY, 60);

            // 범위 내 적에게 피해
            const targets = this.callbacks.findEnemiesInRange(targetX, targetY, 80);
            for (const target of targets) {
              this.callbacks.onHit(target, damage, false);

              if (target.hp !== undefined && target.hp <= 0) {
                this.callbacks.onKill(target);
              }
            }
          },
        });
      });
    }
  }

  /**
   * 공격 시 마법 효과 적용
   */
  applyMagicEffectsOnAttack(
    target: MagicTarget,
    damage: number,
    _isCrit: boolean,
    attackCounter: number
  ): void {
    const augments = gameState.getAugments();

    for (const augment of augments) {
      const effect = augment.effect;

      switch (effect.type) {
        case 'magic_chain':
          // 연쇄 번개
          if (effect.chance === undefined || Math.random() < effect.chance) {
            this.applyChainLightning(target, damage, effect.chainCount, effect.chainRatio);
          }
          break;

        case 'magic_burn':
          // 화상
          this.applyBurnEffect(target, effect.duration, effect.dps, effect.spreadable || false);
          break;

        case 'magic_periodic':
          // 번개 낙인 (N타마다)
          if (effect.effect === 'lightning' && attackCounter % effect.interval === 0) {
            const periodicDamage = Math.floor(gameState.getHero().atk * effect.damage);
            this.effectSystem.showLightning(target.x, target.y);
            this.callbacks.onHit(target, periodicDamage, false);

            if (target.hp !== undefined && target.hp <= 0) {
              this.callbacks.onKill(target);
            }
          }
          break;
      }
    }
  }

  /**
   * 문 오라 효과 업데이트
   */
  updateGateAuraEffects(time: number, gateAuraLastTick: number): number {
    const augments = gameState.getAugments();
    const wallX = this.wallX + 20;
    let newLastTick = gateAuraLastTick;

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'gate_aura') {
        const enemies = this.callbacks.getAllEnemies();

        for (const enemy of enemies) {
          if (enemy.active === false) continue;

          const dist = enemy.x - wallX;
          if (dist <= effect.range) {
            if (effect.effect === 'lightning' && effect.interval) {
              // 번개 (주기적)
              if (time - gateAuraLastTick >= effect.interval) {
                this.effectSystem.showLightning(enemy.x, enemy.y);
                this.callbacks.onHit(enemy, effect.value, false);

                if (enemy.hp !== undefined && enemy.hp <= 0) {
                  this.callbacks.onKill(enemy);
                }

                newLastTick = time;
              }
            } else if (effect.effect === 'slow') {
              // 슬로우 효과 - 범위 내 적 감속
              if (!enemy.isSlowed && this.callbacks.applySlow) {
                const slowRatio = effect.value; // 0.2 = 20% 감속
                const duration = 500; // 0.5초 지속 (범위 내 지속 체류 시 갱신)
                this.callbacks.applySlow(enemy, slowRatio, duration);
              } else if (enemy.isSlowed && enemy.slowEndTime !== undefined) {
                // 범위 내에 있으면 슬로우 지속시간 갱신
                enemy.slowEndTime = Date.now() + 500;
              }
            }
          } else {
            // 범위를 벗어나면 슬로우 해제는 자연 만료로 처리됨
          }
        }
      }
    }

    return newLastTick;
  }

  /**
   * 영웅 오라 효과 업데이트 (frost_aura, absolute_zero)
   */
  updateHeroAuraEffects(): void {
    const augments = gameState.getAugments();
    const heroPos = this.callbacks.getHeroPosition?.();
    if (!heroPos) return;

    // 영웅 사거리 (기본 200px, absolute_zero는 2배 = 400px)
    const heroRange = 200;

    for (const augment of augments) {
      const effect = augment.effect;

      if (effect.type === 'aura') {
        // frost_aura: 사거리 내 적 이동속도 감소
        // absolute_zero: 사거리 2배, 동결 확률
        const isAbsoluteZero = augment.id === 'absolute_zero';
        const range = isAbsoluteZero ? heroRange * 2 : heroRange;
        const enemies = this.callbacks.findEnemiesInRange(heroPos.x, heroPos.y, range);

        for (const enemy of enemies) {
          if (enemy.active === false) continue;

          if (effect.effect === 'slow' || effect.effect === 'freeze') {
            // 슬로우 효과 적용
            if (this.callbacks.applySlow && !enemy.isFrozen) {
              const slowRatio = effect.value;
              this.callbacks.applySlow(enemy, slowRatio, 500);
            }

            // 동결 효과 (absolute_zero: 50% 확률로 1초 동결)
            if (effect.effect === 'freeze' && this.callbacks.applyFreeze) {
              if (!enemy.isFrozen && Math.random() < effect.value) {
                this.callbacks.applyFreeze(enemy, 1000);
              }
            }
          }
        }
      }
    }
  }

  /**
   * 상태 초기화
   */
  reset(): void {
    this.lastMeteorTime = 0;
  }
}
