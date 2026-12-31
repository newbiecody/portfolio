import * as THREE from "three";
import type { Neighbour, Tree } from "./blocks";
import { addEstate } from "./estate";
import { clamp, mix, noise, smooth, type Vec3 } from "./math";
import { FREE_LOTS, TOTAL_LOTS } from "./occupancy";
import type { Planter } from "./planting";
import { car as carShader, carShadow, LOT_SCALE } from "./shaders";
import { setAttributes, type Stage } from "./stage";

// Metres from here on, x to the right and z towards the viewer. The white lines are drawn in the
// `ground` shader and have to match ROWS. The real 99 lots are spread over several courtyards.
const LOT_WIDTH = 2.4;
const LEFT_EDGE = -22.8;
const LANE_X = 26.4;
const ROAD_Z = 34;
/** Six rows: centre, which way the cars face, and the aisle they use. */
const ROWS = [
  { z: -21.9, facing: 1, aisle: -16.2 },
  { z: -10.5, facing: -1, aisle: -16.2 },
  { z: -5.7, facing: 1, aisle: 0 },
  { z: 5.7, facing: -1, aisle: 0 },
  { z: 10.5, facing: 1, aisle: 16.2 },
  { z: 21.9, facing: -1, aisle: 16.2 },
];

export interface Car {
  x: number;
  z: number;
  facing: number;
  /** The way out: along the aisle, down the side lane, onto the road. */
  path: [number, number][];
  /** Distance along the path at each corner. */
  marks: number[];
  length: number;
  /** Lower ranks stay longest. */
  rank: number;
  r: number[];
  /** Metres driven from the lot. 0 is parked. */
  driven: number;
  leaving: boolean;
  wanted: boolean;
  /** Seconds to wait, so they don't all move at once. */
  hold: number;
  /** 1 when coming in, so it swings round and reverses into the lot. */
  reversing: number;
  /** Size, 0 to 1, while a piece turns into a car. */
  formed: number;
}

function createCars() {
  const cars: Car[] = [];
  for (const row of ROWS) {
    for (let lot = 1; lot < 18; lot++) {
      if (row.facing > 0 && lot === 9) continue; // planted island
      const r = [0, 1, 2, 3].map((s) => noise(cars.length, 70 + s));
      const x = LEFT_EDGE + LOT_WIDTH * (lot + 0.5);
      const aisle = row.aisle - 0.6 * row.facing;
      const lane = LANE_X + (r[2] - 0.5) * 2;
      const turn = r[1] < 0.5 ? -1 : 1;
      const road = ROAD_Z + turn * 1.8;
      const path: [number, number][] = [
        [x, row.z],
        [x, aisle],
        [lane, aisle],
        [lane, road],
        [LANE_X - turn * 46, road],
      ];
      const marks = [0];
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        marks.push(marks[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      cars.push({
        x,
        z: row.z,
        facing: row.facing,
        path,
        marks,
        length: marks[marks.length - 1],
        r,
        rank: 0,
        driven: 0,
        leaving: false,
        wanted: false,
        hold: 0,
        reversing: 0,
        formed: 0,
      });
    }
  }
  [...cars].sort((a, b) => a.r[0] - b.r[0]).forEach((c, rank) => (c.rank = rank));
  return cars;
}

function pointAt({ path, marks, length }: Car, distance: number): [number, number] {
  const d = clamp(distance, 0, length);
  let i = 1;
  while (i < marks.length - 1 && d > marks[i]) i++;
  const k = (d - marks[i - 1]) / (marks[i] - marks[i - 1] || 1);
  return [mix(path[i - 1][0], path[i][0], k), mix(path[i - 1][1], path[i][1], k)];
}

/** `pointAt`, averaged over a car length so corners come out round. */
function smoothPointAt(c: Car, d: number): [number, number] {
  let [x, z] = [0, 0];
  for (const o of [-1.8, -0.6, 0.6, 1.8]) {
    const p = pointAt(c, d + (d < 1.8 ? (o * d) / 1.8 : o));
    x += p[0] / 4;
    z += p[1] / 4;
  }
  return [x, z];
}

// Surface numbers read by the `car` shader.
const PAINT = 0;
const GLASS = 1;
const RUBBER = 2;
const HEADLIGHT = 3;
const TAILLIGHT = 4;
const HUB = 5;

/** A small hatchback, about 4.3 m long, nose towards +z. */
function carBody() {
  const position: number[] = [];
  const normal: number[] = [];
  const surface: number[] = [];
  const triangle = (a: Vec3, b: Vec3, c: Vec3, kind: number) => {
    const [p, q, r] = [a, b, c].map((v) => new THREE.Vector3(...v));
    const n = q.sub(p).cross(r.sub(p)).normalize();
    for (const v of [a, b, c]) {
      position.push(...v);
      normal.push(n.x, n.y, n.z);
      surface.push(kind);
    }
  };
  type Section = [width: number, back: number, front: number];
  /** Box whose top and bottom can differ, for sloping bonnets and windscreens. */
  const taper = (
    y0: number,
    [w0, b0, f0]: Section,
    y1: number,
    [w1, b1, f1]: Section,
    kind: number,
  ) => {
    const v: Vec3[] = [
      [-w0 / 2, y0, b0],
      [w0 / 2, y0, b0],
      [w0 / 2, y0, f0],
      [-w0 / 2, y0, f0],
      [-w1 / 2, y1, b1],
      [w1 / 2, y1, b1],
      [w1 / 2, y1, f1],
      [-w1 / 2, y1, f1],
    ];
    for (const [a, b, c, d] of [
      [3, 2, 6, 7],
      [1, 0, 4, 5],
      [2, 1, 5, 6],
      [0, 3, 7, 4],
      [7, 6, 5, 4],
    ]) {
      triangle(v[a], v[b], v[c], kind);
      triangle(v[a], v[c], v[d], kind);
    }
  };
  taper(0.2, [1.7, -2.08, 2.08], 0.46, [1.8, -2.16, 2.18], RUBBER); // sills
  taper(0.4, [1.79, -2.16, 2.18], 0.7, [1.8, -2.14, 2.12], PAINT); // doors
  taper(0.7, [1.8, -2.14, 2.12], 0.92, [1.62, -2.02, 1.05], PAINT); // shoulders
  taper(0.7, [1.78, 0.95, 2.12], 0.86, [1.58, 0.95, 1.75], PAINT); // bonnet
  taper(0.9, [1.6, -1.86, 1.12], 1.4, [1.26, -1.34, 0.32], GLASS); // windows
  taper(1.385, [1.3, -1.38, 0.36], 1.46, [1.18, -1.26, 0.22], PAINT); // roof

  for (const side of [-1, 1]) {
    // Same shape on both sides, with the winding flipped so normals point outwards.
    const mirrored = (a: Vec3, b: Vec3, c: Vec3, kind: number) =>
      side > 0 ? triangle(a, c, b, kind) : triangle(a, b, c, kind);

    // Pillars, from the waist to the roof.
    for (const [z0, z1] of [
      [-0.42, -0.46],
      [-1.7, -1.22],
      [0.98, 0.24],
    ]) {
      const a: Vec3 = [side * 0.812, 0.9, z0];
      const c: Vec3 = [side * 0.642, 1.4, z1 + 0.1];
      mirrored(a, [side * 0.812, 0.9, z0 + 0.12], c, PAINT);
      mirrored(a, c, [side * 0.642, 1.4, z1], PAINT);
    }

    const radius = 0.33;
    const [outer, inner] = [side * 0.915, side * 0.7];
    for (const z of [-1.32, 1.34]) {
      const rim = (i: number, x: number): Vec3 => {
        const t = (i / 12) * Math.PI * 2;
        return [x, radius + Math.sin(t) * radius, z + Math.cos(t) * radius];
      };
      for (let i = 0; i < 12; i++) {
        mirrored([outer, radius, z], rim(i, outer), rim(i + 1, outer), i % 3 ? RUBBER : HUB);
        triangle(rim(i, outer), rim(i + 1, outer), rim(i + 1, inner), RUBBER);
        triangle(rim(i, outer), rim(i + 1, inner), rim(i, inner), RUBBER);
      }
    }

    const lamp = (x: number, y: number, z: number, w: number, h: number, kind: number) => {
      const [l, r] = z > 0 ? [x - w / 2, x + w / 2] : [x + w / 2, x - w / 2];
      triangle([l, y, z], [r, y, z], [r, y + h, z], kind);
      triangle([l, y, z], [r, y + h, z], [l, y + h, z], kind);
    };
    lamp(side * 0.66, 0.56, 2.185, 0.36, 0.13, HEADLIGHT);
    lamp(side * 0.68, 0.6, -2.175, 0.32, 0.15, TAILLIGHT);
  }
  return { position, normal, surface };
}

const YELLOW = "#f2b21b";
const PAINTS = [
  "#e9e9e6",
  "#e9e9e6",
  "#dfe1e2",
  "#b9bec2",
  "#8d9499",
  "#4b5157",
  "#1d2125",
  "#1d2125",
  "#24466e",
  "#8f1d1c",
  "#5b7f8c",
  "#c9c2b2",
];

const NEIGHBOURS: Neighbour[] = [
  [4, 4, [-34, -43, 14, -43, 14, -31, -34, -31]],
  [2, 2, [20, -42, 44, -42, 44, -31, 20, -31]],
  [2, 2, [-66, -40, -40, -40, -40, -29, -66, -29]],
  [12, 0, [-30, -92, 34, -92, 34, -80, -30, -80]],
  [9, 0, [48, -88, 96, -88, 96, -76, 48, -76]],
];

const TREES: Tree[] = [
  [37, -20, 0.5, 4, 0],
  [38, 2, 0.44, 5, 1],
  [37, 20, 0.42, 1.7, 1],
  [50, -26, 0.5, 4.4, 1],
  [-40, -22, 0.5, 0.8, 1],
  [-54, -20, 0.6, 2.9, 0],
  [46, 30, 0.5, 2.2, 1],
  [54, -6, 0.6, 3.7, 0],
  [60, 18, 0.6, 5.4, 0],
  [-12, -28.4, 0.36, 2.6, 1],
  [8, -28.4, 0.36, 1.1, 1],
  [-30, -28, 0.36, 4, 1],
  [30, -29, 0.4, 0.2, 2],
  [34, -29, 0.42, 2, 2],
  // On the planted islands at the ends and middle of the rows.
  ...[-21.6, 0, 21.6].flatMap((x, i) =>
    [-21.9, -5.7, 10.5].map((z, j): Tree => [x, z, 0.23 + 0.03 * ((i + j) % 2), i + j * 2, 1]),
  ),
  ...[-21.6, 21.6].flatMap((x) => [-10.5, 5.7, 21.9].map((z, j): Tree => [x, z, 0.8, j, 3])),
];

/** Carpark B63: 99 lots, with as many cars as the readings for that half hour say. */
export function createCarpark(stage: Stage, parent: THREE.Object3D, plant: Planter) {
  const cars = createCars();
  const { lotSink, zero } = stage.state;

  const body = carBody();
  const geometry = setAttributes(new THREE.InstancedBufferGeometry(), {
    position: [body.position, 3],
    normal: [body.normal, 3],
    aC: [body.surface, 1],
  });
  geometry.instanceCount = cars.length;
  const paint = cars.flatMap((c) =>
    new THREE.Color(c.rank < 4 ? YELLOW : PAINTS[Math.floor(c.r[3] * PAINTS.length)]).toArray(),
  );
  const build = cars.flatMap((c) => [0.95 + c.r[1] * 0.08, 0.96 + c.r[2] ** 2 * 0.26]);
  /** x, z, heading, size. */
  const placement = new THREE.InstancedBufferAttribute(new Float32Array(cars.length * 4), 4);
  placement.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("iA", placement);
  geometry.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(build), 2));
  geometry.setAttribute("iC", new THREE.InstancedBufferAttribute(new Float32Array(paint), 3));
  stage.add(parent, geometry, stage.material(carShader));

  const shadow = setAttributes(new THREE.InstancedBufferGeometry(), {
    position: [[-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1], 3],
  });
  shadow.instanceCount = cars.length;
  shadow.setAttribute("iA", placement);
  stage.add(
    parent,
    shadow,
    stage.material(carShadow, {}, { transparent: true, depthWrite: false }),
    1,
  );

  addEstate(stage, parent, {
    neighbours: NEIGHBOURS,
    scale: LOT_SCALE,
    sink: lotSink,
    fade: zero,
    hazeLeft: false,
  });
  plant(parent, TREES, LOT_SCALE, lotSink);

  function drive(c: Car, parked: number, inView: boolean, dt: number, still: boolean) {
    const wanted = inView && c.rank >= parked;
    if (wanted !== c.wanted) {
      c.wanted = wanted;
      c.hold = still || !inView ? 0 : c.r[3] * 2.2;
    }
    c.hold = Math.max(0, c.hold - dt);
    if (!c.hold) c.leaving = wanted;

    const goal = c.leaving ? c.length : 0;
    if (still || !inView) {
      c.driven = goal;
    } else if (c.driven !== goal) {
      const speed = Math.min(46, 9 + Math.min(c.driven, Math.abs(goal - c.driven)) * 2.2);
      c.driven = c.leaving
        ? Math.min(goal, c.driven + speed * dt)
        : Math.max(goal, c.driven - speed * dt);
    }
    c.reversing += ((c.leaving ? 0 : 1) - c.reversing) * Math.min(1, dt * 9);
  }

  function heading(c: Car) {
    if (c.driven < 0.6) return c.facing > 0 ? 0 : Math.PI;
    const [ax, az] = smoothPointAt(c, c.driven + 0.5);
    const [bx, bz] = smoothPointAt(c, c.driven - 0.5);
    return Math.atan2(ax - bx, az - bz) + Math.PI * c.reversing * smooth(5, 11, c.driven);
  }

  return {
    cars,
    update(slot: number, inView: boolean, dt: number, still: boolean) {
      const parked = TOTAL_LOTS - FREE_LOTS[slot];
      cars.forEach((c, i) => {
        drive(c, parked, inView, dt, still);
        const [x, z] = smoothPointAt(c, c.driven);
        const size = c.formed * (1 - smooth(c.length - 9, c.length - 1, c.driven));
        placement.setXYZW(i, x * LOT_SCALE, z * LOT_SCALE, heading(c), size);
      });
      placement.needsUpdate = true;
    },
  };
}
