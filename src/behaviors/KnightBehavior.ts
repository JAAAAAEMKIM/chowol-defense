// KnightBehavior.ts - 근접 AoE 공격 영웅
import type { HeroBehavior, AttackContext, SkillContext, BehaviorCallbacks } from './HeroBehavior';
import { SKILL_DATA, LANES } from '../config/Constants';

export class KnightBehavior implements HeroBehavior {
  readonly heroType = 'knight' as const;
  readonly attackType = 'melee_aoe' as const;
  readonly idleAnimKey = 'hero_idle';
  readonly attackAnimKey = 'hero_attack';

  performAttack(
    _target: unknown, // Knight uses AoE, finds targets via callbacks
    context: AttackContext,
    callbacks: BehaviorCallbacks
  ): void {
    // Play attack animation
    callbacks.playAnimation(this.attackAnimKey, () => {
      callbacks.playAnimation(this.idleAnimKey);
    });

    // Knight: 근접 AoE - 현재 레인 범위 내 모든 적 타격
    const meleeRange = 120; // default melee range
    const targets = callbacks.findEnemiesInMeleeRange(meleeRange);

    targets.forEach((t) => {
      callbacks.applyDirectDamage(t, context.damage, context.isCrit);
      callbacks.applyMagicEffects(t, context.damage, context.isCrit, context.attackCount);
    });

    // Slash effect
    if (targets.length > 0) {
      callbacks.showSlash(
        { x: context.heroX, y: context.heroY },
        { x: context.heroX + 80, y: context.heroY }
      );
    }

    // Lightning brand trigger
    if (context.triggerLightningBrand && targets.length > 0) {
      callbacks.showLightning(targets[0].x, targets[0].y);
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

  // Q - 대지 가르기: 단일 대상 강타
  private executeSkillQ(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const damageMult = SKILL_DATA.SKILL_1.DAMAGE_MULT;
    const target = callbacks.findNearestEnemy();

    if (target) {
      const damage = Math.floor(context.baseAtk * damageMult);
      callbacks.applyDirectDamage(target, damage, false);
      callbacks.showSkillEffect('knight_q', target.x, target.y, target.lane);
    }
  }

  // W - 폭주: 문 근처 적 범위 공격
  private executeSkillW(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const damageMult = SKILL_DATA.SKILL_2.DAMAGE_MULT;
    const gateRange = SKILL_DATA.SKILL_2.GATE_RANGE;
    const gateX = context.wallX + 20;

    const allEnemies = callbacks.getAllEnemies();
    const targets = allEnemies.filter(e => e.x <= gateX + gateRange);

    const damage = Math.floor(context.baseAtk * damageMult);
    targets.forEach(t => {
      callbacks.applyDirectDamage(t, damage, false);
    });

    callbacks.showSkillEffect('knight_w', context.heroX, context.heroY);
  }

  // E - 검기: 현재 레인 전체 공격
  private executeSkillE(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const damageMult = SKILL_DATA.SKILL_3.DAMAGE_MULT;
    const targets = callbacks.findEnemiesInLane(context.currentLane);

    const damage = Math.floor(context.baseAtk * damageMult);
    targets.forEach(t => {
      callbacks.applyDirectDamage(t, damage, false);
    });

    callbacks.showSkillEffect('knight_e', 0, LANES[context.currentLane].y, context.currentLane);
  }

  // R - 초월 분노: 전체 적 DoT
  private executeSkillR(context: SkillContext, callbacks: BehaviorCallbacks): void {
    const damageMult = SKILL_DATA.SKILL_4.DAMAGE_MULT;
    const duration = SKILL_DATA.SKILL_4.DURATION;
    const tickInterval = SKILL_DATA.SKILL_4.TICK_INTERVAL;
    const tickCount = Math.floor(duration / tickInterval);

    callbacks.showSkillEffect('knight_r', context.heroX, context.heroY);
    callbacks.darkenBackground(duration);

    // DoT ticks
    for (let tick = 0; tick < tickCount; tick++) {
      callbacks.delayedCall(tickInterval * (tick + 1), () => {
        const allEnemies = callbacks.getAllEnemies();
        const tickDamage = Math.floor(context.baseAtk * damageMult);
        allEnemies.forEach(t => {
          callbacks.applyDirectDamage(t, tickDamage, false);
        });
      });
    }
  }
}
