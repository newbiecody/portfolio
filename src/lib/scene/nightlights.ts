import * as THREE from "three";
import type { Act } from "./acts";
import type { Block, BlockWindow } from "./block";
import { clamp, noise, smooth } from "./math";
import type { Stage } from "./stage";

/** Share of homes with a light on when the visitor arrives. */
const AT_HOME = 0.27;
/** How far from the pointer windows come on, and from a tap, in scene units. */
const TRAIL_REACH = 1.25;
const TAP_REACH = 1.6;

/** A soft patch of light around each lit window. */
const spill = {
  vertex: /* glsl */ `
attribute vec3 iP, iN;
attribute vec2 iS;
attribute vec4 iC;
varying vec2 vU;
varying vec4 vC;
void main() {
  vU = position.xy*2.;
  vC = iC;
  vec4 p = viewMatrix*vec4(iP, 1.);
  p.xy+=position.xy*(iS+.2);
  // Towards the camera, so the wall around the window doesn't cut it off.
  p.xyz*=1.-.22/length(p.xyz);
  gl_Position = projectionMatrix*p;
  // Faint seen edge on, where the patch would hang in the air.
  vC.a*=smoothstep(.15, .7, dot(iN, normalize(cameraPosition-iP)));
  if(vC.a<.005)gl_Position = vec4(0., 0., -2., 1.);
}
`,
  fragment: /* glsl */ `
varying vec2 vU;
varying vec4 vC;
void main() {
  float a = max(1.-dot(vU, vU), 0.);
  gl_FragColor = vec4(vC.rgb*vC.a*a*a, 1.);
}
`,
};
const SPILL = [new THREE.Color("#ffc64a"), new THREE.Color("#cfe2ff"), new THREE.Color("#3a63d8")];

/** Night: windows light up behind the pointer. */
export function createNightlights(stage: Stage, block: Block): Act {
  const { windows, flats } = block;
  const { data, columns, map } = block.glazing;
  const count = windows.length;

  const texel = Int32Array.from(windows, (w) => (w.piece * columns + w.cell) * 4);
  /** 1 while someone is in. */
  const home = new Uint8Array(count);
  /** 1 once a tap has put the window out, which also beats the piece's own light. */
  const shut = new Uint8Array(count);
  /** When the latest change of `home` takes effect. */
  const since = new Float64Array(count).fill(-1e9);
  /** 1 if that change was a tap, which starts like a fluorescent tube. */
  const tube = new Uint8Array(count);
  /** `home` and `shut`, eased. */
  const bulb = new Float32Array(count);
  const out = new Float32Array(count);
  /** When the pointer's light reaches the window, and when it leaves. */
  const from = new Float64Array(count);
  const until = new Float64Array(count).fill(-1e9);
  const trail = new Float32Array(count);
  const lit = new Float32Array(count);

  const homes = new Map<number, number[]>();
  windows.forEach((w, i) => {
    const key = w.piece * 1000 + w.home;
    const rooms = homes.get(key);
    if (rooms) rooms.push(i);
    else homes.set(key, [i]);
  });
  const households = [...homes.values()];

  /** Switch a whole home. Not every room of it is in use. */
  function switchHome(rooms: number[], on: boolean, at: number) {
    for (const i of rooms) {
      home[i] = on && (i === rooms[0] || Math.random() < 0.75) ? 1 : 0;
      since[i] = at + Math.random() * 0.3;
      tube[i] = 0;
    }
  }
  households.forEach((rooms, n) => {
    if (noise(n, 9) < AT_HOME) switchHome(rooms, true, -1e9);
  });
  for (let i = 0; i < count; i++) bulb[i] = home[i];

  // ---------- the spill ----------
  const halo = new THREE.InstancedBufferGeometry();
  halo.setAttribute("position", new THREE.PlaneGeometry(1, 1).toNonIndexed().attributes.position);
  halo.instanceCount = count;
  const each = (read: (w: BlockWindow) => number[]) => windows.flatMap(read);
  for (const [name, size, values] of [
    ["iP", 3, each((w) => [w.x, w.y, w.z])],
    ["iN", 3, each((w) => [w.nx, 0, w.nz])],
    ["iS", 2, each((w) => [w.width, w.height])],
  ] as const) {
    halo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size));
  }
  const colours = new Float32Array(count * 4);
  windows.forEach((w, i) => SPILL[data[texel[i] + 2]].toArray(colours, i * 4));
  const glow = new THREE.InstancedBufferAttribute(colours, 4).setUsage(THREE.DynamicDrawUsage);
  halo.setAttribute("iC", glow);
  const mesh = stage.add(
    block.group,
    halo,
    stage.material(
      spill,
      {},
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      },
    ),
    1,
  );
  mesh.visible = false;

  // ---------- finding windows under a point ----------
  const spot = new THREE.Vector3();
  const near: number[] = [];
  const far = new Float32Array(count);

  /**
   * Windows facing the camera whose picture is within `reach` of the stroke from a to b, both in
   * scene space. Fills `near`, and `far` with their distance as a share of the reach.
   */
  function under(
    camera: THREE.PerspectiveCamera,
    a: THREE.Vector3,
    b: THREE.Vector3,
    reach: number,
  ) {
    near.length = 0;
    const { aspect, projectionMatrix, position } = camera;
    const radius = (reach * projectionMatrix.elements[5]) / position.distanceTo(b);
    spot.copy(a).project(camera);
    const [ax, ay] = [spot.x * aspect, spot.y];
    spot.copy(b).project(camera);
    const [dx, dy] = [spot.x * aspect - ax, spot.y - ay];
    const length = dx * dx + dy * dy;
    for (let i = 0; i < count; i++) {
      const w = windows[i];
      if (w.nx * (position.x - w.x) + w.nz * (position.z - w.z) <= 0) continue;
      spot.set(w.x, w.y, w.z).project(camera);
      const [px, py] = [spot.x * aspect - ax, spot.y - ay];
      const k = length ? clamp((px * dx + py * dy) / length, 0, 1) : 0;
      const d = Math.hypot(px - dx * k, py - dy * k) / radius;
      if (d >= 1) continue;
      near.push(i);
      far[i] = d;
    }
  }

  /** Where windows are packed tight (the Pinnacle), a smaller patch already holds plenty. */
  const reachScale = count > 6000 ? 0.75 : 1;

  /** The pointer passes: windows nearby come on one after another and stay a while. */
  function brush(t: number, still: boolean, hold: number) {
    for (const i of near) {
      // Which rooms answer is fixed, so resting the pointer doesn't slowly fill every one.
      if (noise(i, 10) > 1.3 - far[i]) continue;
      // A fresh tap has the last word, so that a resting pointer doesn't undo it.
      if ((tube[i] || shut[i]) && t - since[i] < (shut[i] ? 4 : 0.6)) continue;
      if (t > until[i] + 1.4) from[i] = still ? t - 1 : t + Math.random() * 0.45 + far[i] * 0.15;
      until[i] = Math.max(until[i], t + hold * (0.6 + noise(i, 11)));
    }
  }

  function tap(t: number, still: boolean) {
    // A ragged edge, so that a cluster doesn't read as a disc.
    const cluster = near.filter((i) => far[i] < 0.5 + 0.5 * noise(i, 12));
    if (!cluster.length) return;
    let on = 0;
    for (const i of cluster) on += lit[i];
    const off = on / cluster.length > 0.55;
    for (const i of cluster) {
      home[i] = off ? 0 : 1;
      shut[i] = off ? 1 : 0;
      tube[i] = off ? 0 : 1;
      since[i] = still ? -1e9 : t + Math.random() * (off ? 0.3 : 0.45);
      until[i] = Math.min(until[i], t);
      if (!still) continue;
      bulb[i] = home[i];
      out[i] = shut[i];
    }
  }

  /** A fluorescent tube catching: two blinks, then steady. */
  const stutter = (age: number) =>
    age < 0.07
      ? 0.7
      : age < 0.15
        ? 0.05
        : age < 0.2
          ? 0.85
          : age < 0.3
            ? 0.15
            : smooth(0.3, 0.5, age);

  // ---------- by itself ----------
  let nextSwitch = 0;
  let nextStroke = 0;
  let strokeUntil = 0;
  const stroke = new THREE.Vector3();
  const strokeBefore = new THREE.Vector3();
  const before = new THREE.Vector3();
  let hovering = false;
  let dark = true;

  function unprompted(t: number, idle: number, camera: THREE.PerspectiveCamera, dt: number) {
    if (t > nextSwitch) {
      nextSwitch = t + 0.9 + Math.random() * 1.8;
      // Keep the share of homes that are in about where it started.
      let pick = households[Math.floor(Math.random() * households.length)];
      const on = Math.random() < 0.5;
      for (let tries = 0; tries < 20; tries++) {
        const w = windows[pick[0]];
        const seen = w.nx * (camera.position.x - w.x) + w.nz * (camera.position.z - w.z) > 0;
        if (seen && pick.some((i) => home[i]) !== on) break;
        pick = households[Math.floor(Math.random() * households.length)];
      }
      for (const i of pick) shut[i] = 0;
      switchHome(pick, on, t);
    }
    // Now and then a few neighbours come on in a row, to show what a pointer would do.
    if (idle < 2.5) {
      nextStroke = t + 4;
      strokeUntil = 0;
      return;
    }
    if (t > nextStroke) {
      nextStroke = t + 7 + Math.random() * 4;
      strokeUntil = t + 1.4;
      const w = windows[households[Math.floor(Math.random() * households.length)][0]];
      stroke.set(w.x, w.y, w.z);
      strokeBefore.copy(stroke);
    }
    if (t > strokeUntil) return;
    stroke.x += dt * 2.4 * (stroke.x > 0 ? -1 : 1);
    under(camera, strokeBefore, stroke, 0.55);
    brush(t, false, 2.2);
    strokeBefore.copy(stroke);
  }

  return {
    update({ t, dt, still, whole, mood, touch, camera }) {
      const weight = mood.night * whole;
      mesh.visible = weight > 0.001;
      if (weight <= 0.001 && dark) return;
      dark = weight <= 0.001;

      if (mood.night > 0.5 && whole > 0.99) {
        if (touch.at) {
          under(camera, hovering ? before : touch.at, touch.at, TRAIL_REACH * reachScale);
          brush(t, still, 3);
          before.copy(touch.at);
        }
        if (touch.tap) {
          under(camera, touch.tap.at, touch.tap.at, TAP_REACH * reachScale);
          tap(t, still);
        }
        if (!still) unprompted(t, touch.idle, camera, dt);
      }
      hovering = touch.at !== null;

      const up = still ? 1 : Math.min(1, dt * 9);
      const down = still ? 1 : Math.min(1, dt * 5);
      for (let i = 0; i < count; i++) {
        if (t >= since[i]) {
          bulb[i] += (home[i] - bulb[i]) * (home[i] ? up : down);
          out[i] += (shut[i] - out[i]) * down;
        }
        const age = t - since[i];
        const room = tube[i] && age >= 0 && age < 0.5 ? stutter(age) : bulb[i];
        trail[i] =
          t < until[i] + 1.4 ? smooth(0, 0.3, t - from[i]) * (1 - smooth(0, 1.4, t - until[i])) : 0;
        const extra = Math.max(room, trail[i]);

        const at = texel[i];
        data[at] = 255 * extra * weight;
        data[at + 1] = 255 * out[i] * weight;
        const threshold = data[at + 3] / 255;
        const own = smooth(threshold - 0.07, threshold + 0.07, flats[windows[i].piece].glow);
        lit[i] = Math.max(own * (1 - out[i]), extra);
        glow.array[i * 4 + 3] = lit[i] * weight * (data[at + 2] === 2 ? 0.17 : 0.13);
      }
      map.needsUpdate = true;
      glow.needsUpdate = true;
    },
  };
}
