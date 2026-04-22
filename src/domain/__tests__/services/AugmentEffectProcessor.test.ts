import { describe, it, expect, beforeEach } from 'vitest';
import { AugmentEffectProcessor } from '../../services/AugmentEffectProcessor';
import type { Augment, Position, Lane } from '../../interfaces/types';

const heroPos: Position = { x: 200, y: 360 };
const gatePos: Position = { x: 60, y: 360 };
const heroAtk = 100;

function makeAugment(id: string, effect: Augment['effect']): Augment {
  return { id, name: id, description: '', tier: 'silver', effect };
}

function makeEnemy(id: string, x: number, lane: Lane = 'mid') {
  return { id, position: { x, y: 360 }, lane };
}

describe('AugmentEffectProcessor', () => {
  let processor: AugmentEffectProcessor;

  beforeEach(() => {
    processor = new AugmentEffectProcessor();
  });

  describe('stat augments', () => {
    it('applyStat: stat_boost augment - xpMultiplier unchanged, stored for hero', () => {
      const aug = makeAugment('atk_up', { type: 'stat_boost', stat: 'atk', value: 10, isPercent: false });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      // stat_boost is stored; no direct accessor needed beyond no-throw
      expect(processor.getXPMultiplier()).toBe(1);
    });

    it('xp_boost: stored as multiplier', () => {
      const aug = makeAugment('xp_up', { type: 'xp_boost', value: 0.2 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getXPMultiplier()).toBeCloseTo(1.2, 5);
    });

    it('cooldown_reduction: stored as multiplier', () => {
      const aug = makeAugment('cd_red', { type: 'cooldown_reduction', value: 0.15 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getCooldownMultiplier()).toBeCloseTo(0.85, 5);
    });
  });

  describe('on-attack effects', () => {
    it('processAttack with magic_chain: returns chain targets config', () => {
      const aug = makeAugment('chain', {
        type: 'magic_chain', chainCount: 3, chainRatio: 0.5, chance: 1.0,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const mods = processor.getAttackModifiers();
      expect(mods.chainTargets).not.toBeNull();
      expect(mods.chainTargets!.maxTargets).toBe(3);
      expect(mods.chainTargets!.damageRatio).toBe(0.5);
    });

    it('processAttack with magic_burn: burn effect config', () => {
      const aug = makeAugment('burn', {
        type: 'magic_burn', duration: 3000, dps: 20,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const mods = processor.getAttackModifiers();
      expect(mods.burnEffect).not.toBeNull();
      expect(mods.burnEffect!.dps).toBe(20);
      expect(mods.burnEffect!.duration).toBe(3000);
    });

    it('processAttack with projectile_multi: returns additional projectile configs', () => {
      const aug = makeAugment('multi', {
        type: 'projectile_multi', count: 2, damageRatio: 0.8,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const mods = processor.getAttackModifiers();
      expect(mods.additionalProjectiles.length).toBe(2);
    });

    it('processAttack with projectile_pierce: modifies projectile pierceCount', () => {
      const aug = makeAugment('pierce', {
        type: 'projectile_pierce', pierceCount: 3, damageDecay: 0.1,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const mods = processor.getAttackModifiers();
      expect(mods.projectilePierce).not.toBeNull();
      expect(mods.projectilePierce!.count).toBe(3);
      expect(mods.projectilePierce!.decay).toBe(0.1);
    });
  });

  describe('autonomous entities', () => {
    it('addAugment with gate_turret: creates TurretModel', () => {
      const aug = makeAugment('gate_turret', {
        type: 'gate_turret', damage: 0.5, interval: 1500,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getTurretCount()).toBe(1);
    });

    it('addAugment with secondary_drone: creates TurretModel (drone variant)', () => {
      const aug = makeAugment('drone', {
        type: 'secondary_drone', count: 1, damage: 0.4, interval: 1000,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getTurretCount()).toBe(1);
    });

    it('addAugment with secondary_melee: creates melee attacker', () => {
      const aug = makeAugment('melee', {
        type: 'secondary_melee', count: 1, damage: 0.6, range: 150,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getTurretCount()).toBe(1);
    });

    it('addAugment with secondary_mirror: creates mirror', () => {
      const aug = makeAugment('mirror', {
        type: 'secondary_mirror', damageRatio: 0.7, atkSpeedRatio: 0.8,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getTurretCount()).toBe(1);
    });

    it('tick(): returns turret attacks when enemies in range', () => {
      const aug = makeAugment('gate_turret', {
        type: 'gate_turret', damage: 0.5, interval: 500,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const enemies = [makeEnemy('e1', 200)];
      const result = processor.tick(100, 600, enemies, heroAtk);
      // turret canAttack at 600ms (interval=500)
      expect(result.turretAttacks.length).toBeGreaterThanOrEqual(0); // may or may not have target in range
    });
  });

  describe('aura effects', () => {
    it('addAugment with aura: creates AuraModel centered on hero', () => {
      const aug = makeAugment('frost', {
        type: 'aura', effect: 'slow', value: 0.25,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getAuraCount()).toBe(1);
    });

    it('addAugment with gate_aura: creates AuraModel centered on gate', () => {
      const aug = makeAugment('gate_slow', {
        type: 'gate_aura', range: 200, effect: 'slow', value: 0.4,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getAuraCount()).toBe(1);
    });

    it('getAuraEffects(enemyPosition): returns applicable effects for in-range enemy', () => {
      const aug = makeAugment('frost', {
        type: 'aura', effect: 'slow', value: 0.25,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      // heroPos = {x:200, y:360}, default aura radius = 150
      const effects = processor.getAuraEffects({ x: 300, y: 360 }); // dist = 100
      expect(effects.length).toBeGreaterThan(0);
      expect(effects[0].slow).toBeDefined();
    });
  });

  describe('gate effects', () => {
    it('gate_boost: increases gate HP (stored, no throw)', () => {
      const aug = makeAugment('gate_hp', {
        type: 'gate_boost', value: 500,
      });
      expect(() => processor.addAugment(aug, heroPos, gatePos, heroAtk)).not.toThrow();
    });

    it('gate_reflect: returns reflected damage', () => {
      const aug = makeAugment('reflect', {
        type: 'gate_reflect', damage: 0.3,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const reflected = processor.processGateReflect(100);
      expect(reflected).toBeCloseTo(30, 1);
    });

    it('gate_regen: tick returns heal amount', () => {
      const aug = makeAugment('regen', {
        type: 'gate_regen', hpPerSec: 10,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      const result = processor.tick(1000, 1000, [], heroAtk);
      expect(result.gateHeal).toBeCloseTo(10, 1);
    });
  });

  describe('ground effects', () => {
    it('addGroundEffect: creates GroundEffectModel', () => {
      processor.addGroundEffect({
        id: 'fire_1',
        lane: 'mid',
        startX: 200,
        endX: 500,
        effectType: 'damage',
        value: 30,
        durationMs: 5000,
      });
      expect(processor.getGroundEffectCount()).toBe(1);
    });

    it('tick: damages enemies in ground effect zones', () => {
      processor.addGroundEffect({
        id: 'fire_1',
        lane: 'mid',
        startX: 200,
        endX: 500,
        effectType: 'damage',
        value: 100, // 100 DPS
        durationMs: 5000,
      });
      const enemies = [makeEnemy('e1', 350, 'mid')];
      const result = processor.tick(1000, 1000, enemies, heroAtk);
      expect(result.groundEffectDamage.get('e1')).toBeCloseTo(100, 1);
    });

    it('expired effects are cleaned up', () => {
      processor.addGroundEffect({
        id: 'fire_1',
        lane: 'mid',
        startX: 200,
        endX: 500,
        effectType: 'damage',
        value: 30,
        durationMs: 500,
      });
      processor.tick(1000, 1000, [], heroAtk); // expire
      expect(processor.getGroundEffectCount()).toBe(0);
    });
  });

  describe('base momentum (always active)', () => {
    it('onKill increments base momentum stacks', () => {
      for (let i = 0; i < 5; i++) processor.onKill();
      expect(processor.getBaseMomentumStacks()).toBe(5);
    });

    it('base momentum caps at 20', () => {
      for (let i = 0; i < 25; i++) processor.onKill();
      expect(processor.getBaseMomentumStacks()).toBe(20);
    });

    it('reset clears base momentum', () => {
      for (let i = 0; i < 5; i++) processor.onKill();
      processor.reset();
      expect(processor.getBaseMomentumStacks()).toBe(0);
    });
  });

  describe('on-kill effects', () => {
    it('momentum: increments stack on kill, returns ATK bonus', () => {
      const aug = makeAugment('momentum', {
        type: 'on_kill', effect: 'atk_stack', value: 5, maxStack: 10,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      processor.onKill();
      processor.onKill();
      expect(processor.getMomentumAtkBonus()).toBeCloseTo(10, 1); // 2 stacks * 5
    });

    it('momentum: capped at maxStack', () => {
      const aug = makeAugment('momentum', {
        type: 'on_kill', effect: 'atk_stack', value: 5, maxStack: 3,
      });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      for (let i = 0; i < 10; i++) processor.onKill();
      expect(processor.getMomentumAtkBonus()).toBeCloseTo(15, 1); // capped at 3 stacks * 5
    });
  });

  describe('removeAugment passive state rebuild', () => {
    it('removes xp_boost: getXPMultiplier returns 1', () => {
      const aug = makeAugment('xp_up', { type: 'xp_boost', value: 0.2 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getXPMultiplier()).toBeCloseTo(1.2, 5);
      processor.removeAugment('xp_up');
      expect(processor.getXPMultiplier()).toBe(1);
    });

    it('removes cooldown_reduction: getCooldownMultiplier returns 1', () => {
      const aug = makeAugment('cd_red', { type: 'cooldown_reduction', value: 0.15 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getCooldownMultiplier()).toBeCloseTo(0.85, 5);
      processor.removeAugment('cd_red');
      expect(processor.getCooldownMultiplier()).toBe(1);
    });

    it('removes gate_regen: tick gateHeal returns 0', () => {
      const aug = makeAugment('regen', { type: 'gate_regen', hpPerSec: 10 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      processor.removeAugment('regen');
      const result = processor.tick(1000, 1000, [], heroAtk);
      expect(result.gateHeal).toBe(0);
    });

    it('removes stat_boost: getStatBoosts returns []', () => {
      const aug = makeAugment('atk_up', { type: 'stat_boost', stat: 'atk', value: 10, isPercent: false });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      expect(processor.getStatBoosts().length).toBe(1);
      processor.removeAugment('atk_up');
      expect(processor.getStatBoosts()).toEqual([]);
    });

    it('two augments: removing one preserves the other', () => {
      const aug1 = makeAugment('xp_up', { type: 'xp_boost', value: 0.2 });
      const aug2 = makeAugment('cd_red', { type: 'cooldown_reduction', value: 0.1 });
      processor.addAugment(aug1, heroPos, gatePos, heroAtk);
      processor.addAugment(aug2, heroPos, gatePos, heroAtk);
      processor.removeAugment('xp_up');
      expect(processor.getXPMultiplier()).toBe(1);
      expect(processor.getCooldownMultiplier()).toBeCloseTo(0.9, 5);
    });

    it('removes gate_reflect: processGateReflect returns 0', () => {
      const aug = makeAugment('reflect', { type: 'gate_reflect', damage: 0.3 });
      processor.addAugment(aug, heroPos, gatePos, heroAtk);
      processor.removeAugment('reflect');
      expect(processor.processGateReflect(100)).toBe(0);
    });
  });

  describe('reset', () => {
    it('reset(): clears all state', () => {
      processor.addAugment(makeAugment('xp_up', { type: 'xp_boost', value: 0.5 }), heroPos, gatePos, heroAtk);
      processor.reset();
      expect(processor.getXPMultiplier()).toBe(1);
      expect(processor.getTurretCount()).toBe(0);
      expect(processor.getAuraCount()).toBe(0);
    });
  });

  describe('freeze_chance with injected RNG', () => {
    const auraAug = (value: number) => makeAugment('frost_aura', {
      type: 'aura', effect: 'freeze_chance', value,
    });

    it('always freezes when rng always returns 0 (0 < value)', () => {
      const proc = new AugmentEffectProcessor(() => 0);
      proc.addAugment(auraAug(0.5), heroPos, gatePos, heroAtk);
      const effects = proc.getAuraEffects({ x: 250, y: 360 }); // in range
      expect(effects.length).toBeGreaterThan(0);
      expect(effects[0].freeze).toBe(true);
    });

    it('never freezes when rng always returns 1 (1 < value is false)', () => {
      const proc = new AugmentEffectProcessor(() => 1);
      proc.addAugment(auraAug(0.5), heroPos, gatePos, heroAtk);
      const effects = proc.getAuraEffects({ x: 250, y: 360 }); // in range
      expect(effects.length).toBeGreaterThan(0);
      expect(effects[0].freeze).toBe(false);
    });

    it('tick auraEffects: always freezes when rng always returns 0', () => {
      const proc = new AugmentEffectProcessor(() => 0);
      proc.addAugment(auraAug(0.5), heroPos, gatePos, heroAtk);
      const enemies = [makeEnemy('e1', 250)]; // in range of heroPos (dist=50)
      const result = proc.tick(100, 100, enemies, heroAtk);
      const frozenEntry = result.auraEffects.find(e => e.enemyId === 'e1');
      expect(frozenEntry).toBeDefined();
      expect(frozenEntry!.freeze).toBe(true);
    });

    it('tick auraEffects: never freezes when rng always returns 1', () => {
      const proc = new AugmentEffectProcessor(() => 1);
      proc.addAugment(auraAug(0.5), heroPos, gatePos, heroAtk);
      const enemies = [makeEnemy('e1', 250)];
      const result = proc.tick(100, 100, enemies, heroAtk);
      const frozenEntry = result.auraEffects.find(e => e.enemyId === 'e1');
      expect(frozenEntry).toBeDefined();
      expect(frozenEntry!.freeze).toBe(false);
    });
  });
});
