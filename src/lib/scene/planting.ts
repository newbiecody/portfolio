import * as THREE from "three";
import type { Tree } from "./blocks";
import { noise, type Vec3 } from "./math";
import { planting as shader } from "./shaders";
import { setAttributes, type Stage, type Uniform } from "./stage";

/** Triangles for one kind of plant. `shade` is leaf brightness, or -1 for bark. */
interface Mesh {
  position: number[];
  normal: number[];
  shade: number[];
}
type Blob = [...centre: Vec3, radius: number];

const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [1, 1],
  [-1, 1],
];
const vec = (v: Vec3) => new THREE.Vector3(...v);
const TAU = Math.PI * 2;

function leaf(
  mesh: Mesh,
  c: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  shade: number,
  n: THREE.Vector3,
) {
  for (const [x, y] of CORNERS) {
    mesh.position.push(c.x + a.x * x + b.x * y, c.y + a.y * x + b.y * y, c.z + a.z * x + b.z * y);
    mesh.shade.push(shade);
    mesh.normal.push(n.x, n.y, n.z);
  }
}

/** Six-sided tapering branch. */
function limb(mesh: Mesh, from: Vec3, to: Vec3, r0: number, r1: number) {
  const [a, b] = [vec(from), vec(to)];
  const d = b.clone().sub(a).normalize();
  const s = new THREE.Vector3(d.y, -d.x, 0.2).normalize();
  const t = d.clone().cross(s);
  const rim = (angle: number, r: number, o: THREE.Vector3) =>
    o
      .clone()
      .addScaledVector(s, Math.cos(angle) * r)
      .addScaledVector(t, Math.sin(angle) * r);
  for (let i = 0; i < 6; i++) {
    const f = (i / 6) * TAU;
    const g = ((i + 1) / 6) * TAU;
    const n = rim((f + g) / 2, 1, new THREE.Vector3());
    const quad = [
      rim(f, r0, a),
      rim(g, r0, a),
      rim(g, r1, b),
      rim(f, r0, a),
      rim(g, r1, b),
      rim(f, r1, b),
    ];
    for (const v of quad) {
      mesh.position.push(v.x, v.y, v.z);
      mesh.shade.push(-1);
      mesh.normal.push(n.x, n.y, n.z);
    }
  }
}

/** Scatter leaves over the surface of a few blobs. */
function crown(
  mesh: Mesh,
  blobs: Blob[],
  leaves: number,
  size: number,
  flat: number,
  seed: number,
) {
  const [q, u, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < leaves; i++) {
    const [x, y, z, radius] = blobs[i % blobs.length];
    const angle = noise(i, 33 + seed) * TAU;
    const h = noise(i, 34 + seed) * 2 - 1;
    const e = Math.sqrt(1 - h * h);
    const r = radius * (0.74 + 0.3 * noise(i, 35 + seed));
    const [cos, sin] = [Math.cos(angle) * e, Math.sin(angle) * e];
    const n = new THREE.Vector3(cos, h * 1.1 + 0.25, sin).normalize();
    q.set(x + cos * r, y + h * r * flat, z + sin * r);
    u.set(noise(i, 36) - 0.5, noise(i, 37) * 0.6 - 0.3, noise(i, 38) - 0.5)
      .normalize()
      .multiplyScalar(size * (0.7 + noise(i, 40) * 0.6));
    w.set(noise(i, 39) - 0.5, noise(i, 41) - 0.5, noise(i, 42) - 0.5)
      .cross(u)
      .normalize()
      .multiplyScalar(size * 0.75);
    leaf(mesh, q, u, w, 0.35 + 0.45 * (h * 0.5 + 0.5) + 0.2 * noise(i, 43), n);
  }
}

function rainTree(mesh: Mesh) {
  const blobs = Array.from({ length: 15 }, (_, i): Blob => {
    const a = i * 2.4;
    const d = Math.sqrt((i + 0.4) / 15) * 2.1;
    const y = 2.5 + 0.75 * (1 - d / 2.4) + noise(i, 31) * 0.35;
    return [Math.cos(a) * d, y, Math.sin(a) * d * 0.85, 0.78 + noise(i, 32) * 0.4];
  });
  crown(mesh, blobs, 4200, 0.05, 0.55, 0);
  limb(mesh, [0, 0, 0], [0.05, 1.3, 0], 0.13, 0.09);
  for (const [x, y, z] of blobs.filter((_, i) => i % 2)) {
    limb(mesh, [0.05, 1.25, 0], [x * 0.8, y - 0.1, z * 0.8], 0.06, 0.02);
  }
}

function roundTree(mesh: Mesh) {
  const blobs = Array.from({ length: 8 }, (_, i): Blob => {
    const a = i * 2.4;
    const d = Math.sqrt((i + 0.2) / 8) * 0.85;
    const y = 2 + 0.55 * Math.sin(i * 1.7);
    return [Math.cos(a) * d, y, Math.sin(a) * d, 0.68 + noise(i, 51) * 0.25];
  });
  crown(mesh, blobs, 2600, 0.05, 0.9, 7);
  limb(mesh, [0, 0, 0], [0, 1.4, 0], 0.09, 0.06);
  for (const [x, y, z] of blobs.slice(0, 5)) {
    limb(mesh, [0, 1.2, 0], [x * 0.8, y, z * 0.8], 0.045, 0.015);
  }
}

function palm(mesh: Mesh) {
  let [x, y] = [0, 0];
  for (let i = 0; i < 7; i++) {
    const next: Vec3 = [0.035 * Math.sin(i * 0.8), y + 0.29, 0];
    limb(mesh, [x, y, 0], next, 0.075 - 0.004 * i, 0.071 - 0.004 * i);
    [x, y] = next;
  }
  for (let f = 0; f < 15; f++) {
    const a = (f / 15) * TAU + noise(f, 61) * 0.3;
    const rise = 0.75 - (0.95 * (f % 3)) / 2;
    const length = 1.05 + 0.2 * noise(f, 62);
    const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const direction = new THREE.Vector3(Math.cos(a), rise, Math.sin(a)).normalize();
    let p = new THREE.Vector3(x, y, 0);
    for (let s = 0; s < 9; s++) {
      const next = p.clone().addScaledVector(direction, length / 9);
      const width = 0.24 * Math.sin(((s + 1.3) / 10.4) * 3.14);
      for (const side of [1, -1]) {
        const tip = across.clone().multiplyScalar(side * width);
        tip.y -= width * 0.55;
        const centre = p.clone().lerp(next, 0.5).addScaledVector(tip, 0.5);
        const spine = next.clone().sub(p).multiplyScalar(0.42);
        const n = new THREE.Vector3(direction.x * 0.3, 1, direction.z * 0.3).normalize();
        leaf(mesh, centre, spine, tip.multiplyScalar(0.5), 0.45 + 0.4 * noise(f * 9 + s, 63), n);
      }
      p = next;
      direction.y -= 0.17;
      direction.normalize();
    }
  }
}

function shrub(mesh: Mesh) {
  const blobs: Blob[] = [
    [0, 0.09, 0, 0.13],
    [0.1, 0.08, 0.05, 0.1],
    [-0.09, 0.08, -0.05, 0.1],
  ];
  crown(mesh, blobs, 150, 0.024, 0.8, 11);
}

/** Build each kind once, then return a function that plants a list of trees. */
export function createPlanter(stage: Stage) {
  const kinds = [rainTree, roundTree, palm, shrub].map((grow) => {
    const mesh: Mesh = { position: [], normal: [], shade: [] };
    grow(mesh);
    return mesh;
  });
  const SIZE = [1, 1, 1, 1.5];

  return (parent: THREE.Object3D, trees: Tree[], scale: number, sink: Uniform) => {
    kinds.forEach((mesh, kind) => {
      const mine = trees.filter((t) => t[4] === kind);
      if (!mine.length) return;
      const geometry = setAttributes(new THREE.InstancedBufferGeometry(), {
        position: [mesh.position, 3],
        normal: [mesh.normal, 3],
        aC: [mesh.shade, 1],
      });
      geometry.instanceCount = mine.length;
      const placed = mine.flatMap(([x, z, size, turn]) => [
        x * scale,
        z * scale,
        (size * SIZE[kind] * scale) / 0.175,
        turn,
      ]);
      geometry.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(placed), 4));
      stage.add(parent, geometry, stage.material(shader, { uY: sink, uK: { value: kind } }));
    });
  };
}
export type Planter = ReturnType<typeof createPlanter>;
