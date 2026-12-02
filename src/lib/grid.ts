import { mulberry32 } from './prng';

export interface Grid {
  /** Viewport size in CSS px. */
  width: number;
  height: number;
  /** Cell size in CSS px. */
  cell: number;
  cols: number;
  rows: number;
  total: number;
}

/**
 * Split the viewport into square cells. Rounds up, so the last column and
 * the top row may be cut off and the screen ends fully covered.
 */
export function makeGrid(width: number, height: number, cell: number): Grid {
  const cols = Math.max(1, Math.ceil(width / cell));
  const rows = Math.max(1, Math.ceil(height / cell));
  return { width, height, cell, cols, rows, total: cols * rows };
}

/** Seed for a row's shuffle, mixing the row index and the column count. */
export function rowSeed(row: number, cols: number): number {
  let h = Math.imul(row + 1, 0x9e3779b1) ^ Math.imul(cols, 0x85ebca6b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** The order in which a row's columns light up: a seeded Fisher–Yates shuffle. */
export function rowOrder(row: number, cols: number): Uint32Array {
  const order = new Uint32Array(cols);
  for (let i = 0; i < cols; i++) order[i] = i;
  const rand = mulberry32(rowSeed(row, cols));
  for (let i = cols - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

/** Row (counted from the bottom) and position within that row's order, for cell index i (0-based). */
export function cellSlot(i: number, grid: Grid): { row: number; k: number } {
  return { row: Math.floor(i / grid.cols), k: i % grid.cols };
}

/** Top-left corner, in CSS px, of a cell given its row (from the bottom) and column. */
export function cellXY(row: number, col: number, grid: Grid): { x: number; y: number } {
  return { x: col * grid.cell, y: grid.height - (row + 1) * grid.cell };
}

/** Distance from the viewport top to the top of the completed lime rows, in CSS px (never negative). */
export function fillTop(filled: number, grid: Grid): number {
  const fullRows = Math.floor(filled / grid.cols);
  return Math.max(0, grid.height - fullRows * grid.cell);
}
