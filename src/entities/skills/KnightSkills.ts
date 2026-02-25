// Knight Skills - 검사 스킬 구현
// Q: 대지 가르기, W: 폭주, E: 검기, R: 초월 분노

import { Skill, SkillContext, SkillServices } from './Skill';
import { SKILL_DATA, LANES } from '../../config/Constants';
import type { ITarget } from '../../services/interfaces';

/**
 * Knight Q - 대지 가르기: 단일 대상 강타
 */
export class KnightSkillQ extends Skill {
  get name() { return '대지 가르기'; }

  execute(services: SkillServices, context: SkillContext): void {
    const damageMult = SKILL_DATA.SKILL_1.DAMAGE_MULT;
    const target = services.target.findNearestEnemy();

    if (target) {
      const damage = Math.floor(context.baseAtk * damageMult);
      services.damage.applyDamage(target, damage, false);
      services.effect.showKnightQEffect(target.x, target.y, target.lane);
    }
  }
}

/**
 * Knight W - 폭주: 문 근처 적 범위 공격
 */
export class KnightSkillW extends Skill {
  get name() { return '폭주'; }

  execute(services: SkillServices, context: SkillContext): void {
    const damageMult = SKILL_DATA.SKILL_2.DAMAGE_MULT;
    const gateRange = SKILL_DATA.SKILL_2.GATE_RANGE;
    const gateX = (context.wallX ?? 0) + 20;

    const allEnemies = services.target.getAllEnemies();
    const targets = allEnemies.filter((e: ITarget) => e.x <= gateX + gateRange);

    const damage = Math.floor(context.baseAtk * damageMult);
    targets.forEach((t: ITarget) => {
      services.damage.applyDamage(t, damage, false);
    });

    services.effect.showKnightWEffect(context.heroX, context.heroY);
  }
}

/**
 * Knight E - 검기: 현재 레인 전체 공격
 */
export class KnightSkillE extends Skill {
  get name() { return '검기'; }

  execute(services: SkillServices, context: SkillContext): void {
    const damageMult = SKILL_DATA.SKILL_3.DAMAGE_MULT;
    const targets = services.target.findEnemiesInLane(context.currentLane);

    const damage = Math.floor(context.baseAtk * damageMult);
    targets.forEach((t: ITarget) => {
      services.damage.applyDamage(t, damage, false);
    });

    services.effect.showKnightEEffect(LANES[context.currentLane].y);
  }
}

/**
 * Knight R - 초월 분노: 전체 적 DoT
 */
export class KnightSkillR extends Skill {
  get name() { return '초월 분노'; }

  execute(services: SkillServices, context: SkillContext): void {
    const damageMult = SKILL_DATA.SKILL_4.DAMAGE_MULT;
    const duration = SKILL_DATA.SKILL_4.DURATION;
    const tickInterval = SKILL_DATA.SKILL_4.TICK_INTERVAL;
    const tickCount = Math.floor(duration / tickInterval);

    services.effect.showKnightREffect();
    services.effect.darkenBackground(duration);

    // DoT 틱
    for (let tick = 0; tick < tickCount; tick++) {
      services.timer.delayedCall(tickInterval * (tick + 1), () => {
        const allEnemies = services.target.getAllEnemies();
        const tickDamage = Math.floor(context.baseAtk * damageMult);
        allEnemies.forEach((t: ITarget) => {
          services.damage.applyDamage(t, tickDamage, false);
        });
      });
    }
  }
}

/**
 * Knight 스킬 생성
 */
export function createKnightSkills(): Map<'Q' | 'W' | 'E' | 'R', Skill> {
  const skills = new Map<'Q' | 'W' | 'E' | 'R', Skill>();
  skills.set('Q', new KnightSkillQ());
  skills.set('W', new KnightSkillW());
  skills.set('E', new KnightSkillE());
  skills.set('R', new KnightSkillR());
  return skills;
}
