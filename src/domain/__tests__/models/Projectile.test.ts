import { describe, it, expect } from 'vitest';
import type { Projectile, ProjectileKind } from '../../models/Projectile';

describe('Projectile discriminated union', () => {
  it('hero_to_enemy kind: required fields accessible', () => {
    const p: Projectile = {
      id: 'hproj_1',
      x: 200, y: 360,
      vx: 800, vy: 0,
      lane: 'mid',
      damage: 50,
      bornAtMs: 0,
      kind: 'hero_to_enemy',
      targetId: 'e1',
      isCrit: true,
    };
    expect(p.kind).toBe('hero_to_enemy');
    if (p.kind === 'hero_to_enemy') {
      expect(p.targetId).toBe('e1');
      expect(p.isCrit).toBe(true);
    }
  });

  it('enemy_to_gate kind: required fields accessible', () => {
    const p: Projectile = {
      id: 'eproj_1',
      x: 500, y: 428,
      vx: -400, vy: 0,
      lane: 'top',
      damage: 30,
      bornAtMs: 1000,
      kind: 'enemy_to_gate',
      fromEnemyId: 'archer1',
    };
    expect(p.kind).toBe('enemy_to_gate');
    if (p.kind === 'enemy_to_gate') {
      expect(p.fromEnemyId).toBe('archer1');
    }
  });

  it('ProjectileKind covers both variants', () => {
    const kinds: ProjectileKind[] = ['hero_to_enemy', 'enemy_to_gate'];
    expect(kinds).toHaveLength(2);
  });
});
