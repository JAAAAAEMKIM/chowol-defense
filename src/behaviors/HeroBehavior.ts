// HeroBehavior - 영웅 행동 추상화 인터페이스
// Scene에서 영웅 타입에 관계없이 동일한 방식으로 공격/스킬 실행 가능

import type { Lane } from '../types/GameTypes';

/**
 * 공격 컨텍스트 - 공격에 필요한 모든 정보
 */
export interface AttackContext {
  heroX: number;
  heroY: number;
  currentLane: Lane;
  damage: number;
  isCrit: boolean;
  attackCount: number;
  triggerLightningBrand: boolean;
}

/**
 * 공격 대상 인터페이스 (EnemySprite와 호환)
 */
export interface AttackTarget {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  lane: Lane;
  active: boolean;
  getData(key: string): unknown;
  setData(key: string, value: unknown): this;
}

/**
 * 스킬 컨텍스트 - 스킬 실행에 필요한 정보
 */
export interface SkillContext {
  heroX: number;
  heroY: number;
  currentLane: Lane;
  baseAtk: number;
  wallX: number;
}

/**
 * 공격/스킬 실행을 위한 Scene 콜백 인터페이스
 */
export interface BehaviorCallbacks {
  // 애니메이션
  playAnimation(animKey: string, onComplete?: () => void): void;

  // 피해 적용
  applyDirectDamage(target: AttackTarget, damage: number, isCrit: boolean): void;

  // 투사체 발사
  fireProjectile(fromX: number, fromY: number, target: AttackTarget, damage: number, isCrit: boolean): void;
  fireProjectileWithAugment(fromX: number, fromY: number, target: AttackTarget, lane: Lane, damage: number, isCrit: boolean): boolean;

  // 이펙트
  showSlash(from: { x: number; y: number }, to: { x: number; y: number }): void;
  showLightning(x: number, y: number): void;
  showDamageNumber(x: number, y: number, damage: number, isCrit: boolean): void;
  applyMagicEffects(target: AttackTarget, damage: number, isCrit: boolean, attackCount: number): void;

  // 스킬 이펙트
  showSkillEffect(skillKey: string, x: number, y: number, lane?: Lane): void;
  darkenBackground(duration: number): void;

  // 타겟 찾기
  findEnemiesInMeleeRange(range: number): AttackTarget[];
  findEnemiesInLane(lane: Lane): AttackTarget[];
  findNearestEnemy(): AttackTarget | null;
  getAllEnemies(): AttackTarget[];

  // 지연 실행
  delayedCall(delay: number, callback: () => void): void;

  // 투사체 생성 (스킬용)
  createPiercingProjectile(lane: Lane, damage: number, onHit: (target: AttackTarget) => void): void;
}

/**
 * 영웅 행동 인터페이스 - 모든 영웅 타입이 구현해야 함
 */
export interface HeroBehavior {
  readonly heroType: 'knight' | 'archer';
  readonly attackType: 'melee_aoe' | 'ranged_single';

  // 애니메이션 키
  readonly idleAnimKey: string;
  readonly attackAnimKey: string;

  /**
   * 기본 공격 실행
   */
  performAttack(
    target: AttackTarget,
    context: AttackContext,
    callbacks: BehaviorCallbacks
  ): void;

  /**
   * 스킬 실행
   * @param skillKey Q, W, E, R
   */
  executeSkill(
    skillKey: 'Q' | 'W' | 'E' | 'R',
    context: SkillContext,
    callbacks: BehaviorCallbacks
  ): void;
}
