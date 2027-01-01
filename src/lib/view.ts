/** How the scene maps onto the viewport: screen = offset + map × scale (CSS px). */
export interface View {
  scale: number;
  ox: number;
  oy: number;
}

/**
 * Cover the viewport with the scene (like CSS object-fit: cover), keeping the focus
 * point as close to the center as the crop allows.
 */
export function coverView(
  viewport: { width: number; height: number },
  scene: { width: number; height: number },
  focus: { x: number; y: number },
): View {
  const scale = Math.max(viewport.width / scene.width, viewport.height / scene.height);
  const w = scene.width * scale;
  const h = scene.height * scale;
  const clamp = (v: number, min: number) => Math.min(0, Math.max(min, v));
  return {
    scale,
    ox: clamp(viewport.width / 2 - focus.x * w, viewport.width - w),
    oy: clamp(viewport.height / 2 - focus.y * h, viewport.height - h),
  };
}
