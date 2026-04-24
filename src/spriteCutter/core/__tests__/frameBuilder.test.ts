import { describe, it, expect } from 'vitest';
import { buildPlan, computeSheetSize, expandPingPong } from '../frameBuilder';
import type { CellRect } from '../sliceMath';

const CELLS: CellRect[] = [
  { row: 0, col: 0, x: 0,  y: 0, w: 50, h: 40 },
  { row: 0, col: 1, x: 50, y: 0, w: 50, h: 40 },
  { row: 0, col: 2, x: 100, y: 0, w: 50, h: 40 },
  { row: 0, col: 3, x: 150, y: 0, w: 50, h: 40 },
];

describe('buildPlan', () => {
  it('returns empty plan when no frames selected', () => {
    const plan = buildPlan(CELLS, []);
    expect(plan).toEqual({ cellW: 0, cellH: 0, ordered: [] });
  });

  it('picks only used frames and sorts by order', () => {
    const plan = buildPlan(CELLS, [
      { cellIndex: 0, used: true, order: 2 },
      { cellIndex: 1, used: false, order: 0 },
      { cellIndex: 2, used: true, order: 0 },
      { cellIndex: 3, used: true, order: 1 },
    ]);
    expect(plan.ordered).toHaveLength(3);
    expect(plan.ordered[0]).toBe(CELLS[2]);  // order 0
    expect(plan.ordered[1]).toBe(CELLS[3]);  // order 1
    expect(plan.ordered[2]).toBe(CELLS[0]);  // order 2
  });

  it('cellW/cellH uses max of selected cells', () => {
    const mixed: CellRect[] = [
      { row: 0, col: 0, x: 0, y: 0, w: 40, h: 30 },
      { row: 0, col: 1, x: 50, y: 0, w: 60, h: 50 },
    ];
    const plan = buildPlan(mixed, [
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
    ]);
    expect(plan.cellW).toBe(60);
    expect(plan.cellH).toBe(50);
  });

  it('ignores selections without matching cell', () => {
    const plan = buildPlan(CELLS, [
      { cellIndex: 99, used: true, order: 0 },
      { cellIndex: 0, used: true, order: 1 },
    ]);
    expect(plan.ordered).toHaveLength(1);
    expect(plan.ordered[0]).toBe(CELLS[0]);
  });

  it('supports duplicated cellIndex (same frame appears multiple times)', () => {
    const plan = buildPlan(CELLS, [
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
      { cellIndex: 0, used: true, order: 2 },  // cellIndex 0 복제
    ]);
    expect(plan.ordered).toHaveLength(3);
    expect(plan.ordered[0]).toBe(CELLS[0]);
    expect(plan.ordered[1]).toBe(CELLS[1]);
    expect(plan.ordered[2]).toBe(CELLS[0]);
  });
});

describe('expandPingPong', () => {
  it('expands [0,1,2,3] to [0,1,2,3,2,1]', () => {
    const result = expandPingPong([
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
      { cellIndex: 2, used: true, order: 2 },
      { cellIndex: 3, used: true, order: 3 },
    ]);
    expect(result.map((s) => s.cellIndex)).toEqual([0, 1, 2, 3, 2, 1]);
  });

  it('keeps 3-frame [0,1,2] as [0,1,2,1]', () => {
    const result = expandPingPong([
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
      { cellIndex: 2, used: true, order: 2 },
    ]);
    expect(result.map((s) => s.cellIndex)).toEqual([0, 1, 2, 1]);
  });

  it('returns as-is for <3 frames', () => {
    const two = [
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
    ];
    expect(expandPingPong(two).map((s) => s.cellIndex)).toEqual([0, 1]);
    const one = [{ cellIndex: 0, used: true, order: 0 }];
    expect(expandPingPong(one).map((s) => s.cellIndex)).toEqual([0]);
  });

  it('ignores used=false', () => {
    const result = expandPingPong([
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: false, order: 1 },
      { cellIndex: 2, used: true, order: 2 },
      { cellIndex: 3, used: true, order: 3 },
    ]);
    expect(result.map((s) => s.cellIndex)).toEqual([0, 2, 3, 2]);
  });

  it('orders are sequential (0..len-1)', () => {
    const result = expandPingPong([
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
      { cellIndex: 2, used: true, order: 2 },
      { cellIndex: 3, used: true, order: 3 },
    ]);
    // buildPlan 이 order 기준 정렬하므로 strictly monotonic 이어야 함
    expect(result.map((s) => s.order)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('computeSheetSize', () => {
  it('returns zero for empty plan', () => {
    expect(computeSheetSize({ cellW: 0, cellH: 0, ordered: [] })).toEqual({ width: 0, height: 0 });
  });

  it('returns cellW * count × cellH', () => {
    const plan = buildPlan(CELLS, [
      { cellIndex: 0, used: true, order: 0 },
      { cellIndex: 1, used: true, order: 1 },
      { cellIndex: 2, used: true, order: 2 },
    ]);
    expect(computeSheetSize(plan)).toEqual({ width: 150, height: 40 });
  });
});
