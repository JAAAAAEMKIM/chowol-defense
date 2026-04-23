import { describe, it, expect } from 'vitest';
import { GameController } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';

describe('AugmentApplierSystem', () => {
  it('slow aura causes enemy speed reduction (aura effect applied each tick)', () => {
    const gc = new GameController({ heroType: 'knight', practiceMode: true });
    const model = new EnemyModel({
      id: 'e1', type: 'basic',
      stats: { hp: 99999, speed: 200, atk: 0, atkRange: 0, xp: 0, score: 0 },
      lane: 'mid', position: { x: 110, y: 360 }, // within aura radius 150 of heroPos(110,360)
      isElite: false,
    });
    gc.injectEnemyForTest('e1', model, new BasicBehavior());

    // Augment: slow aura. AuraHandler places center at heroPosition (wallX+heroXOffset=110, 360), radius=150.
    // Enemy at x=110 is distance 0 — within range.
    gc.addAugment({
      id: 'slow_aura_test',
      name: 'Slow Aura',
      description: 'Slows enemies',
      tier: 'gold',
      effect: { type: 'aura', effect: 'slow', value: 0.5 },
    });

    gc.tick(100);

    // After the tick, applySlow (1 - 0.5 = 0.5x speed) should have been called.
    // getSpeed() returns current effective speed including slow modifier.
    expect(model.getSpeed()).toBeLessThan(200);
  });

  it('gate heal augment does not throw and addAugment returns true', () => {
    const gc = new GameController({ heroType: 'knight', practiceMode: false });
    const result = gc.addAugment({
      id: 'gate_heal_test',
      name: 'Gate Repair',
      description: 'Heals gate over time',
      tier: 'silver',
      effect: { type: 'gate_boost', value: 10 },
    });
    expect(result).toBe(true);
    expect(() => gc.tick(1000)).not.toThrow();
  });
});
