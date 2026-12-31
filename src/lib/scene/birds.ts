import * as THREE from "three";
import type { Act, Now } from "./acts";
import type { Block } from "./block";
import { clamp, mix, smooth } from "./math";
import { setAttributes, type Stage } from "./stage";

const FEWEST = 3;
const MOST = 10;
const flockSize = () => FEWEST + Math.floor(Math.random() * (MOST - FEWEST + 1));

/** Size per unit of distance from the camera. Bigger than life, or a bird would be a pixel wide. */
const SIZE = 0.0105;

// Scene units and seconds.
const SLOW = 2.4;
const FAST = 5.2;
/** When the pointer is far away. */
const SPRINT = 9.5;
const SIGHT = 2.8;
const ELBOW_ROOM = 0.95;

/** Local axes: x to the right, y up, z forward. aB is signed distance along a wing, then paint. */
function bird() {
  const position: number[] = [];
  const aB: number[] = [];
  type Corner = [x: number, y: number, z: number, along: number];
  const triangle = (paint: number, ...corners: Corner[]) => {
    for (const [x, y, z, along] of corners) {
      position.push(x, y, z);
      aB.push(along, paint);
    }
  };
  const quad = (paint: number, a: Corner, b: Corner, c: Corner, d: Corner) => {
    triangle(paint, a, b, c);
    triangle(paint, a, c, d);
  };

  const DARK = 0;
  const WHITE = 1;
  const BEAK = 2;
  const TIP = 3;
  const rings = [
    [0.47, 0.004],
    [0.38, 0.03],
    [0.31, 0.07],
    [0.2, 0.068],
    [0.05, 0.088],
    [-0.14, 0.07],
    [-0.32, 0.02],
  ];
  for (let i = 1; i < rings.length; i++) {
    const [[z0, r0], [z1, r1]] = [rings[i - 1], rings[i]];
    for (let k = 0; k < 6; k++) {
      const [a, b] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
      const at = (z: number, r: number, t: number): Corner => [
        Math.cos(t) * r,
        Math.sin(t) * r,
        z,
        0,
      ];
      quad(i === 1 ? BEAK : DARK, at(z0, r0, a), at(z0, r0, b), at(z1, r1, b), at(z1, r1, a));
    }
  }
  quad(DARK, [-0.03, 0, -0.26, 0], [0.03, 0, -0.26, 0], [0.09, 0, -0.5, 0], [-0.09, 0, -0.5, 0]);
  quad(WHITE, [-0.09, 0, -0.5, 0], [0.09, 0, -0.5, 0], [0.1, 0, -0.56, 0], [-0.1, 0, -0.56, 0]);

  // Distance along the wing, front edge, back edge.
  const wing = [
    [0, 0.12, -0.13],
    [0.35, 0.16, -0.14],
    [0.62, 0.11, -0.15],
    [1, -0.09, -0.17],
  ];
  for (const side of [-1, 1]) {
    for (let i = 1; i < wing.length; i++) {
      const [[s0, f0, b0], [s1, f1, b1]] = [wing[i - 1], wing[i]];
      const [m0, m1] = [mix(f0, b0, 0.45), mix(f1, b1, 0.45)];
      const at = (s: number, z: number): Corner => [0, 0, z, s * side];
      const paint = i === 3 ? TIP : DARK;
      quad(paint, at(s0, f0), at(s1, f1), at(s1, m1), at(s0, m0));
      quad(i === 2 ? WHITE : paint, at(s0, m0), at(s1, m1), at(s1, b1), at(s0, b0));
    }
  }
  return setAttributes(new THREE.InstancedBufferGeometry(), {
    position: [position, 3],
    aB: [aB, 2],
  });
}

const shader = {
  vertex: /* glsl */ `
attribute vec2 aB;
attribute vec4 iAt;
attribute vec3 iWay;
attribute vec3 iFly;
varying vec3 vW;
varying float vPaint;
void main() {
  vPaint = aB.y;
  // iFly: beat, how hard it flaps, lean into the turn.
  vec3 p = position;
  float s = abs(aB.x);
  if(s>0.||aB.x!=0.) {
    float lift = iFly.y*sin(iFly.x-s*.9)+.14;
    p.x = sign(aB.x)*(.05+s*.56*cos(lift));
    p.y = .03+s*.56*sin(lift);
  }
  vec3 f = normalize(iWay), r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
  float c = cos(iFly.z), d = sin(iFly.z);
  vec3 r2 = r*c+u*d, u2 = u*c-r*d;
  vW = iAt.xyz+(r2*p.x+u2*p.y+f*p.z)*iAt.w;
  gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.);
}
`,
  fragment: /* glsl */ `
varying vec3 vW;
varying float vPaint;
uniform float uPale;
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 dark = vec3(.045, .048, .056);
  vec3 c = vPaint>2.5?dark:vPaint>1.5?vec3(.75, .42, .06):vPaint>.5?vec3(.86):mix(dark, vec3(.9), uPale);
  c*=.55+.75*abs(dot(n, uSun));
  gl_FragColor = vec4(fog(relight(c, vW), vW), 1.);
}
`,
};

interface Bird {
  at: THREE.Vector3;
  going: THREE.Vector3;
  beat: number;
  effort: number;
  lean: number;
  /** In the picture, or on its way in or out of it. */
  here: boolean;
  /** Each likes its own spot in the flock. */
  offset: THREE.Vector3;
}

/**
 * Morning and afternoon: a small flock follows the pointer. Javan mynahs, except in front of the
 * Pinnacle’s dark walls, which need white birds.
 */
export function createBirds(stage: Stage, block: Block): Act {
  const { meta } = block;
  const left = meta.top[0][0];
  const right = meta.top[meta.top.length - 1][0];
  const roof = Math.max(...meta.top.map(([, y]) => y));
  const front = meta.zf + 0.9;
  const middle = (left + right) / 2;

  const geometry = bird();
  const attribute = (size: number) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };
  const [iAt, iWay, iFly] = [attribute(4), attribute(3), attribute(3)];
  geometry.setAttribute("iAt", iAt);
  geometry.setAttribute("iWay", iWay);
  geometry.setAttribute("iFly", iFly);
  geometry.instanceCount = MOST;
  const mesh = stage.add(block.group, geometry, stage.material(shader, { uPale: { value: Number(meta.id === "duxton") } }));
  mesh.visible = false;

  const birds: Bird[] = Array.from({ length: MOST }, () => ({
    at: new THREE.Vector3(),
    going: new THREE.Vector3(1, 0, 0),
    beat: Math.random() * 6,
    effort: 0.8,
    lean: 0,
    here: false,
    offset: new THREE.Vector3().randomDirection().multiplyScalar(0.8),
  }));

  let count = flockSize();
  /** Seconds until some leave or others join. */
  let change = 12;
  /** Seconds since a tap startled them. */
  let fright = Infinity;
  /** On touch screens the last tap stands in for the pointer for a while. */
  let called = Infinity;
  const goal = new THREE.Vector3(middle, roof * 0.7, front + 2);
  const scare = new THREE.Vector3();
  const [push, way, near, turn] = [0, 1, 2, 3].map(() => new THREE.Vector3());

  function enter(b: Bird, i: number) {
    const side = i % 5 ? 1 : -1; // mostly from the right, away from the text
    b.at.set(
      side > 0 ? right + 7 + i * 0.6 : left - 9,
      roof * (0.6 + Math.random() * 0.5) + 1,
      front + 1.5 + Math.random() * 2,
    );
    b.going.set(-side * 4, -0.3, 0);
    b.here = true;
  }

  function choose(now: Now) {
    const { t, dt, touch } = now;
    called += dt;
    if (touch.tap && !touch.at) called = 0;
    if (touch.near && now.mood.morning > 0.5) {
      goal.copy(touch.near);
    } else if (called > 7) {
      // Nobody to follow: wander along the front, now and then above the roof.
      goal.set(
        middle + Math.sin(t * 0.31) * (right - left) * 0.42,
        roof * (0.68 + 0.36 * Math.sin(t * 0.23 + 1)),
        front + 2 + Math.sin(t * 0.4),
      );
    }
    goal.x = clamp(goal.x, left - 1.5, right + 2);
    goal.y = clamp(goal.y, 2, roof + 2.5);
  }

  /** Craig Reynolds' three rules, plus a wish to be near the goal and out of the walls. */
  function steer(b: Bird, i: number, staying: boolean, t: number) {
    let company = 0;
    push.set(0, 0, 0);
    way.set(0, 0, 0);
    near.set(0, 0, 0);
    for (const other of birds) {
      if (other === b || !other.here) continue;
      const d = b.at.distanceTo(other.at);
      if (d > SIGHT) continue;
      company++;
      way.add(other.going);
      near.add(other.at);
      if (d < ELBOW_ROOM && d > 0.001) {
        turn.subVectors(b.at, other.at).multiplyScalar((ELBOW_ROOM / d - 1) / d);
        push.add(turn);
      }
    }
    turn.set(0, 0, 0).addScaledVector(push, 9);
    if (company) {
      turn.addScaledVector(way.divideScalar(company).sub(b.going), 1.1);
      turn.addScaledVector(near.divideScalar(company).sub(b.at), 0.45);
    }

    if (staying) {
      way.copy(goal).add(b.offset).sub(b.at);
      const d = way.length();
      // Close in, they circle the goal instead of piling onto it.
      const circle = 1 - smooth(1, 3, d);
      way.normalize().multiplyScalar(mix(SLOW, SPRINT, smooth(1, 7, d)));
      turn.addScaledVector(way.sub(b.going), mix(4, 1.9, circle));
      turn.x += Math.sin(t * 0.9 + i * 0.35) * 1.5 * circle;
      turn.y += Math.cos(t * 1.1 + i * 0.35) * 1.1 * circle;
    } else {
      turn.x += 9;
      turn.y += 2.5;
    }
    if (fright < 1.1) {
      way.subVectors(b.at, scare);
      const d = Math.max(0.5, way.length());
      turn.addScaledVector(way.divideScalar(d), (26 * (1.1 - fright)) / d);
    }
    turn.z += 9 * Math.max(0, front + 0.8 - b.at.z) - 5 * Math.max(0, b.at.z - front - 3.8);
    turn.y += 9 * Math.max(0, 1.5 - b.at.y);
    return turn.clampLength(0, fright < 0.6 ? 26 : 18);
  }

  function pose(b: Bird, i: number, size: number) {
    iAt.setXYZW(i, b.at.x, b.at.y, b.at.z, size);
    iWay.setXYZ(i, b.going.x, b.going.y, b.going.z);
    iFly.setXYZ(i, b.beat, b.effort, b.lean);
  }

  function update(now: Now) {
    const { t, dt, still, mood, whole, touch } = now;
    const shown = (mood.morning + mood.afternoon) * whole;
    mesh.visible = shown > 0.01;
    if (!mesh.visible) {
      for (const b of birds) b.here = false;
      return;
    }
    const size = SIZE * clamp(now.camera.position.distanceTo(goal), 26, 62) * shown;
    if (touch.tap) {
      // A tap brings the flock over on touch screens. With a mouse, it is there already: startle it.
      if (touch.at) {
        fright = 0;
        scare.copy(touch.near ?? touch.tap.at);
      } else {
        goal.copy(touch.tap.at).setZ(front + 2);
      }
      count = flockSize();
      change = 14;
    }
    fright += dt;
    change -= dt;
    if (change < 0) {
      count = flockSize();
      change = 12 + Math.random() * 10;
    }

    if (still) {
      birds.forEach((b, i) => {
        b.at.copy(goal).addScaledVector(b.offset, 1.9);
        b.at.x += (i - count / 2) * 0.35;
        b.going.set(-1, 0.1, 0.25);
        b.beat = i * 1.3;
        pose(b, i, i < count ? size : 0);
      });
    } else {
      choose(now);
      const sheltering = stage.uniforms.uCloud.value.w > 0.85;
      birds.forEach((b, i) => {
        const staying = i < count && !sheltering;
        if (!b.here) {
          if (staying && now.age > 0.6 + i * 0.12) enter(b, i);
          return pose(b, i, 0);
        }
        const force = steer(b, i, staying, t);
        const [vx, vz] = [b.going.x, b.going.z];
        b.going.addScaledVector(force, dt);
        // Birds rarely climb or dive steeply.
        b.going.y = clamp(b.going.y, -4, 4);
        b.going.clampLength(SLOW, fright < 1 || staying ? SPRINT : FAST * 1.2);
        b.at.addScaledVector(b.going, dt);

        const flat = Math.hypot(b.going.x, b.going.z) || 1;
        const swerve = (vx * b.going.z - vz * b.going.x) / (flat * flat * Math.max(dt, 0.001));
        b.lean += (clamp(swerve * 0.35, -0.9, 0.9) - b.lean) * Math.min(1, dt * 5);
        // Flaps in bursts and glides in between, but always works to climb.
        const burst = smooth(-0.35, 0.25, Math.sin(t * 1.7 + i * 2.1));
        const effort = b.going.y > 0.5 || fright < 1.5 ? 1 : mix(0.06, 0.8, burst);
        b.effort += (effort - b.effort) * Math.min(1, dt * 6);
        b.beat += dt * mix(9, fright < 1.5 ? 38 : 27, b.effort);

        if (!staying && b.at.x > right + 9) b.here = false;
        pose(b, i, size);
      });
    }
    for (const a of [iAt, iWay, iFly]) a.needsUpdate = true;
  }

  return { update };
}
