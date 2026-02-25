// ArcherHero - 원거리 단일 대상 영웅
// 투사체를 발사하여 단일 적을 공격

import { Hero, HeroConfig, AttackType, AttackContext } from '../Hero';
import type { ITarget } from '../../services/interfaces';
import { createArcherSkills } from '../skills/ArcherSkills';

export class ArcherHero extends Hero {
  readonly heroType = 'archer' as const;
  readonly idleAnimKey = 'archer_idle';
  readonly attackAnimKey = 'archer_shoot';

  constructor(config: HeroConfig) {
    super(config);
    this.attackRange = 300; // 원거리
  }

  protected initializeSkills(): void {
    this.skills = createArcherSkills();
  }

  getAttackType(): AttackType {
    return 'ranged_single';
  }

  /**
   * 원거리 단일 대상 투사체 공격
   */
  attack(target: ITarget, context: AttackContext): void {
    // 공격 애니메이션
    this.playAnimation(this.attackAnimKey, () => {
      this.playIdle();
    });

    // 투사체 발사 (증강 우선)
    const hasProjectileAugment = this.projectile.fireWithAugment(
      this.x,
      this.y,
      target,
      this.currentLane,
      context.damage,
      context.isCrit
    );

    if (!hasProjectileAugment) {
      this.projectile.fireBasic(this.x, this.y, target, context.damage, context.isCrit);
    }

    // 마법 효과
    this.damage.applyMagicEffects(target, context.damage, context.isCrit, context.attackCount);

    // 번개 낙인
    if (context.triggerLightningBrand) {
      this.effect.showLightning(target.x, target.y);
    }
  }
}

export default ArcherHero;
