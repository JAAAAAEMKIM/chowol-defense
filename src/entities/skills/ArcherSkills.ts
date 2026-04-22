// Archer Skills - 궁수 스킬 구현
// Q: 멀티샷, W: 속사, E: 관통 사격, R: 레이저

import { Skill, SkillContext, SkillServices } from './Skill';
import { LANE_ORDER } from '../../config/Constants';
import { getSkillById } from '../../domain/data/SkillData';
import type { ITarget } from '../../services/interfaces';

/**
 * Archer Q - 멀티샷: 5발 투사체
 */
export class ArcherSkillQ extends Skill {
  get name() { return '멀티샷'; }

  execute(services: SkillServices, context: SkillContext): void {
    const skillData = getSkillById(5);
    if (!skillData) return;

    const damageMult = skillData.damageMult;
    const projectileCount = skillData.projectileCount || 5;

    const target = services.target.findNearestEnemy();
    if (!target) return;

    services.effect.showArcherQEffect(context.heroX, context.heroY, target.x, target.y);

    // 투사체 연속 발사
    for (let i = 0; i < projectileCount; i++) {
      services.timer.delayedCall(i * 100, () => {
        if (target.active) {
          const damage = Math.floor(context.baseAtk * damageMult);
          services.projectile.fireWithAugment(
            context.heroX, context.heroY, target, target.lane, damage, false
          );
        }
      });
    }
  }
}

/**
 * Archer W - 속사: 공격속도 버프 (이펙트만, 실제 버프는 Scene에서)
 */
export class ArcherSkillW extends Skill {
  get name() { return '속사'; }

  execute(services: SkillServices, context: SkillContext): void {
    services.effect.showArcherWEffect(context.heroX, context.heroY);
  }
}

/**
 * Archer E - 관통 사격: 모든 레인 관통
 */
export class ArcherSkillE extends Skill {
  get name() { return '관통 사격'; }

  execute(services: SkillServices, context: SkillContext): void {
    const skillData = getSkillById(7);
    if (!skillData) return;

    const damageMult = skillData.damageMult;
    const damage = Math.floor(context.baseAtk * damageMult);

    services.effect.showArcherEEffect();

    // 각 레인에 관통 투사체
    LANE_ORDER.forEach((lane) => {
      services.projectile.createPiercingProjectile(lane, damage, (target: ITarget) => {
        services.damage.applyDamage(target, damage, false);
      });
    });
  }
}

/**
 * Archer R - 레이저: 전체 적 즉시 피해
 */
export class ArcherSkillR extends Skill {
  get name() { return '레이저'; }

  execute(services: SkillServices, context: SkillContext): void {
    const skillData = getSkillById(8);
    if (!skillData) return;

    const damageMult = skillData.damageMult;
    const damage = Math.floor(context.baseAtk * damageMult);

    services.effect.showArcherREffect();
    services.effect.darkenBackground(1500);

    // 모든 적에게 피해
    const allEnemies = services.target.getAllEnemies();
    allEnemies.forEach((t: ITarget) => {
      services.damage.applyDamage(t, damage, false);
    });
  }
}

/**
 * Archer 스킬 생성
 */
export function createArcherSkills(): Map<'Q' | 'W' | 'E' | 'R', Skill> {
  const skills = new Map<'Q' | 'W' | 'E' | 'R', Skill>();
  skills.set('Q', new ArcherSkillQ());
  skills.set('W', new ArcherSkillW());
  skills.set('E', new ArcherSkillE());
  skills.set('R', new ArcherSkillR());
  return skills;
}
