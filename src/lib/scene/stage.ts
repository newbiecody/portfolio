import * as THREE from "three";
import type { PackedMesh } from "./blocks";
import { common } from "./shaders";

export type Uniform<T = number> = { value: T };
type Uniforms = Record<string, Uniform<unknown>>;
type Shader = { vertex: string; fragment: string };

const colour = (hex: string) => ({ value: new THREE.Color(hex) });

/** What every part of the scene shares: light, sky colours, and values the motion code drives. */
export function createStage() {
  const uniforms = {
    uT: { value: 0 },
    uFar: { value: 1 },
    uSea: { value: 0 },
    uSun: { value: new THREE.Vector3(0.41, 0.68, 0.61).normalize() },
    uZen: colour("#2f7fd0"),
    uMid: colour("#74b7ea"),
    uHor: colour("#d3ebf7"),
    uWarm: colour("#ffc64a"),
    /** Block scale relative to Block 142, which the procedural facades were drawn for. */
    uQ: { value: 1 },
    uCity: { value: 0 },
    uDusk: { value: 0 },
    uNight: { value: 0 },
    /** The afternoon cloud. weather.ts decides what the four numbers mean. */
    uCloud: { value: new THREE.Vector4() },
    /** One texel per window of the current block, a row per piece. See block.ts. */
    uWin: { value: null as THREE.DataTexture | null },
  };
  /** 0 to 1 unless noted. */
  const state = {
    opened: { value: 0 },
    core: { value: 0 },
    /** Height the roof has lifted, in scene units. */
    lift: { value: 0 },
    /** How far the roof has dissolved. */
    gone: { value: 0 },
    /** Height of the estate: 0 standing, -15 out of sight below ground. */
    sink: { value: 0 },
    shore: { value: 0 },
    lot: { value: 0 },
    /** Same as `sink`, for the carpark's surroundings. */
    lotSink: { value: -15 },
    zero: { value: 0 },
  };

  const material = (
    shader: Shader,
    extra: Uniforms = {},
    options: THREE.ShaderMaterialParameters = {},
  ) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...extra },
      vertexShader: shader.vertex,
      fragmentShader: common + shader.fragment,
      side: THREE.DoubleSide,
      ...options,
    });

  function add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    order = 0,
  ) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.frustumCulled = false; // vertex shaders move things, so bounds would be wrong
    mesh.renderOrder = order;
    parent.add(mesh);
    return mesh;
  }

  return { uniforms, state, material, add };
}
export type Stage = ReturnType<typeof createStage>;

export function setAttributes<G extends THREE.BufferGeometry>(
  geometry: G,
  attributes: Record<string, [data: ArrayLike<number>, size: number]>,
) {
  for (const [name, [data, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(data as number[], size));
  }
  return geometry;
}

function decode(text: string) {
  const s = atob(text);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes.buffer;
}

/** One window of a piece, in the piece's own space. */
export interface Pane {
  x: number;
  y: number;
  z: number;
  /** Which way it faces, level with the ground. */
  nx: number;
  nz: number;
  width: number;
  height: number;
  /** Windows of one flat share a number. */
  home: number;
}

/**
 * The models have a thin box of glass per pane. Give each window a number (`aW` = first number of the
 * pane, position across it), splitting wide panes, and group neighbouring panes into homes.
 */
function findWindows(position: Float32Array, glass: Float32Array, q: number) {
  const parent: number[] = [];
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const corners = new Map<string, number>();
  const triangles: number[] = [];
  for (let v = 0; v < glass.length; v += 3) {
    if (!glass[v]) continue;
    const id = (parent[triangles.length] = triangles.length);
    triangles.push(v);
    for (let k = v; k < v + 3; k++) {
      const key = `${position[k * 3]},${position[k * 3 + 1]},${position[k * 3 + 2]}`;
      const other = corners.get(key);
      if (other === undefined) corners.set(key, id);
      else parent[root(id)] = root(other);
    }
  }

  const boxes = new Map<number, { box: THREE.Box3; vertices: number[] }>();
  const corner = new THREE.Vector3();
  triangles.forEach((v, id) => {
    let pane = boxes.get(root(id));
    if (!pane) boxes.set(root(id), (pane = { box: new THREE.Box3(), vertices: [] }));
    for (let k = v; k < v + 3; k++) {
      pane.box.expandByPoint(corner.fromArray(position, k * 3));
      pane.vertices.push(k);
    }
  });

  // Row by row, going round the piece, so that neighbours follow each other.
  const panes = [...boxes.values()].map((pane) => {
    const centre = pane.box.getCenter(new THREE.Vector3());
    const size = pane.box.getSize(new THREE.Vector3());
    return { ...pane, centre, size, row: Math.round(centre.y * 20) };
  });
  const round = (v: THREE.Vector3) => Math.atan2(v.z, v.x);
  panes.sort((a, b) => a.row - b.row || round(a.centre) - round(b.centre));

  const aW = new Float32Array(glass.length * 2);
  const windows: Pane[] = [];
  let home = -1;
  let row = NaN;
  const span = new THREE.Box3();
  for (const { box, centre, size, vertices, row: mine } of panes) {
    const apart = Math.hypot(
      Math.max(0, box.min.x - span.max.x, span.min.x - box.max.x),
      Math.max(0, box.min.z - span.max.z, span.min.z - box.max.z),
    );
    const joined = span.clone().union(box);
    const long = Math.max(joined.max.x - joined.min.x, joined.max.z - joined.min.z);
    if (mine !== row || apart > 0.8 * q || long > 4.8 * q) {
      home++;
      row = mine;
      span.copy(box);
    } else span.copy(joined);

    const alongX = size.x >= size.z;
    const width = alongX ? size.x : size.z;
    const cells = width > 2.1 * q ? Math.round(width / (1.1 * q)) : 1;
    const low = alongX ? box.min.x : box.min.z;
    for (const k of vertices) {
      const across = (position[k * 3 + (alongX ? 0 : 2)] - low) / (width || 1);
      aW[k * 2] = windows.length;
      aW[k * 2 + 1] = Math.min(across * cells, cells - 0.001);
    }
    for (let c = 0; c < cells; c++) {
      const offset = ((c + 0.5) / cells - 0.5) * width;
      windows.push({
        x: centre.x + (alongX ? offset : 0),
        y: centre.y,
        z: centre.z + (alongX ? 0 : offset),
        nx: alongX ? 0 : Math.sign(centre.x),
        nz: alongX ? Math.sign(centre.z) : 0,
        width: width / cells,
        height: size.y,
        home,
      });
    }
  }
  return { aW, windows };
}

/**
 * Turn a packed mesh into geometry. Shading is flat, so normals come from the triangles.
 * With `q` (scene units per metre), its windows are numbered and listed in `userData.windows`.
 */
export function unpackMesh<G extends THREE.BufferGeometry>(
  mesh: PackedMesh,
  geometry: G,
  q?: number,
) {
  const points = new Int16Array(decode(mesh.p));
  const coords = new Uint16Array(decode(mesh.u));
  const flags = mesh.g ? new Uint8Array(decode(mesh.g)) : null;
  const count = points.length / 3;
  const position = Float32Array.from(points, (v) => v / 1000);
  const uv = Float32Array.from(coords, (v) => v / 65535);
  const normal = new Float32Array(count * 3);
  const glass = new Float32Array(count);
  const layer = new Float32Array(count);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i += 3) {
    a.fromArray(position, i * 3);
    b.fromArray(position, i * 3 + 3).sub(a);
    c.fromArray(position, i * 3 + 6).sub(a);
    const n = b.cross(c).normalize();
    for (let k = 0; k < 3; k++) {
      n.toArray(normal, (i + k) * 3);
      if (!flags) continue;
      glass[i + k] = flags[i / 3] & 1;
      layer[i + k] = flags[i / 3] >> 1;
    }
  }
  if (q) {
    const { aW, windows } = findWindows(position, glass, q);
    setAttributes(geometry, { aW: [aW, 2] });
    geometry.userData.windows = windows;
  }
  return setAttributes(geometry, {
    position: [position, 3],
    normal: [normal, 3],
    uv: [uv, 2],
    aF: [glass, 1],
    aT: [layer, 1],
  });
}

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}
