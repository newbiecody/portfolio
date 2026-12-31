import * as THREE from "three";
import type { Act, Now } from "./acts";
import type { Block, Flat } from "./block";
import type { BlockId } from "./blocks";
import { clamp, noise, smooth } from "./math";
import { project } from "./shaders";
import { setAttributes, type Stage } from "./stage";

/** One bamboo pole and its washing, drawn from a few numbers per instance. */
const washing = {
  vertex: /* glsl */ `
attribute vec3 aQ;
attribute vec3 iPos;
attribute vec4 iA;
attribute float iOut, iSeed;
uniform float uT, uAir;
varying vec3 vW, vN;
varying vec2 vU;
varying vec3 vI;
varying float vDepth;
float r(float n) {
  return fract(sin(iSeed*91.7+n*47.3)*43758.55);
}
void main() {
  float H = iA.y, L = iA.z, item = aQ.z, top = H*.86;
  vec2 u = aQ.xy;
  vec3 q, n = vec3(0, 1, 0);
  vI = vec3(-1., 0., 0.);
  if(item<-.5) {
    // The pole: u.x is across it, u.y runs from inside the wall to its tip. -1 stands upright, -2 lies flat.
    float t = (u.x-.5)*H*.09;
    q = vec3(item<-1.5?t:0., top+(item<-1.5?0.:t), mix(-.16, L, u.y));
  } else {
    float k = item*3.+iSeed;
    float kind = floor(r(item+1.)*4.);
    float w = L*(kind<.5?.36:kind<1.5?.30:kind<2.5?.40:.27)*(.9+.25*r(item+5.));
    float h = H*(kind<.5?.52:kind<1.5?.66:kind<2.5?.74:.64)*(.88+.2*r(item+9.));
    float z = L*(.2+item*.32+.05*(r(item+13.)-.5));
    float d = 1.-u.y, th = iA.w*(.7+.5*r(item+17.));
    vec2 along = vec2(sin(th), cos(th));
    q = vec3((u.x-.5)*w*along.x, top-d*h, z+(u.x-.5)*w*along.y);
    float s = sin(uT*2.1+iSeed*40.+item*1.9+iPos.x*.8);
    q.x+=d*d*uAir*s*H;
    q.z+=d*d*uAir*H*(.7+.6*sin(uT*1.6+iSeed*17.+item));
    n = vec3(along.y, .15, -along.x);
    vI = vec3(kind, r(item+21.), r(item+25.));
  }
  vU = u;
  float back = (1.-iOut)*(L+.2);
  q.z-=back;
  float c = cos(iA.x), s2 = sin(iA.x);
  vec3 p = iPos+vec3(q.x*c+q.z*s2, q.y, q.z*c-q.x*s2);
  vN = vec3(n.x*c+n.z*s2, n.y, n.z*c-n.x*s2);
  vW = p;
  // Whatever has gone back past the wall is inside the flat.
  vDepth = q.z;
  if(iOut<.004)p = vec3(0, -999., 0);
  ${project}
}
`,
  fragment: /* glsl */ `
varying vec3 vW, vN;
varying vec2 vU;
varying vec3 vI;
varying float vDepth;
vec3 dye(float x) {
  if(x<.24)return vec3(.93, .94, .95);
  if(x<.36)return vec3(.28, .52, .86);
  if(x<.48)return vec3(.015, .07, .30);
  if(x<.62)return vec3(.70, .025, .025);
  if(x<.71)return vec3(.95, .22, .10);
  if(x<.81)return vec3(.95, .55, .02);
  if(x<.89)return vec3(.01, .32, .34);
  if(x<.95)return vec3(.90, .28, .45);
  return vec3(.16, .46, .14);
}
void main() {
  if(vDepth<-.03)discard;
  vec2 u = vU;
  vec3 c;
  if(vI.x<-.5) {
    c = vec3(.36, .20, .045);
  } else {
    float x = abs(u.x-.5), d = 1.-u.y;
    // 0 a shirt with sleeves, 1 trousers, 2 a sheet or towel, 3 a dress or blouse.
    if(vI.x<.5&&((d>.42&&x>.29)||(d<.09&&x<.13)))discard;
    if(vI.x>.5&&vI.x<1.5&&d>.3&&x<.07)discard;
    if(vI.x>2.5&&x>.2+.3*d)discard;
    c = dye(vI.y);
    if(vI.x>.5&&vI.x<1.5)c = mix(c, vec3(.02, .06, .18), .6);
    if(vI.x>1.5&&vI.x<2.5) {
      vec3 b = vI.z<.5?vec3(.93, .93, .92):dye(fract(vI.y+.37));
      if(vI.z<.3||vI.z>.75)c = mix(c, b, step(.55, fract(d*(vI.z<.3?3.:5.))));
      else if(vI.z<.5)c = mix(c, b, .5*(step(.5, fract(u.x*4.))+step(.5, fract(d*4.))));
    }
    // Soft folds, and a darker edge so pale cloth still reads against a pale wall.
    c*=1.+.09*sin(u.x*14.+vI.z*20.)*smoothstep(0., .5, d);
    c*=1.-.28*smoothstep(.36, .5, x)-.2*smoothstep(.86, 1., d);
  }
  float l = abs(dot(normalize(vN), uSun));
  c*=vec3(.62, .68, .78)+vec3(.72, .66, .54)*l;
  gl_FragColor = vec4(fog(relight(c, vW), vW), 1.);
}
`,
};

/** Sun on the Pinnacle's bay windows: rings of glints that run out from a point. */
const glint = {
  vertex: /* glsl */ `
attribute vec4 aP;
attribute vec3 iHome;
attribute float iYaw;
uniform vec4 uWave[4];
uniform vec4 uHeld;
uniform float uAmount;
varying vec3 vW;
varying vec2 vU;
varying float vG;
vec3 place(vec3 p) {
  float c = cos(iYaw), s = sin(iYaw);
  return iHome+vec3(p.x*c+p.z*s, p.y, p.z*c-p.x*s);
}
void main() {
  vec3 p = place(position+vec3(0, 0, .006));
  vec3 mid = place(vec3(aP.xy, position.z));
  float seed = fract(sin(dot(mid.xy, vec2(12.9, 78.2))+mid.z*37.7)*43758.55);
  float g = 0.;
  for(int i = 0;i<4;i++) {
    float age = uWave[i].w;
    if(age<0.)continue;
    float d = distance(mid, uWave[i].xyz)-age*3.2+(seed-.5)*.5;
    g = max(g, exp(-d*d*4.)*(1.-smoothstep(.7, 1.7, age)));
  }
  float d = distance(mid, uHeld.xyz);
  g = max(g, uHeld.w*(1.-smoothstep(.8, 2., d)));
  vG = g*step(.3, seed)*(.55+.45*seed)*uAmount;
  vU = aP.zw;
  vW = p;
  if(vG<.01)p = vec3(0, -999., 0);
  ${project}
}
`,
  fragment: /* glsl */ `
varying vec3 vW;
varying vec2 vU;
varying float vG;
void main() {
  float d = vU.x+vU.y*.6-.4-vG*.8;
  float streak = .4+1.5*exp(-d*d*18.);
  gl_FragColor = vec4(vec3(1.6, 1.25, .66)*vG*streak*shade(vW), 1.);
}
`,
};

/** One place a pole can go out. */
interface Slot {
  /** Middle of the washing when it is out. */
  mid: THREE.Vector3;
  /** Fixed random numbers. */
  seed: number;
  turn: number;
  /** The visitor, or the afternoon, wants it out. */
  hung: boolean;
  /** Seconds left before it follows `hung` or its new target. */
  wait: number;
  /** Time until which the cloud keeps it in. */
  dry: number;
  target: number;
  /** 0 slid in, 1 out. */
  k: number;
}

type Piece = THREE.Mesh<THREE.InstancedBufferGeometry>;

/** The piece meshes are in the group in the order of the block's piece types. */
const pieceShapes = (block: Block) =>
  block.group.children.flatMap((o) =>
    o instanceof THREE.Mesh && o.geometry.getAttribute("iHome")
      ? [(o as Piece).geometry]
      : [],
  );

/** How far the wall comes out at (x, y) on a piece's front, or null where there is none. */
function wallAt(shape: THREE.BufferGeometry, x: number, y: number) {
  const p = shape.getAttribute("position").array;
  const layer = shape.getAttribute("aT").array;
  let front: number | null = null;
  for (let i = 0; i < p.length; i += 9) {
    if (layer[i / 3] > 0.5) continue;
    const [ax, ay, bx, by, cx, cy] = [
      p[i],
      p[i + 1],
      p[i + 3],
      p[i + 4],
      p[i + 6],
      p[i + 7],
    ];
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-7) continue;
    const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
    const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
    if (a < 0 || b < 0 || a + b > 1) continue;
    const z = a * p[i + 2] + b * p[i + 5] + (1 - a - b) * p[i + 8];
    if (front === null || z > front) front = z;
  }
  return front;
}

const toWorld = (f: Flat, x: number, y: number, z: number) => {
  const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
  return new THREE.Vector3(f.x + x * c + z * s, f.y + y, f.z + z * c - x * s);
};

/** Poles wherever a piece has a wall that the visitor can see. */
function createPoles(stage: Stage, block: Block, round: boolean) {
  const shapes = pieceShapes(block);
  const { meta, flats } = block;
  const [cx, , cz] = meta.view[0];
  const slots: Slot[] = [];
  const iPos: number[] = [];
  const iA: number[] = [];
  const iSeed: number[] = [];
  const across = round ? 4 : Math.max(2, Math.round(meta.w / 0.82));
  const walls = new Map<string, number | null>();

  /** Another piece stands where this pole would be. */
  const buried = (p: THREE.Vector3, own: Flat) =>
    flats.some((g) => {
      if (g === own || p.y < g.y || p.y > g.y + g.height) return false;
      const [c, s] = [Math.cos(g.yaw), Math.sin(g.yaw)];
      const [dx, dz] = [p.x - g.x, p.z - g.z];
      const [x, z] = [dx * c - dz * s, dz * c + dx * s];
      return Math.abs(x) < meta.w * 0.46 && z > -0.6 && z < 0.6;
    });

  flats.forEach((f, i) => {
    // Short pieces are roof storeys without flats.
    if (f.height < 0.3) return;
    const [nx, nz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
    if (nx * (cx - f.x) + nz * (cz - f.z) <= 4) return;
    const H = Math.max(0.43, Math.min(0.5, f.height));
    const L = H * 1.5;
    for (let j = 0; j < across; j++) {
      // A round block's pieces are whole drums, so its slots are angles about the middle of one.
      const x = round
        ? Math.sin((j - 1.5) * 0.52) * 1.02
        : ((j + 0.5) / across - 0.5) * meta.w * 0.94 +
          (noise(i, j + 11) - 0.5) * 0.12;
      const key = `${f.type},${j},${Math.round(x * 20)}`;
      if (!walls.has(key)) {
        const found = [0.3, 0.55, 0.86].flatMap(
          (y) => wallAt(shapes[f.type], x, y * f.height) ?? [],
        );
        walls.set(key, found.length ? Math.max(...found) : null);
      }
      const z = walls.get(key);
      if (z === null || z === undefined) continue;
      if (buried(toWorld(f, x, f.height / 2, z + L * 0.7), f)) continue;
      // Poles stand square to the wall.
      const yaw = f.yaw + (round ? Math.atan2(x, z) : 0);
      const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
      const base = toWorld(f, x, 0, z + 0.02);
      const seed = noise(i, j + 1);
      // Cloth is turned so that the camera sees its face, not its edge.
      const side = (cx - base.x) * dz - (cz - base.z) * dx < 0 ? 1 : -1;
      iPos.push(base.x, base.y, base.z);
      iA.push(yaw, H, L, side * 0.8);
      iSeed.push(seed);
      slots.push({
        mid: new THREE.Vector3(
          base.x + dx * L * 0.5,
          f.y + H * 0.55,
          base.z + dz * L * 0.5,
        ),
        seed,
        turn: noise(i, j + 5),
        hung: false,
        wait: 0,
        dry: 0,
        target: 0,
        k: 0,
      });
    }
  });

  // A pole, then three things on it.
  const aQ: number[] = [];
  const quad = (item: number, x0: number, x1: number, y0: number, y1: number) =>
    aQ.push(
      x0,
      y0,
      item,
      x1,
      y0,
      item,
      x1,
      y1,
      item,
      x0,
      y0,
      item,
      x1,
      y1,
      item,
      x0,
      y1,
      item,
    );
  quad(-1, 0, 1, 0, 1);
  quad(-2, 0, 1, 0, 1);
  for (let item = 0; item < 3; item++) {
    for (let s = 0; s < 3; s++) quad(item, 0, 1, s / 3, (s + 1) / 3);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = slots.length;
  setAttributes(geometry, {
    position: [new Float32Array(aQ.length), 3],
    aQ: [aQ, 3],
  });
  const instanced = (
    name: string,
    data: number[] | Float32Array,
    size: number,
  ) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(data), size);
    geometry.setAttribute(name, a);
    return a;
  };
  instanced("iPos", iPos, 3);
  instanced("iA", iA, 4);
  instanced("iSeed", iSeed, 1);
  const out = instanced("iOut", new Float32Array(slots.length), 1);
  out.setUsage(THREE.DynamicDrawUsage);
  const air = { value: 0 };
  const mesh = stage.add(
    block.group,
    geometry,
    stage.material(washing, { uAir: air }),
  );
  return { slots, out, air, mesh };
}

/** Share of the slots that already have washing out in the afternoon. */
const AFTERNOON = 0.3;

function laundry(stage: Stage, block: Block, round: boolean): Act {
  const { slots, out, air, mesh } = createPoles(stage, block, round);
  const shown = out.array as Float32Array;
  let period = "";
  let given = 0;
  let next = 2.5;
  let breeze = 0;
  /** Where the pointer last hung washing out, or took it in. */
  const last = new THREE.Vector3(1e9, 0, 0);
  let holdOff = false;
  const sight = new THREE.Ray();

  /**
   * How far a slot is from where the visitor points, as seen: from the line of sight, not from `at`,
   * which lies on a piece's middle plane, well behind the wall on the round and angled blocks.
   */
  function near(
    s: Slot,
    at: THREE.Vector3,
    camera: THREE.Camera,
    reach: number,
  ) {
    sight.origin.copy(camera.position);
    sight.direction.subVectors(at, camera.position).normalize();
    const d = Math.sqrt(sight.distanceSqToPoint(s.mid));
    // A little uneven at the rim, so a cluster is not a stamped circle.
    return d < reach * (0.75 + 0.5 * s.seed) ? d : -1;
  }

  function hang(
    at: THREE.Vector3,
    camera: THREE.Camera,
    reach: number,
    hung: boolean,
  ) {
    for (const s of slots) {
      if (s.hung === hung) continue;
      const d = near(s, at, camera, reach);
      if (d < 0) continue;
      s.hung = hung;
      s.wait = d / 4.5 + s.turn * 0.15;
    }
  }

  return {
    update({ t, dt, age, still, whole, mood, touch, camera }: Now) {
      const amount = (mood.morning + mood.afternoon) * smooth(0, 1, whole);
      const now =
        mood.afternoon > 0.5
          ? "afternoon"
          : mood.morning > 0.5
            ? "morning"
            : "other";
      if (now !== period) {
        period = now;
        given = 0;
        next = age + 1.5;
        for (const s of slots) {
          s.hung = now === "afternoon" && s.turn < AFTERNOON;
          if (s.hung && age < 0.2) s.k = s.target = 1;
        }
      }
      mesh.visible = amount > 0.001;

      if (now !== "other") {
        if (touch.tap) {
          const { at } = touch.tap;
          let all = 0;
          let done = 0;
          for (const slot of slots) {
            // Judged on its middle: pointing there has already hung that much out, but not the rim.
            if (near(slot, at, camera, 0.8) < 0) continue;
            all++;
            if (slot.hung) done++;
          }
          hang(at, camera, 1.5, !all || done < all * 0.8);
          last.copy(at);
          holdOff = true;
        } else if (touch.at) {
          // After a tap, the pointer has to move away before it hangs anything out again.
          if (touch.at.distanceTo(last) > (holdOff ? 1.6 : 0.3)) {
            holdOff = false;
            last.copy(touch.at);
            hang(touch.at, camera, 1.15, true);
          }
        }
        if (
          !still &&
          now === "morning" &&
          touch.idle > 2 &&
          given < 9 &&
          age > next
        ) {
          next = age + 0.75;
          given++;
          const s = slots[Math.floor(noise(given, 3) * slots.length)];
          if (s) s.hung = true;
        }
      }

      const cloud = stage.uniforms.uCloud.value;
      const rain = now === "afternoon" && cloud.w > 0.25;
      let changed = false;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (
          rain &&
          Math.hypot(s.mid.x - cloud.x, s.mid.z - cloud.y) < cloud.z
        ) {
          s.dry = t + 3 + s.turn * 3;
        }
        const covered = t < s.dry;
        const target = s.hung && !covered ? 1 : 0;
        if (still) s.wait = 0;
        if (s.wait > 0) s.wait -= dt;
        else s.target = target;
        // Rain does not wait for a ripple.
        if (covered) s.target = 0;
        const rate = s.target ? 8 : covered ? 11 : 8;
        s.k = still
          ? s.target
          : s.k + (s.target - s.k) * Math.min(1, dt * rate);
        const v = clamp(s.k * amount, 0, 1);
        if (Math.abs(v - shown[i]) > 0.001 || (v === 0 && shown[i] !== 0)) {
          shown[i] = v;
          changed = true;
        }
      }
      if (changed) out.needsUpdate = true;

      const wind = still ? 0 : clamp(touch.speed / 14, 0, 1);
      // Quick to rise, slow to settle.
      breeze += (wind - breeze) * Math.min(1, dt * (wind > breeze ? 3 : 0.9));
      air.value = still ? 0 : 0.018 + breeze * 0.14;
    },
  };
}

/** The Pinnacle dries its washing out of sight, so its bay windows catch the sun instead. */
function glints(stage: Stage, block: Block): Act {
  const waves = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, -1));
  const held = new THREE.Vector4();
  const amount = { value: 0 };
  const material = stage.material(
    glint,
    { uWave: { value: waves }, uHeld: { value: held }, uAmount: amount },
    { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  );
  const meshes = pieceShapes(block).map((shape, type) => {
    const p = shape.getAttribute("position").array;
    const n = shape.getAttribute("normal").array;
    const glass = shape.getAttribute("aF").array;
    const position: number[] = [];
    const aP: number[] = [];
    for (let i = 0; i < p.length; i += 9) {
      if (glass[i / 3] < 0.5 || n[i + 2] < 0.5) continue;
      const x = [p[i], p[i + 3], p[i + 6]];
      const y = [p[i + 1], p[i + 4], p[i + 7]];
      const [x0, x1, y0, y1] = [
        Math.min(...x),
        Math.max(...x),
        Math.min(...y),
        Math.max(...y),
      ];
      for (let k = 0; k < 3; k++) {
        position.push(x[k], y[k], p[i + k * 3 + 2]);
        aP.push(
          (x0 + x1) / 2,
          (y0 + y1) / 2,
          (x[k] - x0) / (x1 - x0 || 1),
          (y[k] - y0) / (y1 - y0 || 1),
        );
      }
    }
    const mine = block.flats.filter((f) => f.type === type);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.instanceCount = mine.length;
    setAttributes(geometry, { position: [position, 3], aP: [aP, 4] });
    const home = new Float32Array(mine.flatMap((f) => [f.x, f.y, f.z]));
    geometry.setAttribute("iHome", new THREE.InstancedBufferAttribute(home, 3));
    const yaw = new Float32Array(mine.map((f) => f.yaw));
    geometry.setAttribute("iYaw", new THREE.InstancedBufferAttribute(yaw, 1));
    return geometry;
  });
  // Added afterwards, so that pieceShapes above does not see these meshes.
  const added = meshes.map((geometry) =>
    stage.add(block.group, geometry, material, 1),
  );

  let slot = 0;
  let since = 0;
  let wanted = 0;
  const last = new THREE.Vector3();
  function send(p: THREE.Vector3) {
    waves[slot].set(p.x, p.y, p.z, 0);
    slot = (slot + 1) % waves.length;
    last.copy(p);
    since = 0;
  }
  const point = new THREE.Vector3();

  return {
    update({ t, dt, age, still, whole, mood, touch }: Now) {
      amount.value = (mood.morning + mood.afternoon) * smooth(0, 1, whole);
      for (const mesh of added) mesh.visible = amount.value > 0.001;
      for (const w of waves) if (w.w >= 0) w.w = w.w > 2 ? -1 : w.w + dt;
      since += dt;
      if (still) {
        if (touch.tap) {
          const p = touch.tap.at;
          wanted = wanted && p.distanceTo(last) < 1.5 ? 0 : 1;
          held.set(p.x, p.y, p.z, wanted);
          last.copy(p);
        }
        return;
      }
      if (touch.tap) send(touch.tap.at);
      else if (touch.at) {
        const moved = touch.at.distanceTo(last);
        if ((moved > 1 && since > 0.25) || since > 1.6) send(touch.at);
      } else if (touch.idle > 2 && age > 2 && since > 3.5) {
        const f =
          block.flats[Math.floor(noise(Math.floor(t), 7) * block.flats.length)];
        send(point.set(f.x, f.y + f.height / 2, f.z + block.meta.zf));
      }
    },
  };
}

/** Morning: washing goes out where the visitor points. */
export function createLaundry(stage: Stage, block: Block): Act {
  const { id } = block.meta as Block["meta"] & { id: BlockId };
  return id === "duxton"
    ? glints(stage, block)
    : laundry(stage, block, id === "259");
}
