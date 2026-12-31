import * as THREE from "three";
import type { Neighbour } from "./blocks";
import { estate as shader } from "./shaders";
import { setAttributes, type Stage, type Uniform } from "./stage";

const SLOPING = 1;
const HIPPED = 2;
const SHOPHOUSE = 3;

interface Options {
  neighbours: Neighbour[];
  /** Scene units per metre. */
  scale: number;
  sink: Uniform;
  /** Fades the buildings into the haze. */
  fade: Uniform;
  /** Extra haze on the left, behind the text. */
  hazeLeft?: boolean;
}

/** Surrounding buildings, extruded from real outlines. The shader draws their facades. */
export function addEstate(stage: Stage, parent: THREE.Object3D, o: Options) {
  const position: number[] = [];
  const normal: number[] = [];
  // Distance along the wall, share of the height (negative for roofs), building seed, kind.
  const surface: number[] = [];
  const vertex = (p: number[], n: number[], s: number[]) => {
    position.push(...p);
    normal.push(...n);
    surface.push(...s);
  };
  const unit = o.scale / 0.175;

  o.neighbours.forEach(([storeys, kind, outline], index) => {
    // Nothing where the camera stands.
    if (outline.some((v, i) => i % 2 && v * o.scale > 20)) return;
    const points: THREE.Vector2[] = [];
    for (let i = 0; i < outline.length; i += 2) {
      points.push(new THREE.Vector2(outline[i], outline[i + 1]).multiplyScalar(o.scale));
    }
    if (THREE.ShapeUtils.area(points) < 0) points.reverse();
    const after = (i: number) => points[(i + 1) % points.length];

    const extra = kind === SLOPING ? 8 : kind === HIPPED ? 0 : 1.2;
    const height = (3.6 + (storeys - 1) * 2.8 + extra) * o.scale;
    const topAt = kind === SLOPING ? slopingTop(points, height) : () => height;

    let along = 0;
    points.forEach((p, i) => {
      const q = after(i);
      const length = p.distanceTo(q);
      const n = [(q.y - p.y) / length, 0, -(q.x - p.x) / length];
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        const e = u ? q : p;
        const h = topAt(e);
        vertex([e.x, v * h, e.y], n, [along + u * length, h - v * h, index * 7.7, kind]);
      }
      along += length;
    });
    for (const triangle of THREE.ShapeUtils.triangulateShape(points, [])) {
      for (const i of triangle) {
        vertex([points[i].x, topAt(points[i]), points[i].y], [0, 1, 0], [0, -1, index, kind]);
      }
    }
    if (kind === HIPPED || kind === SHOPHOUSE) addHippedRoof(points, height, index);
  });

  function addHippedRoof(points: THREE.Vector2[], height: number, index: number) {
    const edges = points.map((p, i) => ({ p, q: points[(i + 1) % points.length] }));
    const { p, q } = edges.reduce((a, b) => (b.p.distanceTo(b.q) > a.p.distanceTo(a.q) ? b : a));
    const length = p.distanceTo(q);
    const [dx, dz] = [(q.x - p.x) / length, (q.y - p.y) / length];
    const cx = points.reduce((sum, v) => sum + v.x, 0) / points.length;
    const cz = points.reduce((sum, v) => sum + v.y, 0) / points.length;
    const halfWidth = Math.abs(THREE.ShapeUtils.area(points)) / length / 2 + 0.2 * unit;
    const halfLength = length / 2 + 0.2 * unit;
    const ridge = halfLength - halfWidth * 0.45;
    const eaves = height - 0.05 * unit;
    const top = height + 0.95 * unit;
    const at = (a: number, b: number, y: number) => [cx + dx * a - dz * b, y, cz + dz * a + dx * b];
    const mark = [0, -2, index, HIPPED];
    for (const side of [1, -1]) {
      const w = halfWidth * side;
      const slope = [
        at(-halfLength, w, eaves),
        at(halfLength, w, eaves),
        at(ridge, 0, top),
        at(-halfLength, w, eaves),
        at(ridge, 0, top),
        at(-ridge, 0, top),
      ];
      for (const v of slope) vertex(v, [-dz * side * 0.5, 0.86, dx * side * 0.5], mark);
      const end = [
        at(halfLength * side, halfWidth, eaves),
        at(halfLength * side, -halfWidth, eaves),
        at(ridge * side, 0, top),
      ];
      for (const v of end) vertex(v, [dx * side * 0.5, 0.86, dz * side * 0.5], mark);
    }
  }

  const geometry = setAttributes(new THREE.BufferGeometry(), {
    position: [position, 3],
    normal: [normal, 3],
    aS: [surface, 4],
  });
  stage.add(
    parent,
    geometry,
    stage.material(shader, {
      uY: o.sink,
      uFade: o.fade,
      uQ: { value: unit },
      uLeft: { value: o.hazeLeft === false ? 0 : 1 },
    }),
  );
}

/** Potong Pasir's sloping family: height halves along the block's longest direction. */
function slopingTop(points: THREE.Vector2[], height: number) {
  const axis = new THREE.Vector2(1, 0);
  let longest = 0;
  points.forEach((p, i) => {
    for (const q of points.slice(i + 1)) {
      const d = p.distanceTo(q);
      if (d <= longest) continue;
      longest = d;
      axis.subVectors(q, p).divideScalar(d);
    }
  });
  if (axis.x < 0) axis.negate();
  const t = points.map((p) => p.dot(axis));
  const [lo, hi] = [Math.min(...t), Math.max(...t)];
  return (p: THREE.Vector2) => height * (1 - 0.5 * ((p.dot(axis) - lo) / (hi - lo)));
}
