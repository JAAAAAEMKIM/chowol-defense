import { describe, it, expect } from 'vitest';
import { TurretModel } from '../../models/TurretModel';
import type { TurretConfig } from '../../models/TurretModel';
import { EnemyModel } from '../../models/EnemyModel';
import type { EnemyConfig } from '../../models/EnemyModel';

const turretConfig: TurretConfig = {
  id: 'turret_1',
  position: { x: 60, y: 200 },
  damage: 0.5,
  attackInterval: 1000,
  range: 300,
};

function makeEnemy(x: number, lane: 'top' | 'mid' | 'bottom' = 'top'): EnemyModel {
  const config: EnemyConfig = {
    id: `enemy_${x}`,
    type: 'basic',
    stats: { hp: 100, speed: 80, atk: 8, atkRange: 80, xp: 10, score: 10 },
    lane,
    position: { x, y: 200 },
    isElite: false,
  };
  return new EnemyModel(config);
}

describe('TurretModel', () => {
  it('constructor: stores position, damage, attackInterval, range', () => {
    const t = new TurretModel(turretConfig);
    expect(t.getPosition().x).toBe(60);
    expect(t.getRange()).toBe(300);
    expect(t.getAttackInterval()).toBe(1000);
  });

  it('canAttack(elapsedMs): false before interval', () => {
    const t = new TurretModel(turretConfig);
    expect(t.canAttack(500)).toBe(false);
  });

  it('canAttack(elapsedMs): true after interval', () => {
    const t = new TurretModel(turretConfig);
    expect(t.canAttack(1000)).toBe(true);
  });

  it('canAttack after onAttack: resets timer', () => {
    const t = new TurretModel(turretConfig);
    t.onAttack(1000);
    expect(t.canAttack(1500)).toBe(false);
    expect(t.canAttack(2000)).toBe(true);
  });

  it('getAttackDamage(heroAtk): damage = heroAtk * damageMult', () => {
    const t = new TurretModel(turretConfig); // damage = 0.5
    expect(t.getAttackDamage(100)).toBeCloseTo(50, 1);
  });

  it('findTarget(enemies): returns nearest enemy within range', () => {
    const t = new TurretModel(turretConfig); // position x=60, range=300
    const near = makeEnemy(150);   // dist = 90, within range
    const far = makeEnemy(500);    // dist = 440, out of range
    const target = t.findTarget([near, far]);
    expect(target).toBe(near);
  });

  it('findTarget(enemies): returns null when no enemies in range', () => {
    const t = new TurretModel(turretConfig);
    const far = makeEnemy(500);
    expect(t.findTarget([far])).toBeNull();
  });

  it('gate turret: fixed position near gate', () => {
    const gateTurret = new TurretModel({ ...turretConfig, id: 'gate_turret', position: { x: 80, y: 360 } });
    expect(gateTurret.getPosition().x).toBe(80);
  });

  it('drone: position follows hero via updatePosition', () => {
    const drone = new TurretModel({ ...turretConfig, id: 'drone_1', followTarget: { x: 200, y: 300 } });
    drone.updatePosition({ x: 300, y: 400 });
    expect(drone.getPosition().x).toBe(300);
    expect(drone.getPosition().y).toBe(400);
  });

  it('knockback: turret has knockback flag', () => {
    const t = new TurretModel({ ...turretConfig, knockback: true });
    expect(t.hasKnockback()).toBe(true);
  });

  it('knockback: false by default', () => {
    const t = new TurretModel(turretConfig);
    expect(t.hasKnockback()).toBe(false);
  });
});
