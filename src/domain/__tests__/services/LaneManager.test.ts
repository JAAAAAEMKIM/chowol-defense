import { describe, it, expect, beforeEach } from 'vitest';
import { LaneManager, type EnemyEntry } from '../../services/LaneManager';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import { LANE_Y, LANE_SUBLANES_Y } from '../../constants/BalanceConstants';
import type { Lane, EnemyType } from '../../interfaces/types';

function makeEntry(
  id: string,
  lane: Lane,
  x: number = 400,
  y: number = LANE_Y[lane],
  type: EnemyType = 'basic',
  hp: number = 50,
): EnemyEntry {
  const model = new EnemyModel({
    id,
    type,
    stats: { hp, speed: 100, atk: 5, atkRange: 60, xp: 10, score: 10 },
    lane,
    position: { x, y },
    isElite: false,
  });
  return { id, model, behavior: new BasicBehavior() };
}

describe('LaneManager — skeleton (R1.1)', () => {
  let lm: LaneManager;

  beforeEach(() => {
    lm = new LaneManager();
  });

  describe('add / remove / getEnemiesInLane', () => {
    it('addEnemy indexes by id and by lane', () => {
      const e = makeEntry('a', 'mid');
      lm.addEnemy(e);
      expect(lm.getAllEnemies().get('a')).toBe(e);
      expect(lm.getEnemiesInLane('mid').get('a')).toBe(e);
      expect(lm.countInLane('mid')).toBe(1);
      expect(lm.countInLane('top')).toBe(0);
      expect(lm.countInLane('bottom')).toBe(0);
    });

    it('removeEnemy clears both indices', () => {
      lm.addEnemy(makeEntry('a', 'mid'));
      lm.removeEnemy('a');
      expect(lm.getAllEnemies().has('a')).toBe(false);
      expect(lm.getEnemiesInLane('mid').has('a')).toBe(false);
      expect(lm.countInLane('mid')).toBe(0);
    });

    it('removeEnemy on unknown id is a no-op', () => {
      expect(() => lm.removeEnemy('missing')).not.toThrow();
    });

    it('getLaneOfEnemy returns the entry lane or null', () => {
      lm.addEnemy(makeEntry('a', 'top'));
      expect(lm.getLaneOfEnemy('a')).toBe('top');
      expect(lm.getLaneOfEnemy('missing')).toBeNull();
    });

    it('getEnemiesInLane returns separate maps for each lane', () => {
      lm.addEnemy(makeEntry('a', 'top'));
      lm.addEnemy(makeEntry('b', 'mid'));
      lm.addEnemy(makeEntry('c', 'bottom'));
      expect(lm.countInLane('top')).toBe(1);
      expect(lm.countInLane('mid')).toBe(1);
      expect(lm.countInLane('bottom')).toBe(1);
    });

    it('clearAll empties every index', () => {
      lm.addEnemy(makeEntry('a', 'top'));
      lm.addEnemy(makeEntry('b', 'mid'));
      lm.clearAll();
      expect(lm.getAllEnemies().size).toBe(0);
      expect(lm.countInLane('top')).toBe(0);
      expect(lm.countInLane('mid')).toBe(0);
      expect(lm.countInLane('bottom')).toBe(0);
    });
  });

  describe('moveEnemyToLane', () => {
    it('moves entry to the new lane map AND updates model.getLane()', () => {
      const e = makeEntry('a', 'mid');
      lm.addEnemy(e);
      lm.moveEnemyToLane('a', 'top');
      expect(lm.getEnemiesInLane('mid').has('a')).toBe(false);
      expect(lm.getEnemiesInLane('top').get('a')).toBe(e);
      expect(e.model.getLane()).toBe('top');
      expect(lm.getLaneOfEnemy('a')).toBe('top');
    });

    it('same-lane move is a no-op (still present)', () => {
      const e = makeEntry('a', 'mid');
      lm.addEnemy(e);
      lm.moveEnemyToLane('a', 'mid');
      expect(lm.getEnemiesInLane('mid').get('a')).toBe(e);
      expect(lm.countInLane('mid')).toBe(1);
    });

    it('unknown id is a no-op', () => {
      expect(() => lm.moveEnemyToLane('missing', 'top')).not.toThrow();
      expect(lm.countInLane('top')).toBe(0);
    });
  });

  describe('laneY', () => {
    it('returns LANE_Y proxy for each lane', () => {
      expect(lm.laneY('top')).toBe(LANE_Y.top);
      expect(lm.laneY('mid')).toBe(LANE_Y.mid);
      expect(lm.laneY('bottom')).toBe(LANE_Y.bottom);
    });
  });

  describe('virtualSublanes', () => {
    it('returns the 3 sublane y values (pure — does not advance pointer)', () => {
      expect(lm.virtualSublanes('top')).toEqual(LANE_SUBLANES_Y.top);
      expect(lm.virtualSublanes('mid')).toEqual(LANE_SUBLANES_Y.mid);
      expect(lm.virtualSublanes('bottom')).toEqual(LANE_SUBLANES_Y.bottom);
      // Calling it does not rotate the spawn pointer
      const y1 = lm.pickSpawnY('mid');
      lm.virtualSublanes('mid');
      lm.virtualSublanes('mid');
      const y2 = lm.pickSpawnY('mid');
      expect(y2).toBe(LANE_SUBLANES_Y.mid[1]);
      expect(y1).toBe(LANE_SUBLANES_Y.mid[0]);
    });
  });

  describe('pickSpawnY — round-robin', () => {
    it('3 consecutive picks hit all 3 virtual sublanes (in order)', () => {
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[0]);
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[1]);
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[2]);
    });

    it('4th pick wraps back to index 0', () => {
      lm.pickSpawnY('mid');
      lm.pickSpawnY('mid');
      lm.pickSpawnY('mid');
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[0]);
    });

    it('pointers are independent per lane', () => {
      expect(lm.pickSpawnY('top')).toBe(LANE_SUBLANES_Y.top[0]);
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[0]);
      expect(lm.pickSpawnY('bottom')).toBe(LANE_SUBLANES_Y.bottom[0]);
      // top advances to index 1 — mid pointer unaffected
      expect(lm.pickSpawnY('top')).toBe(LANE_SUBLANES_Y.top[1]);
      expect(lm.pickSpawnY('mid')).toBe(LANE_SUBLANES_Y.mid[1]);
    });
  });
});

describe('LaneManager — findBodyCollision (R1.2)', () => {
  let lm: LaneManager;

  beforeEach(() => {
    lm = new LaneManager();
  });

  it('returns the enemy when distance ≤ radius (hit)', () => {
    const e = makeEntry('a', 'mid', 400, LANE_Y.mid);
    lm.addEnemy(e);
    const hit = lm.findBodyCollision('mid', 400, LANE_Y.mid, 10);
    expect(hit).toBe(e);
  });

  it('returns null when distance > radius (miss)', () => {
    lm.addEnemy(makeEntry('a', 'mid', 400, LANE_Y.mid));
    const hit = lm.findBodyCollision('mid', 500, LANE_Y.mid, 10);
    expect(hit).toBeNull();
  });

  it('hits exactly at the boundary (dx² + dy² = radius²)', () => {
    lm.addEnemy(makeEntry('a', 'mid', 400, LANE_Y.mid));
    // Radius 5, target at (405, LANE_Y.mid) → dx=5, dy=0 → equal
    const hit = lm.findBodyCollision('mid', 405, LANE_Y.mid, 5);
    expect(hit?.id).toBe('a');
  });

  it('ignoreDying=true (default): dying enemy NOT hit', () => {
    const e = makeEntry('a', 'mid', 400, LANE_Y.mid);
    lm.addEnemy(e);
    e.model.enterDying(0);
    expect(lm.findBodyCollision('mid', 400, LANE_Y.mid, 10)).toBeNull();
  });

  it('ignoreDying=false: dying enemy IS hit (hp > 0)', () => {
    const e = makeEntry('a', 'mid', 400, LANE_Y.mid);
    lm.addEnemy(e);
    e.model.enterDying(0);
    const hit = lm.findBodyCollision('mid', 400, LANE_Y.mid, 10, false);
    expect(hit?.id).toBe('a');
  });

  it('ignoreDying=false: dead enemy (hp 0) NOT hit', () => {
    const e = makeEntry('a', 'mid', 400, LANE_Y.mid, 'basic', 10);
    lm.addEnemy(e);
    e.model.takeDamage(10);
    expect(e.model.isAlive()).toBe(false);
    expect(lm.findBodyCollision('mid', 400, LANE_Y.mid, 10, false)).toBeNull();
  });

  it('multiple candidates: returns the FIRST by insertion order', () => {
    const a = makeEntry('a', 'mid', 400, LANE_Y.mid);
    const b = makeEntry('b', 'mid', 401, LANE_Y.mid);
    const c = makeEntry('c', 'mid', 402, LANE_Y.mid);
    lm.addEnemy(a);
    lm.addEnemy(b);
    lm.addEnemy(c);
    // All within radius 10 of (400, LANE_Y.mid) — must return 'a' (first inserted)
    const hit = lm.findBodyCollision('mid', 400, LANE_Y.mid, 10);
    expect(hit?.id).toBe('a');
  });

  it('enemies in other lanes are ignored', () => {
    lm.addEnemy(makeEntry('a', 'top', 400, LANE_Y.top));
    lm.addEnemy(makeEntry('b', 'bottom', 400, LANE_Y.bottom));
    expect(lm.findBodyCollision('mid', 400, LANE_Y.top, 500)).toBeNull();
    expect(lm.findBodyCollision('mid', 400, LANE_Y.bottom, 500)).toBeNull();
  });

  it('caller-supplied body offset — LaneManager does not add its own offset', () => {
    // Caller has to pass the offset-adjusted y to test body hitboxes.
    const e = makeEntry('a', 'mid', 400, LANE_Y.mid);
    lm.addEnemy(e);
    // Shoot at (400, LANE_Y.mid - 40) with radius 10 — pure y=LANE_Y.mid miss
    expect(lm.findBodyCollision('mid', 400, LANE_Y.mid - 40, 10)).toBeNull();
    // Shoot at (400, LANE_Y.mid - 40) with radius 45 — hits
    expect(lm.findBodyCollision('mid', 400, LANE_Y.mid - 40, 45)?.id).toBe('a');
  });
});
