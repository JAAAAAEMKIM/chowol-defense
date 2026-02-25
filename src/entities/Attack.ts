// Attack - 기본 공격 클래스
// Skill과 분리된 AutoAttack 로직
// 영웅 타입별로 다른 공격 방식을 가짐

import { Effect, Effects } from '../objects/Effect';
import { Projectile, Projectiles } from '../objects/Projectile';
import type { ITarget } from '../services/interfaces';
import type { Lane } from '../types/GameTypes';

/**
 * 공격 타입
 */
export type AttackType = 'melee' | 'ranged';

/**
 * 공격 컨텍스트 - 공격 실행에 필요한 정보
 */
export interface AttackContext {
  heroX: number;
  heroY: number;
  currentLane: Lane;
  target: ITarget;
  damage: number;
  isCrit: boolean;
  attackCount: number;
}

/**
 * 공격 결과 - 서비스가 처리할 데이터
 */
export interface AttackResult {
  // 투사체 (원거리 공격인 경우)
  projectile?: Projectile;
  // 이펙트들
  effects: Effect[];
  // 즉시 피해 적용 대상 (근접 공격인 경우)
  immediateTargets?: ITarget[];
  // 추가 데이터
  triggerLightningBrand?: boolean;
}

/**
 * Attack 추상 클래스 - 기본 공격 정의
 */
export abstract class Attack {
  abstract readonly type: AttackType;
  abstract readonly range: number;

  /**
   * 공격 실행 - 결과 데이터 반환 (실제 처리는 서비스가)
   */
  abstract execute(context: AttackContext): AttackResult;
}

/**
 * MeleeAttack - 근접 공격 (Knight용)
 * 범위 내 모든 적을 타격하는 슬래시
 */
export class MeleeAttack extends Attack {
  readonly type: AttackType = 'melee';
  readonly range: number;

  constructor(range: number = 100) {
    super();
    this.range = range;
  }

  execute(context: AttackContext): AttackResult {
    const { heroX, heroY, isCrit } = context;

    // 슬래시 이펙트
    const slashEffect = Effects.slash(
      (heroX + heroX + 80) / 2,
      heroY,
      0
    ).withScale(3.0);

    // 타격 지점 임팩트
    const impactEffect = Effects.impact(heroX + 80, heroY, isCrit);

    return {
      effects: [slashEffect, impactEffect],
      // 근접 공격은 Scene에서 범위 내 적을 찾아서 처리
      // immediateTargets는 Scene이 채움
    };
  }
}

/**
 * RangedAttack - 원거리 공격 (Archer용)
 * 단일 대상에게 투사체 발사
 */
export class RangedAttack extends Attack {
  readonly type: AttackType = 'ranged';
  readonly range: number;

  constructor(range: number = 300) {
    super();
    this.range = range;
  }

  execute(context: AttackContext): AttackResult {
    const { heroX, heroY, target, damage, isCrit } = context;

    // 기본 투사체 생성
    const projectile = Projectiles.basic(
      heroX,
      heroY,
      target.x,
      target.y,
      damage,
      isCrit
    );

    return {
      projectile,
      effects: [],
    };
  }
}

/**
 * 영웅 타입별 Attack 팩토리
 */
export const Attacks = {
  knight: (range?: number) => new MeleeAttack(range),
  archer: (range?: number) => new RangedAttack(range),
};

export default Attack;
