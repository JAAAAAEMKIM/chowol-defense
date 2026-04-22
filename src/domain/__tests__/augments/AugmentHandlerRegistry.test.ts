import { describe, it, expect } from 'vitest';
import { getAugmentHandler } from '../../augments/AugmentHandlerRegistry';
import type { AugmentEffect } from '../../interfaces/types';
import type { AttackModifiers } from '../../services/AugmentEffectProcessor';

// B2 리팩토링 시 도입된 handler 레지스트리의 직접 단위 검증.
// AugmentEffectProcessor 의 기존 테스트가 handler 체인을 간접 검증하지만
// 레지스트리 키 매핑과 handler 계약 자체에 대한 보장이 별도로 필요.
describe('AugmentHandlerRegistry.getAugmentHandler', () => {
  const ALL_EFFECT_TYPES: AugmentEffect['type'][] = [
    'stat_boost',
    'xp_boost',
    'cooldown_reduction',
    'gate_boost',
    'gate_reflect',
    'gate_aura',
    'gate_turret',
    'gate_regen',
    'projectile_multi',
    'projectile_pierce',
    'projectile_explosive',
    'projectile_split',
    'magic_chain',
    'magic_burn',
    'magic_periodic',
    'aura',
    'secondary_melee',
    'secondary_drone',
    'secondary_mirror',
    'on_kill',
  ];

  it('20개 effect type 전부에 대응하는 handler 가 등록되어 있다', () => {
    for (const t of ALL_EFFECT_TYPES) {
      const handler = getAugmentHandler(t);
      expect(handler, `handler missing for type=${t}`).toBeDefined();
      expect(handler!.type).toBe(t);
    }
  });

  it('모든 handler 는 getPassiveStateDelta 또는 applyAttackModifiers 중 최소 하나를 제공 (onAdd 는 선택)', () => {
    for (const t of ALL_EFFECT_TYPES) {
      const handler = getAugmentHandler(t)!;
      const hasAny =
        typeof handler.getPassiveStateDelta === 'function' ||
        typeof handler.applyAttackModifiers === 'function' ||
        typeof handler.onAdd === 'function';
      expect(hasAny, `handler for ${t} is empty`).toBe(true);
    }
  });

  it('conditional 처럼 레지스트리에 의도적으로 없는 타입은 undefined 반환', () => {
    // conditional 은 내부적으로 중첩 효과를 다루므로 AugmentEffectProcessor 에서
    // 직접 처리. handler 레지스트리에는 미등록이 정상.
    expect(getAugmentHandler('conditional' as AugmentEffect['type'])).toBeUndefined();
  });

  it('알 수 없는 type: undefined 반환 (lookup 안전)', () => {
    expect(getAugmentHandler('unknown_type' as AugmentEffect['type'])).toBeUndefined();
  });

  describe('handler 계약 검증 (대표 샘플)', () => {
    it('XpBoostHandler: getPassiveStateDelta 가 xpMultiplier 누적 delta 반환', () => {
      const h = getAugmentHandler('xp_boost')!;
      const delta = h.getPassiveStateDelta!({ type: 'xp_boost', value: 0.5 });
      expect(delta.xpMultiplier).toBe(0.5);
    });

    it('CooldownReductionHandler: cooldownReduction 필드 반환', () => {
      const h = getAugmentHandler('cooldown_reduction')!;
      const delta = h.getPassiveStateDelta!({ type: 'cooldown_reduction', value: 0.2 });
      expect(delta.cooldownReduction).toBe(0.2);
    });

    it('StatBoostHandler: statBoosts 배열에 올바른 shape 로 누적', () => {
      const h = getAugmentHandler('stat_boost')!;
      const delta = h.getPassiveStateDelta!({
        type: 'stat_boost',
        stat: 'atk',
        value: 0.15,
        isPercent: true,
      });
      expect(delta.statBoosts).toEqual([{ stat: 'atk', value: 0.15, isPercent: true }]);
    });

    it('GateBoostHandler: gateHpBonus + gateDamageReduction 합산', () => {
      const h = getAugmentHandler('gate_boost')!;
      const delta = h.getPassiveStateDelta!({
        type: 'gate_boost',
        value: 500,
        damageReduction: 0.3,
      });
      expect(delta.gateHpBonus).toBe(500);
      expect(delta.gateDamageReduction).toBe(0.3);
    });

    it('OnKillHandler (atk_stack): maxMomentumStacks/momentumValuePerStack 설정', () => {
      const h = getAugmentHandler('on_kill')!;
      const delta = h.getPassiveStateDelta!({
        type: 'on_kill',
        effect: 'atk_stack',
        value: 0.02,
        maxStack: 20,
      });
      expect(delta.maxMomentumStacks).toBe(20);
      expect(delta.momentumValuePerStack).toBe(0.02);
    });

    it('ProjectileMultiHandler: count 만큼 additionalProjectiles 에 push', () => {
      const h = getAugmentHandler('projectile_multi')!;
      const target: AttackModifiers = {
        additionalProjectiles: [],
        chainTargets: null,
        burnEffect: null,
        projectilePierce: null,
        projectileExplosive: null,
        projectileSplit: null,
        magicPeriodic: [],
      };
      h.applyAttackModifiers!({ type: 'projectile_multi', count: 3, damageRatio: 0.6 }, 'aug1', target);
      expect(target.additionalProjectiles).toHaveLength(3);
      expect(target.additionalProjectiles[0].id).toBe('aug1_multi_0');
      expect(target.additionalProjectiles[0].damage).toBe(0.6);
    });

    it('ProjectilePierceHandler: projectilePierce 필드 설정', () => {
      const h = getAugmentHandler('projectile_pierce')!;
      const target: AttackModifiers = {
        additionalProjectiles: [],
        chainTargets: null,
        burnEffect: null,
        projectilePierce: null,
        projectileExplosive: null,
        projectileSplit: null,
        magicPeriodic: [],
      };
      h.applyAttackModifiers!({ type: 'projectile_pierce', pierceCount: 5, damageDecay: 0.1 }, 'aug1', target);
      expect(target.projectilePierce).toEqual({ count: 5, decay: 0.1 });
    });

    it('MagicBurnHandler: burnEffect 필드 설정 (spreadable 포함)', () => {
      const h = getAugmentHandler('magic_burn')!;
      const target: AttackModifiers = {
        additionalProjectiles: [],
        chainTargets: null,
        burnEffect: null,
        projectilePierce: null,
        projectileExplosive: null,
        projectileSplit: null,
        magicPeriodic: [],
      };
      h.applyAttackModifiers!(
        { type: 'magic_burn', duration: 3000, dps: 10, spreadable: true },
        'aug1',
        target,
      );
      expect(target.burnEffect).toEqual({ dps: 10, duration: 3000, spreadable: true });
    });

    it('MagicPeriodicHandler: magicPeriodic 배열에 push (덮어쓰기 아님)', () => {
      const h = getAugmentHandler('magic_periodic')!;
      const target: AttackModifiers = {
        additionalProjectiles: [],
        chainTargets: null,
        burnEffect: null,
        projectilePierce: null,
        projectileExplosive: null,
        projectileSplit: null,
        magicPeriodic: [{ interval: 1000, effect: 'strike', damage: 10 }],
      };
      h.applyAttackModifiers!(
        { type: 'magic_periodic', interval: 2000, effect: 'lightning', damage: 20 },
        'aug1',
        target,
      );
      expect(target.magicPeriodic).toHaveLength(2);
      expect(target.magicPeriodic[1]).toEqual({ interval: 2000, effect: 'lightning', damage: 20 });
    });
  });
});
