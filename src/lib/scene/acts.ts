import type * as THREE from "three";
import type { Period } from "./time";

/** What the visitor is doing to the block. Quiet (all null) once the pieces start to fly apart. */
export interface Touch {
  /** Where the mouse points in the air just in front of the block, on or beside it. Or null. */
  near: THREE.Vector3 | null;
  /** Mouse position on the block's front, or null. Always null on touch screens. */
  at: THREE.Vector3 | null;
  /** The piece under `at`, as an index into `block.flats`. */
  flat: number | null;
  /** Mouse speed over the block, in scene units per second, smoothed. */
  speed: number;
  /** A tap or click, set for one frame only. Swipes that scroll the page don't count. */
  tap: { at: THREE.Vector3; flat: number } | null;
  /** Seconds since the visitor last touched the block. For showing what it does unprompted. */
  idle: number;
}

/** Everything an act may read each frame, and the two things it may write. */
export interface Now {
  t: number;
  dt: number;
  /** Seconds since this block appeared. */
  age: number;
  /** The visitor asked for reduced motion: jump to end states, nothing moves by itself. */
  still: boolean;
  /** 1 while the block stands whole, 0 before the pieces have moved visibly apart. */
  whole: number;
  /** How much of each period there is. They add up to 1 and cross over in about a second. */
  mood: Record<Period, number>;
  touch: Touch;
  camera: THREE.PerspectiveCamera;
  /** Written by acts: window light wanted per piece, 0 to 1. Reset every frame, so take the max. */
  lights: Float32Array;
}

/** One time of day's activity. Meshes go in `block.group`, which is thrown away with the block. */
export interface Act {
  update(now: Now): void;
}
