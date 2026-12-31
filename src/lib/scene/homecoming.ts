import * as THREE from "three";
import type { Act, Now } from "./acts";
import type { Block, Flat } from "./block";
import type { BlockId } from "./blocks";
import { clamp } from "./math";
import type { Stage } from "./stage";

/** Evening: a lift brings people home. */

interface Shaft {
  x: number;
  z: number;
  yaw: number;
  bottom: number;
  top: number;
}

interface Plan {
  /** Height of one storey. A piece can hold several. */
  storey: number;
  /** How much of a piece's windows one homecoming turns on. */
  home: number;
  /** Radius of round pieces, whose lights bend round them. 0 for flat fronts. */
  round: number;
  car: [width: number, height: number];
  /** Only where a real lift shaft faces the camera. From tools/block-models, in scene units. */
  shafts: Shaft[];
}

const PLANS: Record<BlockId, Plan> = {
  "142": {
    storey: 0.49,
    home: 0.4,
    round: 0,
    car: [0.44, 0.46],
    shafts: [
      { x: 0.77, z: 0.765, yaw: 0, bottom: 0.1, top: 7.85 },
      { x: 7.26, z: 0.765, yaw: 0, bottom: 0.1, top: 6.05 },
    ],
  },
  // The lift core, seen through the gap between the two front cylinders.
  "259": {
    storey: 0.448,
    home: 0.35,
    round: 1.05,
    car: [0.4, 0.42],
    shafts: [{ x: -0.06, z: 0.775, yaw: 0.227, bottom: 0.1, top: 11 }],
  },
  duxton: { storey: 0.2095, home: 0.18, round: 0, car: [0, 0], shafts: [] },
  rochor: { storey: 0.35, home: 0.3, round: 0, car: [0, 0], shafts: [] },
};

/** Lengths of corridor light are about this long, and come on one at a time. */
const SEGMENT = 0.65;
/** Half the arc a round piece's light covers, in radians. */
const ARC = 1.3;
/** How fast the corridor lights run outward, in scene units per second. */
const RUN = 6;
/** How long a corridor stays lit once nobody is pointing at its floor. */
const HOLD = 3.5;
/** The pointer has to stay on one floor this long, moving slowly, before the lift is called. */
const REST = 0.3;
const SLOW = 1.2;

const corridorShader = (storeys: number) => ({
  vertex: /* glsl */ `
attribute vec3 iC;
attribute vec4 iS;
attribute vec2 iK;
uniform vec4 uRun[${storeys}];
uniform float uRound, uTall, uShow, uFar;
varying vec2 vU;
varying float vOn;
void main() {
  float yaw = iS.x, x = iS.y+position.x*iS.z, mid = iS.y;
  vec3 p, at;
  if(uRound>0.) {
    vec2 to = cameraPosition.xz-iC.xz;
    float base = atan(to.x, to.y), a = base+x/uRound, m = base+mid/uRound;
    p = iC+vec3(sin(a), 0, cos(a))*uRound;
    at = iC+vec3(sin(m), 0, cos(m))*uRound;
  } else {
    vec3 across = vec3(cos(yaw), 0, -sin(yaw)), out_ = vec3(sin(yaw), 0, cos(yaw));
    p = iC+across*x+out_*iS.w;
    at = iC+across*mid+out_*iS.w;
  }
  // A little taller from far away, so the line survives on a phone.
  p.y += position.y*uTall*mix(1., 1.35, clamp(uFar-1., 0., 1.));
  vec4 run = uRun[int(iK.x+.5)];
  vOn = run.w*clamp((run.z-distance(at.xz, run.xy))/.45, 0., 1.)*uShow;
  vU = vec2(position.x+.5, position.y+.5);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
  if(vOn<=0.)gl_Position = vec4(2., 2., 2., 1.);
}
`,
  fragment: /* glsl */ `
varying vec2 vU;
varying float vOn;
void main() {
  float line = smoothstep(.66, .74, vU.y)*(1.-smoothstep(.93, 1., vU.y));
  float spill = pow(clamp(vU.y/.74, 0., 1.), 2.)*(1.-line);
  float ends = smoothstep(0., .04, vU.x)*smoothstep(1., .96, vU.x);
  vec3 c = vec3(2.3, 1.6, .75)*line+vec3(.60, .30, .07)*spill;
  gl_FragColor = vec4(c, line*.95+spill*.2)*ends*vOn;
}
`,
});

/** The shaft's glazed slot, and the car in it. `position` runs -1 to 1 across the glow around each. */
const liftShader = {
  vertex: /* glsl */ `
uniform vec2 uSize;
uniform float uY, uPad;
varying vec2 vU;
void main() {
  vec3 p = position;
  p.xy *= uSize*.5+uPad;
  vU = p.xy;
  p.y += uY;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
}
`,
  fragment: /* glsl */ `
uniform vec2 uSize;
uniform float uShow, uDoor, uPad;
varying vec2 vU;
float box(vec2 p, vec2 half_) {
  vec2 d = abs(p)-half_;
  return length(max(d, 0.))+min(max(d.x, d.y), 0.);
}
void main() {
  vec2 half_ = uSize*.5;
  float d = box(vU, half_), aa = fwidth(vU.x)*.8;
  float in_ = 1.-smoothstep(-aa, aa, d);
  if(uPad<=0.) {
    gl_FragColor = vec4(vec3(.035, .05, .07), .82)*in_*uShow;
    return;
  }
  vec2 q = vU/half_;
  // Warm inside, a door seam that opens on arrival, and a dark frame.
  float gap = .06+uDoor*.62;
  vec3 c = vec3(2.1, 1.35, .55)*(.8+.25*q.y);
  c = mix(c*.55, c*(1.+uDoor*.35), 1.-smoothstep(gap-.05, gap+.05, abs(q.x)));
  c = mix(c, vec3(.05, .045, .04), smoothstep(.78, .86, max(abs(q.x), abs(q.y))));
  float halo = exp(-max(d, 0.)*11.)*(1.-smoothstep(uPad*.55, uPad, d))*(1.-in_);
  gl_FragColor = vec4(c*in_+vec3(1.0, .58, .2)*halo*.75, in_+halo*.2)*uShow;
}
`,
};

/** A lift that speeds up and slows down, and finishes braking before it turns back. */
function createLift(shaft: Shaft) {
  return {
    shaft,
    y: shaft.bottom,
    v: 0,
    goal: shaft.bottom,
    fast: false,
    door: 0,
    /** Storey to light on arrival, or -1. */
    floor: -1,
    /** When it next sets off by itself. */
    next: 0,
    move(dt: number) {
      const rest = this.goal - this.y;
      if (!rest && !this.v) return true;
      const [top, a] = this.fast ? [6, 7] : [3.2, 2.4];
      const want = Math.sign(rest) * Math.min(top, Math.sqrt(2 * a * Math.abs(rest)));
      const harder = Math.abs(want) < Math.abs(this.v) || want * this.v < 0 ? 3 : 1;
      this.v += clamp(want - this.v, -a * harder * dt, a * harder * dt);
      this.y += this.v * dt;
      if (Math.abs(this.goal - this.y) < 0.012 && Math.abs(this.v) < 0.4) {
        this.y = this.goal;
        this.v = 0;
        return true;
      }
      return false;
    },
  };
}
type Lift = ReturnType<typeof createLift>;

export function createHomecoming(stage: Stage, block: Block): Act {
  const id = (block.meta as typeof block.meta & { id: BlockId }).id;
  const plan = PLANS[id];
  const { flats } = block;
  const group = new THREE.Group();
  block.group.add(group);

  // ---------- storeys ----------
  /** Only the pieces with homes in them: not the round block's crown. */
  const homes = flats.flatMap((f, i) =>
    !plan.round || f.height > plan.storey * 0.8 ? [{ f, i }] : [],
  );
  const bases: number[] = [];
  const cells = homes.flatMap(({ f, i }) =>
    Array.from({ length: Math.max(1, Math.round(f.height / plan.storey)) }, (_, k) => ({
      f,
      i,
      y: f.y + (f.height / Math.max(1, Math.round(f.height / plan.storey))) * k,
    })),
  );
  for (const { y } of [...cells].sort((a, b) => a.y - b.y)) {
    if (!bases.length || y - bases[bases.length - 1] > plan.storey * 0.4) bases.push(y);
  }
  const storeyAt = (y: number) => {
    let best = 0;
    bases.forEach((b, s) => {
      const off = Math.abs(b + plan.storey / 2 - y);
      if (off < Math.abs(bases[best] + plan.storey / 2 - y)) best = s;
    });
    return best;
  };
  const piecesOn: number[][] = bases.map(() => []);
  for (const c of cells) piecesOn[storeyAt(c.y + plan.storey / 2)].push(c.i);

  // ---------- how far each kind of piece reaches, ignoring awnings and washing ----------
  const reach = block.types.map(({ offset }) => {
    let [left, right, front] = [0, 0, 0];
    block.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.geometry.getAttribute("iOff") !== offset) return;
      const p = o.geometry.getAttribute("position");
      const layer = o.geometry.getAttribute("aT");
      for (let v = 0; v < p.count; v++) {
        if (layer.getX(v) > 0.5) continue;
        left = Math.min(left, p.getX(v));
        right = Math.max(right, p.getX(v));
        front = Math.max(front, p.getZ(v));
      }
    });
    return { left, right, front };
  });

  // ---------- corridor lights ----------
  const [centre, shape, storey]: number[][] = [[], [], []];
  for (const { f, y } of cells) {
    const { left, right, front } = reach[f.type];
    const [from, width] = plan.round
      ? [-ARC * plan.round, 2 * ARC * plan.round]
      : [left, right - left];
    const n = Math.max(1, Math.round(width / SEGMENT));
    const s = storeyAt(y + plan.storey / 2);
    for (let k = 0; k < n; k++) {
      // Just under the ceiling: the quad's top edge is the slab above.
      centre.push(f.x, y + plan.storey * 0.62, f.z);
      shape.push(f.yaw, from + (width / n) * (k + 0.5), width / n, front + 0.025);
      storey.push(s, 0);
    }
  }
  const strip = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1, plan.round ? 6 : 1, 1);
  strip.setIndex(quad.getIndex());
  strip.setAttribute("position", quad.getAttribute("position"));
  strip.setAttribute("iC", new THREE.InstancedBufferAttribute(new Float32Array(centre), 3));
  strip.setAttribute("iS", new THREE.InstancedBufferAttribute(new Float32Array(shape), 4));
  strip.setAttribute("iK", new THREE.InstancedBufferAttribute(new Float32Array(storey), 2));
  strip.instanceCount = storey.length / 2;

  const glow: THREE.ShaderMaterialParameters = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  };
  const show = { value: 0 };
  /** Per storey: where the light started (x, z), how far it has run, and how bright it is. */
  const runs = bases.map(() => new THREE.Vector4());
  const until = bases.map(() => 0);
  stage.add(
    group,
    strip,
    stage.material(
      corridorShader(bases.length),
      {
        uRun: { value: runs },
        uRound: { value: plan.round },
        uTall: { value: Math.max(0.2, plan.storey * 0.6) },
        uShow: show,
      },
      glow,
    ),
    3,
  );

  // ---------- lifts ----------
  const lifts = plan.shafts.map((shaft, n) => {
    const lift = createLift(shaft);
    lift.next = n * 2.5;
    const holder = new THREE.Group();
    holder.position.set(shaft.x, 0, shaft.z);
    holder.rotation.y = shaft.yaw;
    group.add(holder);
    const [w, h] = plan.car;
    const tall = shaft.top - shaft.bottom + h;
    const y = { value: 0 };
    const door = { value: 0 };
    const part = (size: [number, number], at: { value: number }, pad: number, order: number) =>
      stage.add(
        holder,
        new THREE.PlaneGeometry(2, 2),
        stage.material(
          liftShader,
          {
            uSize: { value: new THREE.Vector2(...size) },
            uY: at,
            uPad: { value: pad },
            uShow: show,
            uDoor: door,
          },
          glow,
        ),
        order,
      );
    part([w * 1.12, tall], { value: shaft.bottom + tall / 2 - h / 2 }, 0, 2);
    part([w, h], y, 0.4, 4);
    return Object.assign(lift, { uY: y, uDoor: door });
  });

  // ---------- homes ----------
  const wanted = new Float32Array(flats.length);
  const level = new Float32Array(flats.length);
  /** Homes waiting for their corridor's light to reach them. */
  const due: { piece: number; at: number }[] = [];
  const front = new THREE.Vector3();

  const facesCamera = (f: Flat, camera: THREE.Camera) =>
    plan.round
      ? f.z > 0
      : Math.sin(f.yaw) * (camera.position.x - f.x) +
          Math.cos(f.yaw) * (camera.position.z - f.z) >
        0;

  function comeHome(piece: number) {
    wanted[piece] = Math.min(1, wanted[piece] + plan.home);
  }

  /** Light a storey's corridor outward from (x, z), then one home on it. */
  function arrive(s: number, x: number, z: number, now: Now, piece?: number) {
    const run = runs[s];
    if (run.w < 0.05) run.set(x, z, 0, 0);
    until[s] = now.t + HOLD;
    if (now.still) run.z = 99;
    if (piece === undefined) {
      const open = piecesOn[s].filter((i) => wanted[i] < 1 && facesCamera(flats[i], now.camera));
      piece = open[Math.floor(Math.random() * open.length)];
    }
    if (piece === undefined) return;
    const f = flats[piece];
    const away = Math.hypot(f.x - run.x, f.z - run.y);
    due.push({ piece, at: now.still ? now.t : now.t + Math.max(0, away - run.z) / RUN + 0.35 });
  }

  const liftNear = (x: number) =>
    lifts.reduce((a, b) => (Math.abs(b.shaft.x - x) < Math.abs(a.shaft.x - x) ? b : a));

  function send(lift: Lift, s: number, fast: boolean) {
    const { bottom, top } = lift.shaft;
    lift.goal = s < 0 ? bottom : clamp(bases[s] + plan.car[1] / 2 + 0.02, bottom, top);
    lift.floor = s;
    lift.fast = fast;
  }

  // ---------- touch ----------
  let pointed = -1;
  let resting = 0;
  let called = -1;
  let nextRun = 0.8;

  /** The height on the front face, not on the plane through the piece's middle that the pointer hits. */
  function spot(at: THREE.Vector3, piece: number, camera: THREE.Camera) {
    const f = flats[piece];
    const depth = plan.round || reach[f.type].front;
    const k = clamp(depth / camera.position.distanceTo(at), 0, 0.2);
    return front.copy(at).lerp(camera.position, k);
  }

  function answer(now: Now) {
    const { touch, dt, camera } = now;
    if (touch.tap) {
      const { x, y, z } = spot(touch.tap.at, touch.tap.flat, camera);
      const s = storeyAt(y);
      const piece = piecesOn[s].includes(touch.tap.flat) ? touch.tap.flat : undefined;
      called = s;
      if (!lifts.length) return arrive(s, x, z, now, piece);
      // The tapped home lights at once; the lift follows.
      if (piece !== undefined) comeHome(piece);
      const lift = liftNear(x);
      send(lift, s, true);
      lift.next = now.t + 6;
      return;
    }
    if (!touch.at || touch.flat === null) {
      pointed = called = -1;
      return;
    }
    const { x, y, z } = spot(touch.at, touch.flat, camera);
    const s = storeyAt(y);
    resting = s === pointed && touch.speed < SLOW ? resting + dt : 0;
    pointed = s;
    if (runs[s].w > 0) until[s] = Math.max(until[s], now.t + 1.5);
    if (resting < REST || s === called) return;
    called = s;
    if (!lifts.length) return arrive(s, x, z, now);
    const lift = liftNear(x);
    send(lift, s, false);
    lift.next = now.t + 6;
  }

  function wander(now: Now) {
    if (lifts.length) {
      for (const lift of lifts) {
        if (now.t < lift.next || lift.v || lift.floor >= 0) continue;
        // Up with someone, then back down for the next.
        if (lift.y > lift.shaft.bottom + 0.5) send(lift, -1, false);
        else {
          const reachable = bases.flatMap((b, s) =>
            b < lift.shaft.top && piecesOn[s].some((i) => wanted[i] < 1) ? [s] : [],
          );
          if (reachable.length) {
            send(lift, reachable[Math.floor(Math.random() * reachable.length)], false);
          }
        }
        lift.next = now.t + 3;
      }
    } else if (now.t > nextRun) {
      nextRun = now.t + 2.6;
      const open = homes.filter(({ f, i }) => wanted[i] < 1 && facesCamera(f, now.camera));
      const pick = open[Math.floor(Math.random() * open.length)];
      if (pick) {
        const { f, i } = pick;
        const s = storeyAt(f.y + Math.random() * f.height);
        arrive(s, f.x, f.z, now, i);
      }
    }
  }

  let started = false;

  return {
    update(now) {
      const { t, dt, still } = now;
      show.value = now.mood.evening * now.whole;
      group.visible = show.value > 0.001;
      if (!group.visible) return;
      if (!started) {
        started = true;
        nextRun = t + 0.8;
        for (const lift of lifts) lift.next += t + 0.6;
      }

      answer(now);
      if (!still && now.touch.idle > 2) wander(now);

      for (const lift of lifts) {
        if (still) {
          lift.y = lift.goal;
          lift.v = 0;
        }
        const there = lift.move(dt);
        if (there && lift.floor >= 0) {
          arrive(lift.floor, lift.shaft.x, lift.shaft.z, now);
          lift.floor = -1;
          lift.next = t + 3.2;
          lift.door = 1.6;
        }
        lift.door = there ? Math.max(0, lift.door - dt) : 0;
        lift.uY.value = lift.y;
        const open = still ? 0 : clamp(Math.min(lift.door, (1.6 - lift.door) * 2) * 2, 0, 1);
        lift.uDoor.value += (open - lift.uDoor.value) * Math.min(1, dt * 8);
      }

      for (let s = 0; s < runs.length; s++) {
        const run = runs[s];
        const on = t < until[s];
        if (!on && !run.w) continue;
        run.z += RUN * dt;
        run.w = still ? Number(on) : clamp(run.w + (on ? dt * 5 : -dt / 0.8), 0, 1);
      }

      for (let n = due.length - 1; n >= 0; n--) {
        if (t < due[n].at) continue;
        comeHome(due[n].piece);
        due.splice(n, 1);
      }
      const ease = still ? 1 : Math.min(1, dt * 6);
      for (let i = 0; i < level.length; i++) {
        level[i] += (wanted[i] - level[i]) * ease;
        now.lights[i] = Math.max(now.lights[i], level[i] * show.value);
      }
    },
  };
}
