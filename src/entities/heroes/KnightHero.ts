// KnightHero - 근접 AoE 영웅
// 근접 범위 내 모든 적을 타격하는 슬래시 공격

import { Hero, HeroConfig, AttackType, AttackContext } from '../Hero';
import type { ITarget } from '../../services/interfaces';
import { createKnightSkills } from '../skills/KnightSkills';

export class KnightHero extends Hero {
  readonly heroType = 'knight' as const;
  readonly idleAnimKey = 'hero_idle';
  readonly attackAnimKey = 'hero_attack';

  constructor(config: HeroConfig) {
    super(config);
    this.attackRange = 100; // 근접 범위
  }

  protected initializeSkills(): void {
    this.skills = createKnightSkills();
  }

  getAttackType(): AttackType {
    return 'melee_aoe';
  }

  /**
   * 근접 AoE 공격 - 현재 레인 범위 내 모든 적 타격
   */
  attack(_target: ITarget, context: AttackContext): void {
    // 공격 애니메이션
    this.playAnimation(this.attackAnimKey, () => {
      this.playIdle();
    });

    // 근접 범위 내 모든 적 찾기
    const meleeRange = this.attackRange;
    const targets = this.target.findEnemiesInMeleeRange(meleeRange);

    // 모든 타겟에 피해
    targets.forEach((t: ITarget) => {
      this.damage.applyDamage(t, context.damage, context.isCrit);
      this.damage.applyMagicEffects(t, context.damage, context.isCrit, context.attackCount);
    });

    // 슬래시 이펙트
    if (targets.length > 0) {
      this.effect.showSlash(
        { x: this.x, y: this.y },
        { x: this.x + 80, y: this.y }
      );
    }

    // 번개 낙인
    if (context.triggerLightningBrand && targets.length > 0) {
      this.effect.showLightning(targets[0].x, targets[0].y);
    }
  }
}

export default KnightHero;
