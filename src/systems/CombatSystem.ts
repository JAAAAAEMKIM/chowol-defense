// CombatSystem - 전투 관련 계산 및 로직을 담당하는 시스템
// 피해 계산, 크리티컬, 기세 스택, 조건부 효과 등

import { gameState } from '../managers/GameStateManager';
import type { AugmentEffect } from '../types/GameTypes';

export interface DamageResult {
  damage: number;
  isCrit: boolean;
  isExecute: boolean; // 처형자 효과 발동 여부
}

export interface CombatConfig {
  enableMomentum?: boolean;
  enableExecutioner?: boolean;
  momentumStackPercent?: number; // 기본 3%
  momentumMaxPercent?: number; // 기본 60%
  executeThreshold?: number; // HP 30% 이하
  executeDamageBonus?: number; // +100%
}

/**
 * CombatSystem - 전투 관련 계산 담당
 */
export class CombatSystem {
  // 기세 스택
  private momentumStacks: number = 0;
  private maxMomentumStacks: number = 20; // 3% * 20 = 60%

  // 번개 낙인용 공격 카운터
  private attackCounter: number = 0;

  // 기본 설정
  private config: CombatConfig = {
    enableMomentum: true,
    enableExecutioner: true,
    momentumStackPercent: 0.03,
    momentumMaxPercent: 0.6,
    executeThreshold: 0.3,
    executeDamageBonus: 1.0,
  };

  constructor(config?: Partial<CombatConfig>) {
    if (config) {
      this.config = { ...this.config, ...config };
    }
  }

  /**
   * 기본 피해 계산
   */
  calculateBaseDamage(): number {
    const hero = gameState.getHero();
    return hero.atk;
  }

  /**
   * 크리티컬 판정
   */
  rollCrit(): boolean {
    const hero = gameState.getHero();
    return Math.random() < hero.critChance;
  }

  /**
   * 크리티컬 피해 계산
   */
  applyCritDamage(baseDamage: number): number {
    const hero = gameState.getHero();
    return Math.floor(baseDamage * hero.critDamage);
  }

  /**
   * 기세 스택 적용
   */
  applyMomentum(baseDamage: number): number {
    if (!this.config.enableMomentum || this.momentumStacks === 0) {
      return baseDamage;
    }

    const bonus = this.momentumStacks * (this.config.momentumStackPercent || 0.03);
    return Math.floor(baseDamage * (1 + bonus));
  }

  /**
   * 처형자 효과 확인 (HP 30% 이하 시 +100% 피해)
   */
  checkExecutioner(targetHpPercent: number): boolean {
    if (!this.config.enableExecutioner) return false;

    const augments = gameState.getAugments();
    const hasExecutioner = augments.some(a => a.id === 'executioner');

    return hasExecutioner && targetHpPercent <= (this.config.executeThreshold || 0.3);
  }

  /**
   * 처형자 피해 적용
   */
  applyExecutioner(baseDamage: number): number {
    return Math.floor(baseDamage * (1 + (this.config.executeDamageBonus || 1.0)));
  }

  /**
   * 전체 피해 계산 (크리티컬 + 기세 + 처형자)
   */
  calculateDamage(targetHpPercent: number = 1.0): DamageResult {
    let damage = this.calculateBaseDamage();
    const isCrit = this.rollCrit();

    // 크리티컬 적용
    if (isCrit) {
      damage = this.applyCritDamage(damage);
    }

    // 기세 스택 적용
    damage = this.applyMomentum(damage);

    // 처형자 효과 적용
    const isExecute = this.checkExecutioner(targetHpPercent);
    if (isExecute) {
      damage = this.applyExecutioner(damage);
    }

    return { damage, isCrit, isExecute };
  }

  /**
   * 투사체 피해 계산 (damageRatio 적용)
   */
  calculateProjectileDamage(damageRatio: number, targetHpPercent: number = 1.0): DamageResult {
    const result = this.calculateDamage(targetHpPercent);
    result.damage = Math.floor(result.damage * damageRatio);
    return result;
  }

  /**
   * 적 처치 시 호출 (기세 스택 증가)
   */
  onEnemyKilled(): void {
    const augments = gameState.getAugments();
    const hasMomentum = augments.some(a => a.id === 'momentum');

    if (hasMomentum && this.momentumStacks < this.maxMomentumStacks) {
      this.momentumStacks++;
    }
  }

  /**
   * 공격 시 호출 (번개 낙인 등 카운터 기반 효과)
   */
  onAttack(): { triggerLightningBrand: boolean; attackCount: number } {
    this.attackCounter++;

    const augments = gameState.getAugments();
    const lightningBrand = augments.find(a => a.id === 'lightning_brand');

    let triggerLightningBrand = false;
    if (lightningBrand && this.attackCounter % 3 === 0) {
      triggerLightningBrand = true;
    }

    return { triggerLightningBrand, attackCount: this.attackCounter };
  }

  /**
   * 투사체 증강 확인
   */
  getProjectileAugment(): { effect: AugmentEffect } | null {
    const augments = gameState.getAugments();

    // 우선순위: split > explosive > pierce > multi
    const priorityTypes = ['projectile_split', 'projectile_explosive', 'projectile_pierce', 'projectile_multi'];

    for (const type of priorityTypes) {
      const augment = augments.find(a => a.effect.type === type);
      if (augment) {
        return { effect: augment.effect };
      }
    }

    return null;
  }

  /**
   * 특정 타입의 증강 확인
   */
  getAugmentByType(type: string): { effect: AugmentEffect } | null {
    const augments = gameState.getAugments();
    const augment = augments.find(a => a.effect.type === type);
    return augment ? { effect: augment.effect } : null;
  }

  /**
   * 특정 ID의 증강 확인
   */
  hasAugment(id: string): boolean {
    const augments = gameState.getAugments();
    return augments.some(a => a.id === id);
  }

  /**
   * 공격 속도 계산 (증강 포함)
   */
  getAttackInterval(): number {
    const hero = gameState.getHero();
    let atkSpeed = hero.atkSpeed;

    // 탄막 지옥 증강: 공격속도 +50%
    if (this.hasAugment('bullet_hell')) {
      atkSpeed *= 1.5;
    }

    return 1000 / atkSpeed;
  }

  /**
   * 상태 초기화
   */
  reset(): void {
    this.momentumStacks = 0;
    this.attackCounter = 0;
  }

  /**
   * 현재 기세 스택 수
   */
  getMomentumStacks(): number {
    return this.momentumStacks;
  }

  /**
   * 현재 공격 카운터
   */
  getAttackCounter(): number {
    return this.attackCounter;
  }
}
