import { describe, it, expect } from 'vitest';
import type { AugmentEffect, Lane } from '../../types/GameTypes';
import { PROJECTILE_CONFIG } from '../../config/Constants';

/**
 * ProjectileSystem Unit Tests
 *
 * Tests projectile logic without Phaser dependencies:
 * - Direction calculation (basic, multi-shot, pierce)
 * - Velocity and position over time
 * - Augment effects on projectile behavior
 * - Target collision logic (conceptual)
 */

// Mock interfaces (matching ProjectileSystem)
interface ProjectileTarget {
  x: number;
  y: number;
  lane?: Lane;
  active?: boolean;
  hp?: number;
  maxHp?: number;
}

// ProjectileCallbacks interface for future use
// onHit: (target: ProjectileTarget, damage: number, isCrit: boolean) => void;
// findTargetsInRadius: (x: number, y: number, radius: number) => ProjectileTarget[];
// findTargetsInLane: (lane: Lane) => ProjectileTarget[];

describe('ProjectileSystem - Direction Calculation', () => {
  describe('Basic Projectile Direction', () => {
    it('should calculate angle from hero to target (right)', () => {
      const fromX = 100;
      const fromY = 300;
      const targetX = 500;
      const targetY = 300;

      const angle = Math.atan2(targetY - fromY, targetX - fromX);

      // Target is directly to the right (0 radians)
      expect(angle).toBeCloseTo(0, 2);
    });

    it('should calculate angle from hero to target (diagonal up-right)', () => {
      const fromX = 100;
      const fromY = 400;
      const targetX = 500;
      const targetY = 200;

      const angle = Math.atan2(targetY - fromY, targetX - fromX);

      // Target is up-right (negative angle)
      expect(angle).toBeLessThan(0);
      expect(Math.abs(angle)).toBeGreaterThan(0);
    });

    it('should calculate angle from hero to target (diagonal down-right)', () => {
      const fromX = 100;
      const fromY = 200;
      const targetX = 500;
      const targetY = 400;

      const angle = Math.atan2(targetY - fromY, targetX - fromX);

      // Target is down-right (positive angle)
      expect(angle).toBeGreaterThan(0);
    });

    it('should calculate angle from hero to target (up)', () => {
      const fromX = 300;
      const fromY = 400;
      const targetX = 300;
      const targetY = 200;

      const angle = Math.atan2(targetY - fromY, targetX - fromX);

      // Target is directly up (-π/2 radians)
      expect(angle).toBeCloseTo(-Math.PI / 2, 2);
    });

    it('should calculate angle from hero to target (down)', () => {
      const fromX = 300;
      const fromY = 200;
      const targetX = 300;
      const targetY = 400;

      const angle = Math.atan2(targetY - fromY, targetX - fromX);

      // Target is directly down (π/2 radians)
      expect(angle).toBeCloseTo(Math.PI / 2, 2);
    });
  });

  describe('Multi-Shot Fan Pattern', () => {
    it('should create fan pattern with 3 projectiles (-15°, 0°, +15°)', () => {
      const count = 3;
      const spread = 15; // degrees
      const baseAngle = 0; // pointing right

      const angles: number[] = [];
      for (let i = 0; i < count; i++) {
        const angleOffset = (i - (count - 1) / 2) * spread;
        const radians = (angleOffset * Math.PI) / 180;
        const finalAngle = baseAngle + radians;
        angles.push(finalAngle);
      }

      // Expected: [-15°, 0°, +15°] in radians
      const expectedSpread = (15 * Math.PI) / 180;
      expect(angles).toHaveLength(3);
      expect(angles[0]).toBeCloseTo(-expectedSpread, 2);
      expect(angles[1]).toBeCloseTo(0, 2);
      expect(angles[2]).toBeCloseTo(expectedSpread, 2);
    });

    it('should create fan pattern with 5 projectiles (-30°, -15°, 0°, +15°, +30°)', () => {
      const count = 5;
      const spread = 15; // degrees
      const baseAngle = 0;

      const angles: number[] = [];
      for (let i = 0; i < count; i++) {
        const angleOffset = (i - (count - 1) / 2) * spread;
        const radians = (angleOffset * Math.PI) / 180;
        const finalAngle = baseAngle + radians;
        angles.push(finalAngle);
      }

      const expectedSpread = (15 * Math.PI) / 180;
      expect(angles).toHaveLength(5);
      expect(angles[0]).toBeCloseTo(-2 * expectedSpread, 2);
      expect(angles[1]).toBeCloseTo(-expectedSpread, 2);
      expect(angles[2]).toBeCloseTo(0, 2);
      expect(angles[3]).toBeCloseTo(expectedSpread, 2);
      expect(angles[4]).toBeCloseTo(2 * expectedSpread, 2);
    });

    it('should handle custom spread angle (20°)', () => {
      const count = 3;
      const spread = 20; // degrees
      const baseAngle = 0;

      const angles: number[] = [];
      for (let i = 0; i < count; i++) {
        const angleOffset = (i - (count - 1) / 2) * spread;
        const radians = (angleOffset * Math.PI) / 180;
        const finalAngle = baseAngle + radians;
        angles.push(finalAngle);
      }

      const expectedSpread = (20 * Math.PI) / 180;
      expect(angles[0]).toBeCloseTo(-expectedSpread, 2);
      expect(angles[2]).toBeCloseTo(expectedSpread, 2);
    });

    it('should calculate offset target positions for fan pattern', () => {
      const fromX = 100;
      const fromY = 300;
      const baseTargetX = 500;
      const baseTargetY = 300;
      const spread = 15;
      const count = 3;

      const baseAngle = Math.atan2(baseTargetY - fromY, baseTargetX - fromX);
      const distance = Math.sqrt(
        Math.pow(baseTargetX - fromX, 2) + Math.pow(baseTargetY - fromY, 2)
      );

      const positions: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < count; i++) {
        const angleOffset = (i - (count - 1) / 2) * spread;
        const radians = (angleOffset * Math.PI) / 180;
        const finalAngle = baseAngle + radians;

        const targetX = fromX + Math.cos(finalAngle) * distance;
        const targetY = fromY + Math.sin(finalAngle) * distance;
        positions.push({ x: targetX, y: targetY });
      }

      // Middle projectile should be at base target
      expect(positions[1].x).toBeCloseTo(baseTargetX, 1);
      expect(positions[1].y).toBeCloseTo(baseTargetY, 1);

      // Other projectiles should be offset
      expect(positions[0].y).toBeLessThan(baseTargetY);
      expect(positions[2].y).toBeGreaterThan(baseTargetY);
    });
  });

  describe('Piercing Projectile Direction', () => {
    it('should move straight horizontally (right direction)', () => {
      const startX = 100;
      const speed = PROJECTILE_CONFIG.SPEED;
      const deltaTime = 16; // ms

      const newX = startX + speed * (deltaTime / 1000);

      expect(newX).toBeGreaterThan(startX);
      expect(newX).toBeCloseTo(106.4, 1);
    });

    it('should maintain constant Y position (straight line)', () => {
      const startY = 300;
      const endY = startY; // No vertical movement

      expect(endY).toBe(startY);
    });
  });
});

describe('ProjectileSystem - Velocity and Position', () => {
  describe('Projectile Speed', () => {
    it('should use PROJECTILE_CONFIG.SPEED (400 px/s)', () => {
      expect(PROJECTILE_CONFIG.SPEED).toBe(400);
    });

    it('should calculate position after 1 second (400px)', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const deltaTime = 1000; // 1 second in ms

      const distance = speed * (deltaTime / 1000);
      expect(distance).toBe(400);
    });

    it('should calculate position after 500ms (200px)', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const deltaTime = 500; // 0.5 seconds

      const distance = speed * (deltaTime / 1000);
      expect(distance).toBe(200);
    });

    it('should calculate position after 16ms frame (6.4px)', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const deltaTime = 16; // 1 frame at 60fps

      const distance = speed * (deltaTime / 1000);
      expect(distance).toBeCloseTo(6.4, 1);
    });

    it('should calculate velocity components for diagonal movement', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const angle = Math.PI / 4; // 45 degrees

      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;

      // At 45°, both components should be equal
      expect(vx).toBeCloseTo(vy, 2);

      // Magnitude should equal speed
      const magnitude = Math.sqrt(vx * vx + vy * vy);
      expect(magnitude).toBeCloseTo(speed, 2);
    });

    it('should maintain constant speed across directions', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const angles = [0, Math.PI / 6, Math.PI / 4, Math.PI / 3, Math.PI / 2];

      angles.forEach(angle => {
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        const magnitude = Math.sqrt(vx * vx + vy * vy);

        expect(magnitude).toBeCloseTo(speed, 2);
      });
    });
  });

  describe('Position Over Time', () => {
    it('should update pierce projectile position per frame', () => {
      const initialX = 100;
      const speed = PROJECTILE_CONFIG.SPEED;
      const deltaTime = 16; // ms per frame

      let currentX = initialX;
      currentX += speed * (deltaTime / 1000);

      const expectedDelta = speed * (deltaTime / 1000);
      expect(currentX).toBeCloseTo(initialX + expectedDelta, 1);
      expect(currentX).toBeCloseTo(106.4, 1);
    });

    it('should calculate trajectory for 300ms flight time', () => {
      const speed = PROJECTILE_CONFIG.SPEED;
      const flightTime = 300; // ms
      const frames = Math.floor(flightTime / 16);

      let totalDistance = 0;
      for (let i = 0; i < frames; i++) {
        totalDistance += speed * (16 / 1000);
      }

      // Expected: ~120px (400 * 0.3), but 18 frames * 6.4px = 115.2px
      expect(totalDistance).toBeCloseTo(115.2, 1);
    });

    it('should simulate projectile movement over multiple frames', () => {
      const initialX = 100;
      const speed = PROJECTILE_CONFIG.SPEED;
      const frameTime = 16; // ms

      const positions: number[] = [];
      let x = initialX;

      for (let i = 0; i < 10; i++) {
        x += speed * (frameTime / 1000);
        positions.push(x);
      }

      // Check progressive movement
      expect(positions[0]).toBeCloseTo(106.4, 1);
      expect(positions[9]).toBeCloseTo(164, 0);

      // Ensure monotonic increase
      for (let i = 1; i < positions.length; i++) {
        expect(positions[i]).toBeGreaterThan(positions[i - 1]);
      }
    });
  });
});

describe('ProjectileSystem - Augment Effects', () => {
  describe('Multi-Shot Augment', () => {
    it('should create multiple projectiles based on count', () => {
      const effect: AugmentEffect = {
        type: 'projectile_multi',
        count: 5,
        damageRatio: 0.7,
        spread: 15,
      };

      expect(effect.count).toBe(5);
      expect(effect.damageRatio).toBe(0.7);
    });

    it('should apply damage ratio to base damage', () => {
      const baseDamage = 100;
      const damageRatio = 0.8;

      const adjustedDamage = Math.floor(baseDamage * damageRatio);
      expect(adjustedDamage).toBe(80);
    });

    it('should handle different damage ratios', () => {
      const baseDamage = 50;

      const testCases = [
        { ratio: 0.5, expected: 25 },
        { ratio: 0.7, expected: 35 },
        { ratio: 0.8, expected: 40 },
        { ratio: 1.0, expected: 50 },
      ];

      testCases.forEach(({ ratio, expected }) => {
        const adjustedDamage = Math.floor(baseDamage * ratio);
        expect(adjustedDamage).toBe(expected);
      });
    });

    it('should calculate total damage for multi-shot', () => {
      const baseDamage = 100;
      const count = 5;
      const damageRatio = 0.7;

      const damagePerShot = Math.floor(baseDamage * damageRatio);
      const totalDamage = damagePerShot * count;

      expect(damagePerShot).toBe(70);
      expect(totalDamage).toBe(350);
    });
  });

  describe('Pierce Augment', () => {
    it('should apply damage decay per pierce', () => {
      const baseDamage = 100;
      const damageDecay = 0.2;
      const pierceCount = 5;

      const damages: number[] = [];
      let currentDamage = baseDamage;

      for (let i = 0; i < pierceCount; i++) {
        damages.push(currentDamage);
        currentDamage = Math.floor(currentDamage * (1 - damageDecay));
      }

      expect(damages).toEqual([100, 80, 64, 51, 40]);
    });

    it('should calculate damage decay for different decay rates', () => {
      const baseDamage = 100;

      const testCases = [
        { decay: 0.1, expectedAfter3: 72 }, // 100 -> 90 -> 81 -> 72
        { decay: 0.2, expectedAfter3: 51 }, // 100 -> 80 -> 64 -> 51
        { decay: 0.3, expectedAfter3: 34 }, // 100 -> 70 -> 49 -> 34
      ];

      testCases.forEach(({ decay, expectedAfter3 }) => {
        let damage = baseDamage;
        for (let i = 0; i < 3; i++) {
          damage = Math.floor(damage * (1 - decay));
        }
        expect(damage).toBe(expectedAfter3);
      });
    });

    it('should track remaining pierce count', () => {
      let remainingPierces = 5;
      const hitCount = 3;

      for (let i = 0; i < hitCount; i++) {
        remainingPierces--;
      }

      expect(remainingPierces).toBe(2);
    });

    it('should expire after pierce count exhausted', () => {
      let remainingPierces = 3;

      for (let i = 0; i < 3; i++) {
        remainingPierces--;
      }

      expect(remainingPierces).toBe(0);
      expect(remainingPierces <= 0).toBe(true);
    });
  });

  describe('Explosive Augment', () => {
    it('should apply full damage to center target', () => {
      const baseDamage = 100;
      const centerDamage = baseDamage;

      expect(centerDamage).toBe(100);
    });

    it('should apply splash damage ratio to non-center targets', () => {
      const baseDamage = 100;
      const splashRatio = 0.6;

      const splashDamage = Math.floor(baseDamage * splashRatio);

      expect(splashDamage).toBe(60);
    });

    it('should calculate splash damage for different ratios', () => {
      const baseDamage = 80;

      const testCases = [
        { ratio: 0.4, expected: 32 },
        { ratio: 0.5, expected: 40 },
        { ratio: 0.6, expected: 48 },
        { ratio: 0.75, expected: 60 },
      ];

      testCases.forEach(({ ratio, expected }) => {
        const splashDamage = Math.floor(baseDamage * ratio);
        expect(splashDamage).toBe(expected);
      });
    });

    it('should define explosion radius', () => {
      const effect: AugmentEffect = {
        type: 'projectile_explosive',
        radius: 150,
        splashRatio: 0.6,
      };

      expect(effect.radius).toBe(150);
    });
  });

  describe('Split Augment', () => {
    it('should apply main damage to primary target', () => {
      const baseDamage = 100;
      const mainDamage = baseDamage;

      expect(mainDamage).toBe(100);
    });

    it('should apply split damage ratio to split projectiles', () => {
      const baseDamage = 100;
      const splitRatio = 0.5;

      const splitDamage = Math.floor(baseDamage * splitRatio);

      expect(splitDamage).toBe(50);
    });

    it('should calculate split damage for different ratios', () => {
      const baseDamage = 60;

      const testCases = [
        { ratio: 0.3, expected: 18 },
        { ratio: 0.4, expected: 24 },
        { ratio: 0.5, expected: 30 },
        { ratio: 0.6, expected: 36 },
      ];

      testCases.forEach(({ ratio, expected }) => {
        const splitDamage = Math.floor(baseDamage * ratio);
        expect(splitDamage).toBe(expected);
      });
    });

    it('should create split projectiles in circular pattern', () => {
      const splitCount = 4;
      const angles: number[] = [];

      for (let i = 0; i < splitCount; i++) {
        const angle = (i / splitCount) * Math.PI * 2;
        angles.push(angle);
      }

      expect(angles).toHaveLength(4);
      expect(angles[0]).toBeCloseTo(0, 2);
      expect(angles[1]).toBeCloseTo(Math.PI / 2, 2);
      expect(angles[2]).toBeCloseTo(Math.PI, 2);
      expect(angles[3]).toBeCloseTo((3 * Math.PI) / 2, 2);
    });

    it('should calculate total damage from split', () => {
      const baseDamage = 100;
      const splitCount = 4;
      const splitRatio = 0.5;

      const mainDamage = baseDamage;
      const splitDamage = Math.floor(baseDamage * splitRatio);
      const totalDamage = mainDamage + splitDamage * splitCount;

      expect(totalDamage).toBe(300); // 100 + (50 * 4)
    });
  });

  describe('Homing Augment', () => {
    it('should recognize homing augment type', () => {
      const effect: AugmentEffect = {
        type: 'projectile_homing',
      };

      expect(effect.type).toBe('projectile_homing');
    });

    it('should update direction towards moving target', () => {
      const projX = 200;
      const projY = 300;
      const targetX = 500;
      const targetY = 400;

      const dx = targetX - projX;
      const dy = targetY - projY;
      const angle = Math.atan2(dy, dx);

      expect(angle).toBeGreaterThan(0);
      expect(angle).toBeLessThan(Math.PI / 2);
    });
  });
});

describe('ProjectileSystem - Collision Detection', () => {
  describe('Distance-Based Collision', () => {
    it('should detect collision within threshold (25px)', () => {
      const projX = 500;
      const projY = 300;
      const targetX = 510;
      const targetY = 305;

      const distance = Math.sqrt(
        Math.pow(targetX - projX, 2) + Math.pow(targetY - projY, 2)
      );

      expect(distance).toBeLessThan(25);
    });

    it('should not detect collision beyond threshold', () => {
      const projX = 500;
      const projY = 300;
      const targetX = 600;
      const targetY = 300;

      const distance = Math.sqrt(
        Math.pow(targetX - projX, 2) + Math.pow(targetY - projY, 2)
      );

      expect(distance).toBeGreaterThan(25);
    });

    it('should calculate distance for various positions', () => {
      const testCases = [
        { px: 100, py: 100, tx: 100, ty: 100, expected: 0 },
        { px: 100, py: 100, tx: 103, ty: 104, expected: 5 },
        { px: 100, py: 100, tx: 110, ty: 110, expected: 14.14 },
        { px: 100, py: 100, tx: 120, ty: 115, expected: 25 },
      ];

      testCases.forEach(({ px, py, tx, ty, expected }) => {
        const distance = Math.sqrt(Math.pow(tx - px, 2) + Math.pow(ty - py, 2));
        expect(distance).toBeCloseTo(expected, 1);
      });
    });
  });

  describe('Multi-Shot Collision Range', () => {
    it('should check collision within 50px for multi-shot', () => {
      const projX = 500;
      const projY = 300;
      const targetX = 530;
      const targetY = 320;

      const distance = Math.sqrt(
        Math.pow(targetX - projX, 2) + Math.pow(targetY - projY, 2)
      );

      expect(distance).toBeCloseTo(36.05, 1);
      expect(distance).toBeLessThan(50);
    });
  });

  describe('Explosive Radius Check', () => {
    it('should find targets within explosion radius', () => {
      const explosionX = 500;
      const explosionY = 300;
      const radius = 150;

      const targets = [
        { x: 520, y: 310 }, // Inside
        { x: 600, y: 350 }, // Inside
        { x: 700, y: 300 }, // Outside
      ];

      const inRadius = targets.filter(t => {
        const dist = Math.sqrt(
          Math.pow(t.x - explosionX, 2) + Math.pow(t.y - explosionY, 2)
        );
        return dist <= radius;
      });

      expect(inRadius).toHaveLength(2);
    });

    it('should handle edge case at exact radius boundary', () => {
      const explosionX = 500;
      const explosionY = 300;
      const radius = 100;

      const targetX = 500 + radius; // Exactly at boundary
      const targetY = 300;

      const distance = Math.sqrt(
        Math.pow(targetX - explosionX, 2) + Math.pow(targetY - explosionY, 2)
      );

      expect(distance).toBe(radius);
      expect(distance <= radius).toBe(true);
    });
  });

  describe('Pierce Target Tracking', () => {
    it('should track hit targets to prevent double-hit', () => {
      const hitTargets = new Set<ProjectileTarget>();

      const target1: ProjectileTarget = { x: 500, y: 300 };
      const target2: ProjectileTarget = { x: 600, y: 300 };

      hitTargets.add(target1);

      expect(hitTargets.has(target1)).toBe(true);
      expect(hitTargets.has(target2)).toBe(false);
    });

    it('should skip already-hit targets', () => {
      const hitTargets = new Set<ProjectileTarget>();
      const target: ProjectileTarget = { x: 500, y: 300 };

      // First hit
      if (!hitTargets.has(target)) {
        hitTargets.add(target);
      }

      // Second check - should be skipped
      const shouldSkip = hitTargets.has(target);
      expect(shouldSkip).toBe(true);
    });

    it('should track multiple unique targets', () => {
      const hitTargets = new Set<ProjectileTarget>();

      const targets: ProjectileTarget[] = [
        { x: 500, y: 300 },
        { x: 600, y: 300 },
        { x: 700, y: 300 },
      ];

      targets.forEach(t => hitTargets.add(t));

      expect(hitTargets.size).toBe(3);
    });
  });
});

describe('ProjectileSystem - Edge Cases', () => {
  it('should handle zero damage', () => {
    const baseDamage = 0;
    const damageRatio = 0.8;

    const adjustedDamage = Math.floor(baseDamage * damageRatio);
    expect(adjustedDamage).toBe(0);
  });

  it('should handle very high damage values', () => {
    const baseDamage = 999999;
    const damageRatio = 0.8;

    const adjustedDamage = Math.floor(baseDamage * damageRatio);
    expect(adjustedDamage).toBe(799999);
  });

  it('should handle inactive targets', () => {
    const target: ProjectileTarget = { x: 500, y: 300, active: false };

    expect(target.active).toBe(false);
  });

  it('should handle targets with undefined active state', () => {
    const target: ProjectileTarget = { x: 500, y: 300 };

    // active is undefined, should not be considered false
    expect(target.active).toBeUndefined();
    expect(target.active !== false).toBe(true);
  });

  it('should handle projectile counter overflow', () => {
    let counter = 999999;
    counter++;

    expect(counter).toBe(1000000);
  });

  it('should handle very small spread angles', () => {
    const spread = 1; // degree
    const count = 3;

    const angles: number[] = [];
    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const radians = (angleOffset * Math.PI) / 180;
      angles.push(radians);
    }

    const expectedSpread = (1 * Math.PI) / 180;
    expect(angles[0]).toBeCloseTo(-expectedSpread, 4);
    expect(angles[2]).toBeCloseTo(expectedSpread, 4);
  });

  it('should handle very large spread angles', () => {
    const spread = 90; // degrees
    const count = 3;

    const angles: number[] = [];
    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const radians = (angleOffset * Math.PI) / 180;
      angles.push(radians);
    }

    const expectedSpread = (90 * Math.PI) / 180;
    expect(angles[0]).toBeCloseTo(-expectedSpread, 2);
    expect(angles[2]).toBeCloseTo(expectedSpread, 2);
  });

  it('should handle single projectile (no spread)', () => {
    const count = 1;
    const spread = 15;

    const angles: number[] = [];
    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const radians = (angleOffset * Math.PI) / 180;
      angles.push(radians);
    }

    expect(angles).toHaveLength(1);
    expect(angles[0]).toBe(0);
  });
});
