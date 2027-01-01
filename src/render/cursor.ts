export interface Pointer {
  x: number;
  y: number;
  active: boolean;
}

export interface Cursor {
  radius: number;
  push: number;
}

/**
 * How hard the cursor pushes something at (x, y), per px of its offset from the cursor; 0 out
 * of reach. Multiply by the spring's stiffness: then light and stiff particles are held off at
 * the same distance, and the cursor clears one clean circle.
 */
export function cursorPush(x: number, y: number, pointer: Pointer, cursor: Cursor): number {
  if (!pointer.active) return 0;
  const d = Math.hypot(x - pointer.x, y - pointer.y);
  if (d >= cursor.radius || d < 0.1) return 0;
  const falloff = 1 - d / cursor.radius;
  return (cursor.push * falloff * falloff) / d;
}
