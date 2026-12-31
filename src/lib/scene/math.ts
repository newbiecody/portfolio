export type Vec3 = [number, number, number];

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Smoothstep: 0 below `a`, 1 above `b`, eased in between. */
export function smooth(a: number, b: number, x: number) {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
}

/** Repeatable pseudo-random number in [0, 1), so every visit gets the same layout. */
export function noise(i: number, seed: number) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
