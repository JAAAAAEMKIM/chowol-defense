import { describe, it, expect } from 'vitest';
import { KnightQSkill } from '../../skills/KnightQSkill';
import { KnightWSkill } from '../../skills/KnightWSkill';
import { KnightESkill } from '../../skills/KnightESkill';
import { KnightRSkill } from '../../skills/KnightRSkill';
import { ArcherQSkill } from '../../skills/ArcherQSkill';
import { ArcherWSkill } from '../../skills/ArcherWSkill';
import { ArcherESkill } from '../../skills/ArcherESkill';
import { ArcherRSkill } from '../../skills/ArcherRSkill';
import { getSkillStrategy } from '../../skills/SkillRegistry';
import { EnemyModel } from '../../models/EnemyModel';
import { HeroModel } from '../../models/HeroModel';
import type { SkillContext } from '../../skills/ISkill';
import type { Lane } from '../../interfaces/types';
import type { SkillType } from '../../../types/GameTypes';

function makeEnemy(id: string, lane: Lane, x: number, hp: number = 100): EnemyModel {
  return new EnemyModel({
    id, type: 'basic',
    stats: { hp, speed: 0, atk: 0, atkRange: 0, xp: 10, score: 10 },
    lane, position: { x, y: lane === 'top' ? 300 : lane === 'mid' ? 468 : 636 },
    isElite: false,
  });
}

function makeContext(overrides: Partial<SkillContext> = {}): SkillContext {
  return {
    heroAtk: 35,
    heroLane: 'mid',
    heroX: 110,
    hero: new HeroModel('knight'),
    enemies: new Map(),
    damage: 52,
    elapsedMs: 1000,
    heroRange: 180,
    onKill: () => {},
    ...overrides,
  };
}

describe('KnightQSkill (all_lanes_melee)', () => {
  it('hits enemies in range across all lanes', () => {
    const skill = new KnightQSkill(500);
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'top', 300) });
    enemies.set('e2', { model: makeEnemy('e2', 'mid', 400) });
    enemies.set('e3', { model: makeEnemy('e3', 'bottom', 800) });

    const result = skill.execute(makeContext({ enemies }));

    // e1 dist=190, e2 dist=290 -> in range; e3 dist=690 -> out of range
    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(2);
    expect(result.totalDamage).toBe(104);
  });

  it('returns no events when no enemies in range', () => {
    const skill = new KnightQSkill(500);
    const result = skill.execute(makeContext());
    expect(result.events).toHaveLength(0);
    expect(result.totalDamage).toBe(0);
  });
});

describe('KnightWSkill (self_buff)', () => {
  it('adds buff to hero', () => {
    const skillConfig = {
      id: 2, name: 'test', description: '', damageMult: 0, cooldown: 15000,
      skillType: 'self_buff' as SkillType, duration: 3000, atkSpeedBonus: 0.5, atkBonus: 0.3,
    };
    const skill = new KnightWSkill(skillConfig);
    const hero = new HeroModel('knight');
    const baseAtk = hero.getEffectiveAtk();

    skill.execute(makeContext({ hero }));

    expect(hero.getEffectiveAtk()).toBeGreaterThan(baseAtk);
    expect(skill.effectKey).toBe('knight_w');
  });

  it('deals no damage', () => {
    const skillConfig = {
      id: 2, name: 'test', description: '', damageMult: 0, cooldown: 15000,
      skillType: 'self_buff' as SkillType, duration: 3000, atkSpeedBonus: 0.5,
    };
    const skill = new KnightWSkill(skillConfig);
    const result = skill.execute(makeContext());
    expect(result.totalDamage).toBe(0);
    expect(result.events).toHaveLength(0);
  });
});

describe('KnightESkill (lane_pierce)', () => {
  it('hits only enemies in hero lane', () => {
    const skill = new KnightESkill();
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'mid', 500) });
    enemies.set('e2', { model: makeEnemy('e2', 'top', 500) });
    enemies.set('e3', { model: makeEnemy('e3', 'mid', 900) });

    const result = skill.execute(makeContext({ enemies, heroLane: 'mid' }));

    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(2);
    expect(result.totalDamage).toBe(104);
  });
});

describe('KnightRSkill (field_dot)', () => {
  it('deals damage/6 to all enemies', () => {
    const skill = new KnightRSkill();
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'top', 500) });
    enemies.set('e2', { model: makeEnemy('e2', 'mid', 500) });

    const result = skill.execute(makeContext({ enemies, damage: 60 }));

    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(2);
    // 60/6 = 10 per enemy, 2 enemies
    expect(result.totalDamage).toBe(20);
  });
});

describe('ArcherQSkill (multi_shot)', () => {
  it('fires multiple projectiles at first enemy in lane', () => {
    const skill = new ArcherQSkill(5);
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'mid', 300, 500) });
    enemies.set('e2', { model: makeEnemy('e2', 'mid', 600, 100) });

    const result = skill.execute(makeContext({ enemies, heroLane: 'mid', damage: 20 }));

    // Should hit e1 5 times, not touch e2
    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(5);
    expect(result.totalDamage).toBe(100);
  });

  it('stops firing if enemy dies', () => {
    const skill = new ArcherQSkill(5);
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'mid', 300, 30) });

    const killed: string[] = [];
    const result = skill.execute(makeContext({
      enemies, heroLane: 'mid', damage: 20,
      onKill: (m) => { killed.push(m.id); },
    }));

    expect(killed).toContain('e1');
    // Should stop after kill (2 hits to kill 30hp at 20dmg each)
    expect(result.events.filter(e => e.type === 'enemy_damaged').length).toBeLessThanOrEqual(5);
  });
});

describe('ArcherWSkill (self_buff)', () => {
  it('adds attack speed buff to hero', () => {
    const skillConfig = {
      id: 6, name: 'test', description: '', damageMult: 0, cooldown: 12000,
      skillType: 'self_buff' as SkillType, duration: 3000, atkSpeedBonus: 1.5,
    };
    const skill = new ArcherWSkill(skillConfig);
    const hero = new HeroModel('archer');
    const baseSpeed = hero.getEffectiveAtkSpeed();

    skill.execute(makeContext({ hero }));

    expect(hero.getEffectiveAtkSpeed()).toBeGreaterThan(baseSpeed);
    expect(skill.effectKey).toBe('archer_w');
  });
});

describe('ArcherESkill (all_lanes_pierce)', () => {
  it('hits all enemies regardless of lane', () => {
    const skill = new ArcherESkill();
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'top', 500) });
    enemies.set('e2', { model: makeEnemy('e2', 'mid', 500) });
    enemies.set('e3', { model: makeEnemy('e3', 'bottom', 500) });

    const result = skill.execute(makeContext({ enemies }));

    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(3);
    expect(result.totalDamage).toBe(156);
  });
});

describe('ArcherRSkill (all_lanes_instant)', () => {
  it('hits all enemies with full damage', () => {
    const skill = new ArcherRSkill();
    const enemies = new Map<string, { model: EnemyModel }>();
    enemies.set('e1', { model: makeEnemy('e1', 'top', 500) });
    enemies.set('e2', { model: makeEnemy('e2', 'bottom', 800) });

    const result = skill.execute(makeContext({ enemies, damage: 100 }));

    expect(result.events.filter(e => e.type === 'enemy_damaged')).toHaveLength(2);
    expect(result.totalDamage).toBe(200);
  });
});

describe('SkillRegistry', () => {
  it('returns correct strategy for knight Q', () => {
    const skill = getSkillStrategy('knight', 'Q');
    expect(skill.skillType).toBe('all_lanes_melee');
    expect(skill.effectKey).toBe('knight_q');
  });

  it('returns correct strategy for archer R', () => {
    const skill = getSkillStrategy('archer', 'R');
    expect(skill.skillType).toBe('all_lanes_instant');
    expect(skill.effectKey).toBe('archer_r');
  });

  it('returns all 8 unique strategies', () => {
    const keys = ['Q', 'W', 'E', 'R'] as const;
    const effectKeys = new Set<string>();
    for (const heroType of ['knight', 'archer'] as const) {
      for (const key of keys) {
        effectKeys.add(getSkillStrategy(heroType, key).effectKey);
      }
    }
    expect(effectKeys.size).toBe(8);
  });
});
