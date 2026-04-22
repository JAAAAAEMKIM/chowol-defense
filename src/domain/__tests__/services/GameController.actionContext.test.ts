import { describe, it, expect, beforeEach } from 'vitest';
import { GameController } from '../../services/GameController';
import type { GameEvent } from '../../services/GameController';
import { EnemyModel } from '../../models/EnemyModel';
import { BasicBehavior } from '../../behaviors/BasicBehavior';
import type { IEnemyActionContext } from '../../interfaces/IEnemyActionContext';

// B1 리팩토링 시 도입된 createActionContext 팩토리에 대한 직접 단위 검증.
// Behavior 통합 테스트가 간접 검증하지만, 팩토리 메서드 자체의 계약이
// (주입된 events/toRemove 에 대해 정확히 부작용을 누적하는지) 보장되어야 함.
describe('GameController.createActionContextForTest', () => {
  let gc: GameController;
  let events: GameEvent[];
  let toRemove: string[];
  let ctx: IEnemyActionContext;
  const ENEMY_ID = 'test-enemy-1';

  function injectBasicEnemy(id = ENEMY_ID, lane: 'top' | 'mid' | 'bottom' = 'mid') {
    const LANE_Y: Record<string, number> = { top: 300, mid: 468, bottom: 636 };
    const model = new EnemyModel({
      id,
      type: 'basic',
      stats: { hp: 50, speed: 100, atk: 5, atkRange: 60, xp: 10, score: 10 },
      lane,
      position: { x: 400, y: LANE_Y[lane] },
      isElite: false,
    });
    gc.injectEnemyForTest(id, model, new BasicBehavior());
  }

  beforeEach(() => {
    gc = new GameController({ heroType: 'knight', practiceMode: true });
    events = [];
    toRemove = [];
    ctx = gc.createActionContextForTest(events, toRemove);
  });

  describe('moveEnemy', () => {
    it('known enemy: invokes model.move without emitting events', () => {
      injectBasicEnemy();
      ctx.moveEnemy(ENEMY_ID, 100);
      expect(events).toEqual([]);
    });

    it('unknown enemy id: no-op (no throw)', () => {
      expect(() => ctx.moveEnemy('missing', 100)).not.toThrow();
      expect(events).toEqual([]);
    });
  });

  describe('attackGate', () => {
    it('emits gate_damaged event with damage and remainingHp', () => {
      injectBasicEnemy();
      ctx.attackGate(ENEMY_ID, 100);
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe('gate_damaged');
      if (events[0].type === 'gate_damaged') {
        expect(events[0].damage).toBeGreaterThan(0);
        expect(typeof events[0].remainingHp).toBe('number');
      }
    });
  });

  describe('shiftLane', () => {
    it('emits lane_shift with toLane', () => {
      injectBasicEnemy(ENEMY_ID, 'mid');
      ctx.shiftLane(ENEMY_ID, 'top');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: 'lane_shift', enemyId: ENEMY_ID, toLane: 'top' });
    });

    it('unknown enemy id: no event emitted', () => {
      ctx.shiftLane('missing', 'top');
      expect(events).toEqual([]);
    });
  });

  describe('activateBerserk', () => {
    it('emits berserk event', () => {
      injectBasicEnemy();
      ctx.activateBerserk(ENEMY_ID, 1.5, 1.5);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: 'berserk', enemyId: ENEMY_ID });
    });

    it('unknown enemy id: no event emitted', () => {
      ctx.activateBerserk('missing', 1.5, 1.5);
      expect(events).toEqual([]);
    });
  });

  describe('spawnClone', () => {
    it('emits clone_spawned with parent and new clone id', () => {
      injectBasicEnemy();
      ctx.spawnClone(ENEMY_ID, { position: { x: 500, y: 468 }, lane: 'mid' });
      const cloneEvents = events.filter(e => e.type === 'clone_spawned');
      expect(cloneEvents).toHaveLength(1);
      if (cloneEvents[0].type === 'clone_spawned') {
        expect(cloneEvents[0].parentId).toBe(ENEMY_ID);
        expect(cloneEvents[0].cloneId).toMatch(new RegExp(`^clone_${ENEMY_ID}_`));
      }
    });

    it('unknown parent id: no event emitted', () => {
      ctx.spawnClone('missing', { position: { x: 500, y: 468 }, lane: 'mid' });
      expect(events).toEqual([]);
    });
  });

  describe('emitReflectStart / emitReflectEnd', () => {
    it('emitReflectStart pushes reflect_start event', () => {
      ctx.emitReflectStart(ENEMY_ID);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: 'reflect_start', enemyId: ENEMY_ID });
    });

    it('emitReflectEnd pushes reflect_end event', () => {
      ctx.emitReflectEnd(ENEMY_ID);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: 'reflect_end', enemyId: ENEMY_ID });
    });
  });

  describe('createPortal', () => {
    it('emits portal_created with position + lane', () => {
      ctx.createPortal(ENEMY_ID, { x: 700, y: 468 }, 'mid');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'portal_created',
        enemyId: ENEMY_ID,
        position: { x: 700, y: 468 },
        lane: 'mid',
      });
    });
  });

  describe('splitEnemy', () => {
    it('emits enemy_split with child ids matching children count', () => {
      injectBasicEnemy();
      ctx.splitEnemy(ENEMY_ID, [
        { type: 'basic', stats: { hp: 10, speed: 100, atk: 0, atkRange: 60, xp: 5, score: 5 }, lane: 'mid', position: { x: 400, y: 468 } },
        { type: 'basic', stats: { hp: 10, speed: 100, atk: 0, atkRange: 60, xp: 5, score: 5 }, lane: 'mid', position: { x: 420, y: 468 } },
      ]);
      const splitEvents = events.filter(e => e.type === 'enemy_split');
      expect(splitEvents).toHaveLength(1);
      if (splitEvents[0].type === 'enemy_split') {
        expect(splitEvents[0].parentId).toBe(ENEMY_ID);
        expect(splitEvents[0].childIds).toHaveLength(2);
      }
    });
  });

  describe('context isolation', () => {
    it('두 번째 context 호출은 서로 다른 events/toRemove 배열에 쓰기', () => {
      const events2: GameEvent[] = [];
      const toRemove2: string[] = [];
      const ctx2 = gc.createActionContextForTest(events2, toRemove2);

      ctx.emitReflectStart('A');
      ctx2.emitReflectEnd('B');

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ type: 'reflect_start', enemyId: 'A' });
      expect(events2).toHaveLength(1);
      expect(events2[0]).toMatchObject({ type: 'reflect_end', enemyId: 'B' });
      // Cross-reference: first events array must NOT include second context's event
      expect(events.some(e => e.type === 'reflect_end')).toBe(false);
    });
  });
});
