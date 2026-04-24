import { describe, it, expect } from 'vitest';
import { computeCells } from '../sliceMath';

describe('computeCells', () => {
  it('returns single cell when 1×1 grid with no offset/gap', () => {
    const cells = computeCells({
      imageW: 100, imageH: 80,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 1, cols: 1, gapX: 0, gapY: 0,
    });
    expect(cells).toEqual([{ row: 0, col: 0, x: 0, y: 0, w: 100, h: 80 }]);
  });

  it('splits row-major with integer cell sizes', () => {
    const cells = computeCells({
      imageW: 320, imageH: 80,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 1, cols: 4, gapX: 0, gapY: 0,
    });
    expect(cells).toHaveLength(4);
    expect(cells[0]).toEqual({ row: 0, col: 0, x: 0, y: 0, w: 80, h: 80 });
    expect(cells[3]).toEqual({ row: 0, col: 3, x: 240, y: 0, w: 80, h: 80 });
  });

  it('applies offsets (inset usable area)', () => {
    const cells = computeCells({
      imageW: 340, imageH: 100,
      offsetLeft: 5, offsetTop: 10, offsetRight: 15, offsetBottom: 20,
      rows: 1, cols: 4, gapX: 0, gapY: 0,
    });
    // usable 320×70, cellW=80 cellH=70
    expect(cells[0]).toEqual({ row: 0, col: 0, x: 5, y: 10, w: 80, h: 70 });
    expect(cells[3]).toEqual({ row: 0, col: 3, x: 245, y: 10, w: 80, h: 70 });
  });

  it('applies gaps between cells', () => {
    // usable 100 wide, 3 cols, gapX 5 → 3 gaps 는 2개 사이 × 5 = 10 총 gap
    // cellW = (100 - 10) / 3 = 30
    const cells = computeCells({
      imageW: 100, imageH: 30,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 1, cols: 3, gapX: 5, gapY: 0,
    });
    expect(cells[0].x).toBe(0);
    expect(cells[0].w).toBe(30);
    expect(cells[1].x).toBe(35);  // 30 + gap 5
    expect(cells[1].w).toBe(30);
    expect(cells[2].x).toBe(70);
    expect(cells[2].w).toBe(30);
  });

  it('2D grid produces rows * cols cells in row-major order', () => {
    const cells = computeCells({
      imageW: 160, imageH: 80,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 2, cols: 4, gapX: 0, gapY: 0,
    });
    expect(cells).toHaveLength(8);
    expect(cells[0]).toMatchObject({ row: 0, col: 0 });
    expect(cells[3]).toMatchObject({ row: 0, col: 3 });
    expect(cells[4]).toMatchObject({ row: 1, col: 0 });
    expect(cells[7]).toMatchObject({ row: 1, col: 3 });
  });

  it('cell sizes account for both gapX and gapY in 2D', () => {
    // usable 100×100, 2 rows 2 cols, gap 10 → cellW=45, cellH=45
    const cells = computeCells({
      imageW: 100, imageH: 100,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 2, cols: 2, gapX: 10, gapY: 10,
    });
    expect(cells[0]).toEqual({ row: 0, col: 0, x: 0, y: 0, w: 45, h: 45 });
    expect(cells[1]).toEqual({ row: 0, col: 1, x: 55, y: 0, w: 45, h: 45 });
    expect(cells[2]).toEqual({ row: 1, col: 0, x: 0, y: 55, w: 45, h: 45 });
    expect(cells[3]).toEqual({ row: 1, col: 1, x: 55, y: 55, w: 45, h: 45 });
  });

  it('returns empty array when rows=0 or cols=0', () => {
    expect(computeCells({
      imageW: 100, imageH: 100,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 0, cols: 4, gapX: 0, gapY: 0,
    })).toEqual([]);
    expect(computeCells({
      imageW: 100, imageH: 100,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 4, cols: 0, gapX: 0, gapY: 0,
    })).toEqual([]);
  });

  it('returns empty array when offsets exceed image size', () => {
    expect(computeCells({
      imageW: 10, imageH: 10,
      offsetLeft: 6, offsetTop: 0, offsetRight: 5, offsetBottom: 0,
      rows: 1, cols: 1, gapX: 0, gapY: 0,
    })).toEqual([]);
  });

  it('returns empty array when gaps consume all usable space', () => {
    // usable 30, 4 cols, gap 10 → 3 gaps × 10 = 30 → cellW=0
    expect(computeCells({
      imageW: 30, imageH: 30,
      offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
      rows: 1, cols: 4, gapX: 10, gapY: 0,
    })).toEqual([]);
  });
});
