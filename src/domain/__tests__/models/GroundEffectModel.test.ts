import { describe, it, expect } from 'vitest';
import { GroundEffectModel } from '../../models/GroundEffectModel';
import type { GroundEffectConfig } from '../../models/GroundEffectModel';

const damageZoneConfig: GroundEffectConfig = {
  id: 'fire_zone_1',
  lane: 'mid',
  startX: 300,
  endX: 600,
  effectType: 'damage',
  value: 50,       // 50 DPS
  durationMs: 5000,
};

const slowZoneConfig: GroundEffectConfig = {
  id: 'slow_zone_1',
  lane: 'top',
  startX: 200,
  endX: 500,
  effectType: 'slow',
  value: 0.5,      // 50% slow
  durationMs: 3000,
};

describe('GroundEffectModel', () => {
  it('constructor: stores lane, startX, endX, effectType, value, durationMs', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.getLane()).toBe('mid');
    expect(g.getStartX()).toBe(300);
    expect(g.getEndX()).toBe(600);
    expect(g.getEffectType()).toBe('damage');
  });

  it('isInArea(position, lane): true if same lane and x between start/end', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.isInArea({ x: 450, y: 360 }, 'mid')).toBe(true);
  });

  it('isInArea(position, lane): false if different lane', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.isInArea({ x: 450, y: 200 }, 'top')).toBe(false);
  });

  it('isInArea(position, lane): false if x outside range', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.isInArea({ x: 700, y: 360 }, 'mid')).toBe(false);
  });

  it('isInArea(position, lane): true at boundary', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.isInArea({ x: 300, y: 360 }, 'mid')).toBe(true);
    expect(g.isInArea({ x: 600, y: 360 }, 'mid')).toBe(true);
  });

  it('tick(deltaMs): decrements remaining duration', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    g.tick(1000);
    expect(g.getRemainingMs()).toBeCloseTo(4000, 0);
  });

  it('isExpired(): false before duration elapsed', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    g.tick(3000);
    expect(g.isExpired()).toBe(false);
  });

  it('isExpired(): true when duration <= 0', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    g.tick(5000);
    expect(g.isExpired()).toBe(true);
  });

  it('getDPS(): returns damage per second for damage zones', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.getDPS()).toBe(50);
  });

  it('getDPS(): returns 0 for non-damage zones', () => {
    const g = new GroundEffectModel(slowZoneConfig);
    expect(g.getDPS()).toBe(0);
  });

  it('getSlowRatio(): returns slow ratio for slow zones', () => {
    const g = new GroundEffectModel(slowZoneConfig);
    expect(g.getSlowRatio()).toBe(0.5);
  });

  it('getSlowRatio(): returns 1 (no slow) for non-slow zones', () => {
    const g = new GroundEffectModel(damageZoneConfig);
    expect(g.getSlowRatio()).toBe(1);
  });

  it('permanent zones: duration = Infinity, never expires', () => {
    const g = new GroundEffectModel({ ...damageZoneConfig, durationMs: Infinity });
    g.tick(1000000);
    expect(g.isExpired()).toBe(false);
  });
});
