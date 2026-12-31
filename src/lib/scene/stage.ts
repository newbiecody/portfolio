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

/** Turn a packed mesh into geometry. Shading is flat, so normals come from the triangles. */
export function unpackMesh<G extends THREE.BufferGeometry>(mesh: PackedMesh, geometry: G) {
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
