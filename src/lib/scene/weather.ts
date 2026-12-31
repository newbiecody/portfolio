import * as THREE from "three";
import type { Act, Now } from "./acts";
import type { Block } from "./block";
import { clamp, mix, smooth } from "./math";
import type { Stage } from "./stage";

/**
 * Height at which `uCloud.xy` means what it says. The shadow slants along the sun, so it sits further
 * back and left on the lawn, and further forward and right up the facade.
 */
const CLOUD_Y = 3.5;

/** Sunlight left at a world position under the cloud, 1 when there is none. Included in every shader. */
export const shadeGlsl = /* glsl */ `
uniform vec4 uCloud;
vec3 shade(vec3 w) {
  if(uCloud.w<=0.)return vec3(1.);
  // Longer front to back than it is wide, so it reaches the lawn and trees in front of the block.
  vec2 q = (w.xz-uSun.xz/uSun.y*(w.y-${CLOUD_Y.toFixed(1)})-uCloud.xy)*vec2(1, .55)/uCloud.z;
  if(dot(q, q)>2.4)return vec3(1.);
  float d = length(q)+(vn(q*2.6+7.+uT*.05)-.5)*.7+(vn(q*6.5-uT*.08)-.5)*.26;
  return mix(vec3(1.), vec3(.22, .31, .52), smoothstep(1.04, .80, d)*uCloud.w);
}
`;

const DROPS = 520;
const SHOWER = 8;
/** Strength of a passing cloud. A shower takes it to 1. */
const PASSING = 0.78;
/** Drifting speed, in scene units per second, and how far out of sight a new cloud starts. */
const WIND = 1.5;
const GAP = 7;

const rain = {
  vertex: /* glsl */ `
attribute vec4 aD;
uniform float uT, uTop, uFar;
uniform vec4 uRain;
varying vec2 vU;
varying float vA;
void main() {
  // position: x across the streak (-1 to 1), y along it (0 to 1). aD: where in the cloud, and a phase.
  float len = .55+.55*aD.w, fall = fract(aD.z+uT*(13.+4.*aD.w)/uTop);
  float y = uTop*(1.-fall)+position.y*len;
  vec3 p = vec3(uRain.x+aD.x*uRain.z+(y-uTop*.6)*.16, y, uRain.y+aD.y);
  p.x+=position.x*.018*uFar;
  vU = position.xy;
  vA = uRain.w*smoothstep(1., .55, abs(aD.x))*smoothstep(uTop, uTop-2.2, y)*smoothstep(0., .6, y);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}
`,
  fragment: /* glsl */ `
varying vec2 vU;
varying float vA;
void main() {
  float a = vA*(1.-abs(vU.x))*sin(vU.y*3.14159);
  gl_FragColor = vec4(.62, .74, .92, a);
}
`,
};

const cloud = {
  vertex: /* glsl */ `
uniform vec3 uAt;
uniform vec2 uSize;
varying vec2 vU;
void main() {
  vU = position.xy;
  vec4 v = viewMatrix*vec4(uAt, 1.);
  v.xy+=position.xy*uSize;
  gl_Position = projectionMatrix*v;
}
`,
  fragment: /* glsl */ `
uniform float uA, uWet;
varying vec2 vU;
float puff(vec2 p, vec2 c, float r) {
  return smoothstep(1., .25, length(p-c)/r);
}
void main() {
  // A flat base with a few heaped puffs, its edge broken up by noise. The quad is 2.6 by 1.
  vec2 p = vU*vec2(2.6, 1.);
  float n = fbm(p*2.6+vec2(uT*.05, 0.)), m = fbm(p*6.+9.-uT*.04);
  vec2 q = p+(vec2(n, m)-.5)*.42;
  float d = puff(q*vec2(.55, 1.), vec2(0., -.18), .72);
  d+=puff(q, vec2(-.95, -.08), .62)+puff(q, vec2(-.25, .16), .78)+puff(q, vec2(.6, .05), .70)+puff(q, vec2(1.35, -.2), .46);
  d+=(n-.5)*.8+(m-.5)*.35;
  float a = smoothstep(.10, .75, d)*smoothstep(-.62, -.30, q.y)*uA;
  a*=smoothstep(1., .80, abs(vU.x))*smoothstep(1., .72, abs(vU.y));
  float lit = smoothstep(-.45, .55, q.y+(n-.5)*.9);
  vec3 c = mix(mix(vec3(.46, .57, .72), vec3(1.12, 1.13, 1.14), lit), mix(vec3(.13, .18, .27), vec3(.46, .54, .66), lit), uWet);
  gl_FragColor = vec4(c, a);
}
`,
};

/** Afternoon: a cloud follows the pointer, and a tap brings a shower. */
/** The same test as `shade`, for things that react to the shadow. */
export function underCloud(at: THREE.Vector3, cloud: THREE.Vector4, sun: THREE.Vector3) {
  const lift = (at.y - CLOUD_Y) / sun.y;
  return (
    Math.hypot(at.x - sun.x * lift - cloud.x, (at.z - sun.z * lift - cloud.y) * 0.55) < cloud.z
  );
}

export function createWeather(stage: Stage, block: Block): Act {
  const { meta } = block;
  const value = stage.uniforms.uCloud.value;
  const left = meta.top[0][0];
  const right = meta.top[meta.top.length - 1][0];
  const roof = Math.max(...meta.top.map(([, y]) => y));
  const radius = clamp(block.width * 0.25, 3.2, 4.8);
  const front = meta.zf;
  // Capped so a tall block's cloud stays in the picture.
  const top = Math.min(roof + 1.4, 12.2);

  const clouds = {
    uAt: { value: new THREE.Vector3() },
    uSize: { value: new THREE.Vector2() },
    uA: { value: 0 },
    uWet: { value: 0 },
  };
  const quad = new THREE.PlaneGeometry(2, 2);
  const options = { transparent: true, depthWrite: false };
  const puff = stage.add(block.group, quad, stage.material(cloud, clouds, options), 2);

  const drops = new THREE.InstancedBufferGeometry();
  drops.instanceCount = DROPS;
  drops.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  const seeds = new Float32Array(DROPS * 4);
  for (let i = 0; i < DROPS; i++) {
    // Across the cloud, depth around the block's front, phase of the fall, length and speed.
    seeds.set(
      [Math.random() * 2 - 1, Math.random() * 3.5 - 1.5, Math.random(), Math.random()],
      i * 4,
    );
  }
  drops.setAttribute("aD", new THREE.InstancedBufferAttribute(seeds, 4));
  const pour = { value: new THREE.Vector4(0, front, radius, 0) };
  const streaks = stage.add(
    block.group,
    drops,
    stage.material(rain, { uRain: pour, uTop: { value: top } }, options),
    3,
  );
  puff.visible = streaks.visible = false;

  /** Where the shadow's middle falls on the facade. */
  const spot = { x: left - 2, y: CLOUD_Y, z: front };
  const goal = { ...spot };
  let strength = 0;
  /** Seconds since the shower began, past SHOWER when there is none. */
  let shower = Infinity;
  /** Reduced motion: whether a tap has left the shadow there. */
  let held = false;

  function glide(dt: number, rate: number) {
    const k = strength < 0.03 ? 1 : 1 - Math.exp(-dt * rate);
    spot.x += (goal.x - spot.x) * k;
    spot.y += (goal.y - spot.y) * k;
    spot.z += (goal.z - spot.z) * k;
  }

  function update({ dt, still, mood, whole, touch }: Now) {
    const present = mood.afternoon * whole;
    if (present <= 0) {
      strength = 0;
      shower = Infinity;
      held = false;
      value.w = 0;
      puff.visible = streaks.visible = false;
      return;
    }

    const { tap, at } = touch;
    shower += dt;
    let wet = 0;
    let want = 0;
    if (still) {
      if (tap) {
        held = !held;
        if (held) Object.assign(spot, { x: tap.at.x, y: tap.at.y, z: tap.at.z });
      }
      want = held ? 1 : 0;
      strength += clamp(want - strength, -dt / 0.5, dt / 0.5);
    } else {
      if (tap) {
        // A second tap moves the shower without restarting its fade in.
        shower = shower < SHOWER - 1.5 ? Math.min(shower, 0.8) : 0;
        Object.assign(goal, { x: tap.at.x, y: tap.at.y, z: tap.at.z });
      }
      if (shower < SHOWER) {
        wet = smooth(0, 0.9, shower) * (1 - smooth(SHOWER - 2, SHOWER, shower));
        want = shower < SHOWER - 2 ? 1 : PASSING * (1 - smooth(SHOWER - 2, SHOWER - 0.8, shower));
        glide(dt, 4);
      } else if (shower - dt < SHOWER && !at) {
        // Rained out. The next cloud comes from upwind, not back over the same spot.
        spot.x = left - radius - GAP;
      } else if (at) {
        Object.assign(goal, { x: at.x, y: at.y, z: at.z });
        want = PASSING;
        glide(dt, 2.2);
      } else if (touch.idle > 2.5) {
        // Carries on downwind from wherever it was left, then comes round again after a gap.
        spot.x += WIND * dt;
        if (spot.x > right + radius) spot.x = left - radius - GAP;
        spot.y += (CLOUD_Y - spot.y) * (1 - Math.exp(-dt * 0.4));
        spot.z += (front - spot.z) * (1 - Math.exp(-dt * 0.4));
        want =
          PASSING *
          smooth(left - radius, left + radius * 0.5, spot.x) *
          (1 - smooth(right - radius * 0.5, right + radius, spot.x));
      } else {
        // The pointer has only just left: finish the glide and wait.
        glide(dt, 2.2);
        want = strength;
      }
      strength += (want - strength) * (1 - Math.exp(-dt * 3.5));
    }

    const w = strength * present;
    const spread = radius * (1 + 0.4 * wet);
    const slantX = stage.uniforms.uSun.value.x / stage.uniforms.uSun.value.y;
    const slantZ = stage.uniforms.uSun.value.z / stage.uniforms.uSun.value.y;
    value.set(
      spot.x - slantX * (spot.y - CLOUD_Y),
      spot.z - slantZ * (spot.y - CLOUD_Y),
      spread,
      w > 0.002 ? w : 0,
    );

    puff.visible = w > 0.002;
    clouds.uAt.value.set(spot.x + 0.6, top, front + 0.5);
    clouds.uSize.value.set(spread * 1.15, spread * mix(0.44, 0.5, wet));
    clouds.uA.value = Math.min(1, w / PASSING) * 0.96;
    clouds.uWet.value = wet;

    pour.value.set(spot.x, front, spread * 0.95, wet * present * 0.7);
    streaks.visible = pour.value.w > 0.002;
  }

  return { update };
}
