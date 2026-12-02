import { describe, expect, it } from 'vitest';
import { cellSlot, cellXY, fillTop, makeGrid, rowOrder } from './grid';

describe('makeGrid', () => {
  it('rounds up so the viewport is fully covered', () => {
    const g = makeGrid(1441, 901, 2);
    expect(g.cols).toBe(721);
    expect(g.rows).toBe(451);
    expect(g.total).toBe(721 * 451);
  });
});

describe('rowOrder', () => {
  it('is a permutation of every column', () => {
    const order = rowOrder(12, 960);
    expect([...order].sort((a, b) => a - b)).toEqual([...Array(960).keys()]);
  });

  it('is the same for the same row and width', () => {
    expect(rowOrder(5, 720)).toEqual(rowOrder(5, 720));
  });

  it('differs between rows, so the surface looks organic', () => {
    expect(rowOrder(5, 720)).not.toEqual(rowOrder(6, 720));
  });
});

describe('cell placement', () => {
  const g = makeGrid(100, 50, 2);

  it('fills from the bottom row up', () => {
    expect(cellSlot(0, g)).toEqual({ row: 0, k: 0 });
    expect(cellSlot(g.cols, g)).toEqual({ row: 1, k: 0 });
    expect(cellXY(0, 0, g)).toEqual({ x: 0, y: 48 });
  });

  it('reports the top of the completed rows', () => {
    expect(fillTop(0, g)).toBe(50);
    expect(fillTop(g.cols * 10 + 3, g)).toBe(30);
    expect(fillTop(g.total, g)).toBe(0);
  });
});
