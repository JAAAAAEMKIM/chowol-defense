import { describe, it, expect } from 'vitest';
import { AuraModel } from '../../models/AuraModel';
import type { AuraConfig } from '../../models/AuraModel';

const slowAuraConfig: AuraConfig = {
  id: 'frost_aura',
  center: { x: 200, y: 360 },
  radius: 150,
  effectType: 'slow',
  value: 0.25,
};

describe('AuraModel', () => {
  it('constructor: stores center, radius, effectType, value', () => {
    const a = new AuraModel(slowAuraConfig);
    expect(a.getCenter().x).toBe(200);
    expect(a.getRadius()).toBe(150);
    expect(a.getEffect().type).toBe('slow');
    expect(a.getEffect().value).toBe(0.25);
  });

  it('isInRange(position): true if distance <= radius', () => {
    const a = new AuraModel(slowAuraConfig);
    expect(a.isInRange({ x: 300, y: 360 })).toBe(true); // dist = 100
  });

  it('isInRange(position): false if distance > radius', () => {
    const a = new AuraModel(slowAuraConfig);
    expect(a.isInRange({ x: 400, y: 360 })).toBe(false); // dist = 200
  });

  it('isInRange(position): true at exact boundary', () => {
    const a = new AuraModel(slowAuraConfig);
    expect(a.isInRange({ x: 350, y: 360 })).toBe(true); // dist = 150 exactly
  });

  it('getEffect(): returns {type: slow, value: 0.25}', () => {
    const a = new AuraModel(slowAuraConfig);
    const effect = a.getEffect();
    expect(effect.type).toBe('slow');
    expect(effect.value).toBe(0.25);
  });

  it('hero aura: frost_aura (slow)', () => {
    const a = new AuraModel({ ...slowAuraConfig, effectType: 'slow', value: 0.25 });
    expect(a.getEffect().type).toBe('slow');
  });

  it('hero aura: absolute_zero (freeze chance)', () => {
    const a = new AuraModel({
      id: 'absolute_zero',
      center: { x: 200, y: 360 },
      radius: 120,
      effectType: 'freeze_chance',
      value: 0.15,
    });
    expect(a.getEffect().type).toBe('freeze_chance');
    expect(a.getEffect().value).toBe(0.15);
  });

  it('gate aura: gate_slow (slow near gate)', () => {
    const a = new AuraModel({
      id: 'gate_slow',
      center: { x: 80, y: 360 },
      radius: 200,
      effectType: 'slow',
      value: 0.4,
    });
    expect(a.isInRange({ x: 150, y: 360 })).toBe(true);
  });

  it('gate lightning: canTick(elapsedMs) based on interval, returns damage', () => {
    const a = new AuraModel({
      id: 'gate_lightning',
      center: { x: 80, y: 360 },
      radius: 200,
      effectType: 'lightning',
      value: 50,
      interval: 2000,
    });
    expect(a.canTick(1500)).toBe(false);
    expect(a.canTick(2000)).toBe(true);
  });

  it('gate lightning: onTick resets timer', () => {
    const a = new AuraModel({
      id: 'gate_lightning',
      center: { x: 80, y: 360 },
      radius: 200,
      effectType: 'lightning',
      value: 50,
      interval: 2000,
    });
    a.onTick(2000);
    expect(a.canTick(3000)).toBe(false);
    expect(a.canTick(4000)).toBe(true);
  });

  it('updateCenter(position): for hero-centered auras', () => {
    const a = new AuraModel(slowAuraConfig);
    a.updateCenter({ x: 500, y: 400 });
    expect(a.getCenter().x).toBe(500);
    expect(a.getCenter().y).toBe(400);
  });
});
