// ArcherBehavior.ts - 원거리 단일 대상 공격 영웅
import type { HeroBehavior, AttackContext, SkillContext, BehaviorCallbacks, AttackTarget } from './HeroBehavior';
import { LANE_ORDER } from '../config/Constants';
import { getSkillById } from '../domain/data/SkillData';

export class ArcherBehavior implements HeroBehavior {
  readonly heroType = 'archer' as const;
  readonly attackType = 'ranged_single' as const;
  readonly idleAnimKey = 'archer_idle';
  readonly attackAnimKey = 'archer_shoot';

  performAttack(
    target: AttackTarget,
    context: AttackContext,
    callbacks: BehaviorCallbacks
  ): void {
    // Play attack animation
    callbacks.playAnimation(this.attackAnimKey, () => {
      callbacks.playAnimation(this.idleAnimKey);
    });

    // Archer: 원거리 단일 대상 투사체
    const hasProjectileAugment = callbacks.fireProjectileWithAugment(
      context.heroX,
      context.heroY,
      target,
      context.currentLane,
      context.damage,
      context.isCrit
    );

    if (!hasProjectileAugment) {
      callbacks.fireProjectile(context.heroX, context.heroY, target, context.damage, context.isCrit);
    }

    // Magic effects
    callbacks.applyMagicEffects(target, context.damage, context.isCrit, context.attackCount);

    // Lightning brand trigger
    if (context.triggerLightningBrand) {
      callbacks.showLightning(target.x, target.y);
    }
  }

  executeSkill(
    skillKey: 'Q' | 'W' | 'E' | 'R',
    context: SkillContext,
    callbacks: BehaviorCallbacks
  ): void {
    switch (skillKey) {
      case 'Q':
        this.executeSkillQ(context, callbacks);
        break;
      case 'W':
        this.executeSkillW(context, callbacks);
        break;
      case 'E':
        this.executeSkillE(context, callbacks);
        break;
      case 'R':
        this.executeSkillR(context, callbacks);
        break;
    }
  }

  // Q - 멀티샷: 5발 투사체
  private executeSkillQ(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const skillData = getSkillById(5);
    if (!skillData) return;
    const damageMult = skillData.damageMult;
    const projectileCount = skillData.projectileCount || 5;

    const target = callbacks.findNearestEnemy();
    if (!target) return;

    callbacks.showSkillEffect('archer_q', context.heroX, context.heroY);

    // Fire multiple projectiles with delay
    for (let i = 0; i < projectileCount; i++) {
      callbacks.delayedCall(i * 100, () => {
        if (target.active) {
          const damage = Math.floor(context.baseAtk * damageMult);
          callbacks.fireProjectileWithAugment(
            context.heroX, context.heroY, target, target.lane, damage, false
          );
        }
      });
    }
  }

  // W - 속사: 공격속도 버프 (Scene에서 버프 상태 관리 필요)
  private executeSkillW(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const skillData = getSkillById(6);
    if (!skillData) return;
    // Note: actual buff application is handled by Scene via showSkillEffect callback
    callbacks.showSkillEffect('archer_w', context.heroX, context.heroY);
  }

  // E - 관통 사격: 모든 레인 관통
  private executeSkillE(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const skillData = getSkillById(7);
    if (!skillData) return;
    const damageMult = skillData.damageMult;
    const damage = Math.floor(context.baseAtk * damageMult);

    callbacks.showSkillEffect('archer_e', context.heroX, context.heroY);

    // Create piercing projectile for each lane
    LANE_ORDER.forEach((lane) => {
      callbacks.createPiercingProjectile(lane, damage, (target) => {
        callbacks.applyDirectDamage(target, damage, false);
      });
    });
  }

  // R - 레이저: 전체 적 즉사 공격
  private executeSkillR(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const skillData = getSkillById(8);
    if (!skillData) return;
    const damageMult = skillData.damageMult;
    const damage = Math.floor(context.baseAtk * damageMult);

    callbacks.showSkillEffect('archer_r', context.heroX, context.heroY);
    callbacks.darkenBackground(1500);

    // Damage all enemies
    const allEnemies = callbacks.getAllEnemies();
    allEnemies.forEach(t => {
      callbacks.applyDirectDamage(t, damage, false);
    });
  }
}
