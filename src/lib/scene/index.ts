import * as THREE from "three";
import type { Now, Touch } from "./acts";
import { createBirds } from "./birds";
import { createBlock, type Block, type Flat } from "./block";
import { fetchBlock, type BlockId, type View } from "./blocks";
import { createCarpark } from "./carpark";
import { chapterAt, CHAPTER } from "./chapters";
import { createCode } from "./code";
import { setDaylight } from "./daylight";
import { createHomecoming } from "./homecoming";
import { addIsland } from "./island";
import { clamp, mix, smooth } from "./math";
import { createNightlights } from "./nightlights";
import { FREE_LOTS, FULL_AT } from "./occupancy";
import { createPlanter } from "./planting";
import { createPost } from "./post";
import { LOT_SCALE } from "./shaders";
import { addSky } from "./sky";
import { createStage, disposeTree, type Stage } from "./stage";
import { PERIODS, singaporeClock, type Period } from "./time";
import { STACK_STEP, TOWNS } from "./towns";
import { createWeather } from "./weather";

export interface SceneOptions {
  canvas: HTMLCanvasElement;
  /** One element per chapter. Their page positions drive the scene. */
  sections: HTMLElement[];
  /** Label that follows the highlighted town. */
  label: HTMLElement;
  /** Page content that slides over the scene. Nothing is drawn once it covers the canvas. */
  cover: HTMLElement;
  /** Folder with one subfolder per block. */
  assets: string;
  onProgress: (text: string) => void;
  /** First frame of a block is on screen. */
  onVisible: () => void;
  /** The canvas has nothing to show for now (swapping blocks, or the GPU went away). */
  onHidden: () => void;
  /** The picture is turning into code, or back. Text needs to be pale meanwhile. */
  onCode: (on: boolean) => void;
  /** Play the long opening rather than the short one. */
  firstVisit: boolean;
  /** The carpark clock moved by itself. */
  onSlot: (slot: number) => void;
}
export type BlockScene = Awaited<ReturnType<typeof createScene>>;

const MAP_VIEW: View = [1.2, 17, 32.5, 0, 0.2, 0.4];
const CARPARK_VIEW: View = [5.5, 14.2, 27.5, 0.9, 0.2, 1.6];
/** Below this width the text sits under the scene instead of beside it. */
const NARROW = 1000;
const UNDERGROUND = -15;
/** A press that moves further than this, in pixels, or lasts longer, is a scroll. */
const TAP_REACH = 10;
const TAP_MS = 500;

const createActs = (stage: Stage, block: Block) =>
  [createBirds, createWeather, createHomecoming, createNightlights].map((create) =>
    create(stage, block),
  );

export async function createScene(options: SceneOptions, first: BlockId, time: Period) {
  const { canvas, sections, label, cover } = options;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lifetime = new AbortController();
  const { signal } = lifetime;

  const assets = await fetchBlock(options.assets, first, options.onProgress, signal);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;

  const stage = createStage();
  const { uniforms, state } = stage;
  const world = new THREE.Scene();
  const plant = createPlanter(stage);
  addSky(stage, world);
  addIsland(stage, world);
  const carpark = createCarpark(stage, world, plant);
  const code = createCode();
  const post = createPost(renderer, uniforms.uT, code);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 700);

  let block = createBlock(stage, plant, assets);
  let acts = createActs(stage, block);
  world.add(block.group);

  // ---------- size ----------
  let width = 0;
  let height = 0;
  let density = Math.min(devicePixelRatio || 1, 1.75);
  function resize() {
    width = Math.max(2, innerWidth);
    height = Math.max(2, innerHeight);
    renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    code.uniforms.uPixel.value = density;
    if (width < NARROW) code.uniforms.uText.value.set(0, 0.5);
    else code.uniforms.uText.value.set((width * 0.045 + 440) / width, 0);
    post.resize(Math.floor(width * density), Math.floor(height * density));
  }
  resize();

  // ---------- pointer ----------
  const pointer = { x: 0, y: 0, active: false, mouse: false };
  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / width) * 2 - 1;
    pointer.y = 1 - (e.clientY / height) * 2;
    pointer.active = true;
    pointer.mouse = e.pointerType === "mouse";
  };
  addEventListener("pointermove", onPointer, { signal });
  addEventListener("pointerdown", onPointer, { signal });

  // Taps act on release, so a finger that starts a scroll on the block does nothing to it.
  let press: { x: number; y: number; at: number } | null = null;
  let tapped: THREE.Vector2 | null = null;
  addEventListener(
    "pointerdown",
    (e) => {
      const control = (e.target as Element).closest?.("a, button, input, nav");
      press = control || !e.isPrimary ? null : { x: e.clientX, y: e.clientY, at: e.timeStamp };
    },
    { signal },
  );
  addEventListener("pointercancel", () => (press = null), { signal });
  addEventListener(
    "pointerup",
    (e) => {
      if (!press) return;
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (moved < TAP_REACH && e.timeStamp - press.at < TAP_MS) {
        tapped = new THREE.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
      }
      press = null;
    },
    { signal },
  );
  document.addEventListener("pointerleave", () => (pointer.active = false), { signal });

  const raycaster = new THREE.Raycaster();
  const facade = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const seaLevel = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  const hit = new THREE.Vector3();
  const drift = { x: 0, y: 0 };
  const touch: Touch = { near: null, at: null, flat: null, speed: 0, tap: null, idle: 0 };
  const lights = new Float32Array(block.flats.length);
  const mood = Object.fromEntries(PERIODS.map((p) => [p, Number(p === time)])) as Now["mood"];

  // ---------- time ----------
  let progress = 0;
  let last = performance.now();
  let shownAt = last;
  let visible = false;
  let lost = false;
  let town = 0;
  let wasCoded = false;
  let introduced = false;
  /** The next frame takes the new time of day at once. */
  let snap = false;
  /** The time of day last asked for. `time` follows once the picture is all code. */
  let wanted = time;
  const speed = { frames: 0, slow: 0, average: 0, before: Infinity };
  const clock = { slot: FULL_AT, byHand: false, wait: 0, reported: FULL_AT };

  function frame(now: number) {
    const elapsed = (now - last) / 1000;
    const dt = Math.min(0.05, elapsed);
    last = now;
    const t = now / 1000;
    const age = still ? 99 : (now - shownAt) / 1000;
    uniforms.uT.value = still ? 20 : t;

    const goal = chapterAt(
      sections.map((s) => s.offsetTop),
      scrollY,
    );
    progress = still ? goal : progress + (goal - progress) * Math.min(1, dt * 4.2);
    const p = progress;
    // The block's own timeline pauses at 2 while the pieces are cars, then carries on to 3.
    const own = p < 2 ? p : p < 3 ? 2 : p - 1;

    /** Pieces flying apart, from the block to "4 of 99". */
    const apart = p < 1.5 ? smooth(0.12, 0.92, p) : 0;
    const onMap = smooth(1.1, 1.85, p) * (1 - smooth(2.12, 2.6, p));
    const inCarpark = smooth(2.3, 2.92, p) * (1 - smooth(3.06, 3.5, p));
    const rebuilt = smooth(2.2, 2.95, own);

    if (p > 0.15) code.skip();
    code.update(dt);
    const coded = code.uniforms.uCode.value > 0.34;
    if (coded !== wasCoded) options.onCode((wasCoded = coded));
    moveCamera(p, age);
    if (pointer.active) raycaster.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
    if (onMap > 0.6 && pointer.active) town = nearestTown() ?? town;

    // Evening and night last until the four lit pieces hang alone. The later chapters are in daylight.
    for (const each of PERIODS) {
      const step = still || snap ? 1 : dt / 1.2;
      mood[each] += clamp(Number(each === time) - mood[each], -step, step);
    }
    snap = false;
    const early = 1 - smooth(1.02, 1.5, p);
    setDaylight(stage, mood.evening * early, mood.night * early);

    const whole = p < 1 ? 1 - smooth(0, 0.12, apart) : 0;
    updateTouch(whole > 0.99, dt);
    lights.fill(0);
    for (const act of acts) act.update({ t, dt, age, still, whole, mood, touch, camera, lights });

    movePieces({ p, own, t, dt, age, apart, onMap });
    runClock(inCarpark, dt);

    const { opened, core, lift, gone, sink, shore, lot, lotSink } = state;
    const leaving = p < 1.5;
    opened.value = leaving ? smooth(0.02, 0.2, apart) : 1 - smooth(0.9, 1, rebuilt);
    // The rooms glow for a moment as the pieces leave.
    core.value = p < 1 ? smooth(0, 0.08, apart) * (1 - smooth(0.08, 0.3, apart)) : 0;
    lift.value = 6 * (leaving ? smooth(0, 0.9, apart) : 1 - smooth(0.55, 1, rebuilt));
    gone.value = leaving ? smooth(0.35, 0.85, apart) : 1 - smooth(0.5, 0.95, rebuilt);
    sink.value = UNDERGROUND * (p < 2 ? smooth(1.02, 1.7, p) : 1 - smooth(2.12, 2.75, own));
    uniforms.uSea.value = p < 2 ? smooth(1.1, 1.7, p) : 1 - smooth(2.2, 2.8, p);
    shore.value = smooth(1.25, 1.95, p) * (1 - smooth(2.1, 2.45, p));
    lot.value = smooth(2.12, 2.6, p) * (1 - smooth(3.12, 3.7, p));
    lotSink.value = UNDERGROUND * (1 - inCarpark);

    placeLabel(onMap > 0.9);
    post.render(world, camera);
    keepUp(elapsed);
  }

  // ---------- camera ----------
  const start = new THREE.Vector3();
  function moveCamera(p: number, age: number) {
    const { meta } = block;
    const viewOf = (chapter: number): View =>
      chapter === CHAPTER.map
        ? MAP_VIEW
        : chapter === CHAPTER.carpark
          ? CARPARK_VIEW
          : (meta.view[Math.min(chapter, 3)] ?? MAP_VIEW);
    const widthOf = (chapter: number) =>
      chapter === CHAPTER.map ? 21.8 : chapter === CHAPTER.carpark ? 25.5 : meta.wide + 1.6;

    const from = Math.min(CHAPTER.carpark, Math.floor(p));
    const k = smooth(0, 1, p - from);
    const [a, b] = [viewOf(from), viewOf(from + 1)];
    let [x, y, z, lookX, lookY, lookZ] = a.map((v, i) => mix(v, b[i], k));
    const fit = mix(widthOf(from), widthOf(from + 1), k);
    const atCarpark = smooth(2.2, 2.95, p) * (1 - smooth(3.05, 3.8, p));

    const narrow = width < NARROW;
    const aspect = width / height;
    const textRight = width * 0.045 + 440;
    const room = Math.max(300, width - textRight - 24);
    const arrive = 1 + 0.08 * (1 - smooth(0, 3, age));
    const distance =
      arrive *
      (narrow
        ? clamp(((1.16 / aspect) * fit) / 21.6, 1, 2.1 + 0.55 * atCarpark)
        : clamp((fit * height) / (0.4987 * room) / 37.6, 1, 2.2));
    /** 1 for the street-level views, 0 for the views from above. */
    const low = 1 - smooth(7, 12, y);

    drift.x += ((pointer.active ? pointer.x : 0) - drift.x) * 0.04;
    drift.y += ((pointer.active ? pointer.y : 0) - drift.y) * 0.04;
    uniforms.uFar.value = distance;
    camera.aspect = aspect;
    camera.position.set(
      x * distance * (narrow ? mix(1, 1.5, low) : 1) + drift.x * 1.3,
      y * mix(distance, 1, low) + drift.y * 0.5,
      z * distance * (narrow ? mix(1, 0.9, low) : 1),
    );
    if (code.near > 0) {
      // Pull back from one of the four lit homes. Equal steps look like equal speed on a log scale.
      const home = block.flats.find((f) => f.lit)!;
      start.set(home.x, home.y + home.height / 2, home.z);
      const reach = camera.position.distanceTo(start);
      camera.position.sub(start).multiplyScalar((1.5 / reach) ** code.near).add(start);
      lookX = mix(lookX, start.x, code.near);
      lookY = mix(lookY, start.y, code.near);
      lookZ = mix(lookZ, start.z, code.near);
    }
    camera.lookAt(lookX, lookY, lookZ);
    camera.rotateZ(code.near * 0.22);
    // Centre the block in the space beside the text, or above it on narrow screens.
    camera.setViewOffset(
      width,
      height,
      narrow ? 0 : -(textRight + room / 2 - width / 2),
      height * (narrow ? 0.16 + 0.075 * atCarpark : -0.03),
      width,
      height,
    );
    camera.updateMatrixWorld();
    if (code.active) {
      code.uniforms.uHome.value.set(0, block.meta.view[0][4], 0);
      start.set(lookX, lookY, lookZ).project(camera);
      code.uniforms.uFocus.value.set((start.x + 1) / 2, (start.y + 1) / 2);
    }
  }

  // ---------- touching the block ----------
  const spot = new THREE.Vector3();
  const before = new THREE.Vector3();
  const near = new THREE.Vector3();
  const air = new THREE.Plane();

  function updateTouch(allowed: boolean, dt: number) {
    air.setComponents(0, 0, 1, -block.meta.zf - 3);
    const over = allowed && pointer.active && pointer.mouse;
    touch.near = over ? raycaster.ray.intersectPlane(air, near) : null;
    const hover = allowed && pointer.active && pointer.mouse ? find(pointer) : null;
    const was = touch.at;
    touch.at = hover && spot.copy(hover.at);
    touch.flat = hover?.flat ?? null;
    const speed = was && touch.at && dt > 0 ? before.distanceTo(spot) / dt : 0;
    touch.speed += (speed - touch.speed) * Math.min(1, dt * 8);
    before.copy(spot);
    touch.tap = allowed && tapped ? find(tapped) : null;
    tapped = null;
    touch.idle = touch.at || touch.tap ? 0 : touch.idle + dt;
  }

  /** The piece at a screen position, among those facing the camera. */
  function find(screen: { x: number; y: number }) {
    raycaster.setFromCamera(new THREE.Vector2(screen.x, screen.y), camera);
    let flat = -1;
    let best = Infinity;
    const at = new THREE.Vector3();
    block.flats.forEach((f, i) => {
      const [nx, nz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
      if (nx * (camera.position.x - f.x) + nz * (camera.position.z - f.z) <= 0) return;
      facade.normal.set(nx, 0, nz);
      facade.constant = -(nx * f.x + nz * f.z);
      if (!raycaster.ray.intersectPlane(facade, hit)) return;
      const across = Math.abs((hit.x - f.x) * nz - (hit.z - f.z) * nx) / (block.meta.w / 2);
      const up = Math.abs(hit.y - f.y - f.height / 2) / (f.height / 2);
      const depth = hit.distanceTo(camera.position);
      // Up to a piece's edge, plus a little so gaps between them still count.
      if (across > 1.15 || up > 1.6 || depth >= best) return;
      [best, flat] = [depth, i];
      at.copy(hit);
    });
    return flat < 0 ? null : { flat, at };
  }

  function nearestTown() {
    const at = raycaster.ray.intersectPlane(seaLevel, hit);
    if (!at) return null;
    let best: number | null = null;
    let reach = 1.6;
    TOWNS.forEach((town, i) => {
      const d = Math.hypot(town.x - at.x, town.z - at.z);
      if (d < reach) [reach, best] = [d, i];
    });
    return best;
  }

  // ---------- the 99 pieces ----------
  interface Moment {
    p: number;
    own: number;
    t: number;
    dt: number;
    age: number;
    apart: number;
    onMap: number;
  }

  /** Offset from home, turn, size and light for one piece. */
  interface Pose {
    x: number;
    y: number;
    z: number;
    yaw: number;
    spin: number;
    size: number;
    /** Light from inside the gaps. */
    glow: number;
    /** Blend from the sunlight baked in place to the sunlight baked alone. */
    alone: number;
    light: number;
  }

  function movePieces(m: Moment) {
    const { flats, types } = block;
    const stretch = m.p < 2 ? smooth(1.05, 1.7, m.p) : 1 - smooth(2.15, 2.75, m.own);
    for (const type of types) type.stretch.value = mix(1, type.mapStretch, stretch);

    flats.forEach((f, i) => {
      const pose = poseOf(f, i, m);
      f.glow += (pose.light - f.glow) * (still ? 1 : Math.min(1, m.dt * 9));

      const type = types[f.type];
      type.offset.setXYZW(f.instance, pose.x, pose.y, pose.z, Math.max(pose.size, 0.0001));
      const [ax, ay, az] = [(f.r[3] - 0.5) * 0.6, f.r[4] - 0.3, f.r[5] - 0.5];
      const l = Math.hypot(ax, ay, az) || 1;
      type.spin.setXYZW(f.instance, ax / l, ay / l, az / l, pose.spin);
      type.glow.setXY(f.instance, Math.min(1.1, pose.glow), pose.alone);
      type.light.setXY(f.instance, f.glow, pose.yaw);
    });
    for (const { offset, spin, glow, light } of types) {
      for (const a of [offset, spin, glow, light]) a.needsUpdate = true;
    }
  }

  function poseOf(f: Flat, i: number, m: Moment): Pose {
    const { meta, mapScale } = block;
    const { p, own, t, age, apart, onMap } = m;
    const { r } = f;
    const car = carpark.cars[i];
    // Lights are on for the first few seconds, then go out one by one, except for four.
    const waking = age > 5 ? 0 : 1 - smooth(0, 0.12, age - 1.1 - r[1] * 2.7);
    const pose: Pose = {
      x: 0,
      y: 0,
      z: 0,
      yaw: f.yaw,
      spin: 0,
      size: 1,
      glow: 0,
      alone: 0,
      light: f.lit ? 1 : Math.max(lights[i], waking * (mood.morning + mood.afternoon)),
    };
    car.formed = 0;
    if (p <= 0.05 || own >= 2.98) return pose;

    if (f.lit) {
      pose.x += f.x * apart * meta.spread;
      pose.y += apart * (0.5 + Math.sin(t * 0.6 + i) * 0.12);
      pose.z += apart * 2.6;
      pose.spin += apart * 0.05 * Math.sin(t * 0.35 + i);
      pose.size = 1 + apart * 0.32;
      pose.glow += apart * 0.35;
      pose.alone = Math.max(pose.alone, apart);
    } else {
      const e = smooth(0, 1, apart * 1.7 - r[2] * 0.7);
      const far = e ** 1.45;
      pose.x += (f.x * 0.25 + (r[3] - 0.5) * 10) * far;
      pose.y += (3 + r[4] * 9) * far;
      pose.z += ((r[5] - 0.5) * 16 + 2) * far;
      pose.spin += e * (r[1] - 0.5) * 3.6;
      pose.size = 1 - smooth(0.45, 1, e);
      pose.alone = Math.max(pose.alone, smooth(0, 0.2, e));
      pose.glow += smooth(0, 0.12, apart) * (1 - smooth(0.1, 0.55, apart)) * 0.7;
    }
    if (p <= 1) return pose;

    // To the map, stacked by town.
    const { slot } = f;
    const delay = slot.y * 0.09 + r[0] * 0.18;
    const toMap = smooth(0, 1, ((p - 1.05) / 0.85 - delay) / 0.55);
    const parking = p < 2 ? 0 : p < 3 ? smooth(0, 1, ((p - 2.08) / 0.86 - r[0] * 0.32) / 0.68) : 1;
    const homing = smooth(0, 1, ((own - 2.1) / 0.85 - r[0] * 0.3) / 0.7);
    const arc = p < 3 ? Math.sin(parking * Math.PI) * (2.2 + r[4] * 2.5) : 0;
    const restX = mix(slot.x, car.x * LOT_SCALE, parking) - f.x;
    const restY = mix(slot.y + 0.204, 0.3, parking) + arc - f.y - f.height / 2;
    const restZ = mix(slot.z, car.z * LOT_SCALE, parking) - f.z;
    pose.x = mix(pose.x, restX, toMap);
    pose.y = mix(pose.y, restY + Math.sin(toMap * Math.PI) * 2.2, toMap);
    pose.z = mix(pose.z, restZ, toMap);
    pose.size = mix(pose.size, mapScale, toMap);
    pose.spin = mix(pose.spin, 0, toMap) + (p > 2 ? arc * 0.35 * (r[1] - 0.5) : 0);
    pose.yaw = mix(pose.yaw, 0, toMap);
    pose.glow *= 1 - toMap;
    pose.alone = 1;

    // And from the carpark back home.
    if (homing > 0) {
      const hop = Math.sin(homing * Math.PI);
      pose.x = mix(pose.x, 0, homing);
      pose.y = mix(pose.y, 0, homing) + hop * (2 + r[4] * 3);
      pose.z = mix(pose.z, 0, homing);
      pose.size = mix(pose.size, 1, homing);
      pose.spin = hop * (r[1] - 0.5) * 2;
      pose.yaw = mix(pose.yaw, f.yaw, homing);
      pose.alone = 1 - smooth(0.93, 1, homing);
      pose.glow = hop * 0.2;
    }

    // Each piece shrinks away as its car grows, and the other way round afterwards.
    car.formed = p < 3 ? smooth(0.8, 0.97, parking) : 1 - smooth(0.02, 0.14, homing);
    pose.size *= 1 - car.formed;
    pose.light = mix(pose.light, slot.town === town ? 1 : 0, onMap);
    return pose;
  }

  // ---------- carpark clock ----------
  function runClock(inCarpark: number, dt: number) {
    if (inCarpark < 0.02) {
      Object.assign(clock, { slot: FULL_AT, byHand: false, wait: 0 });
    } else if (inCarpark > 0.6 && !clock.byHand && !still) {
      clock.wait += dt;
      if (clock.wait > 2.6) clock.slot = (clock.slot + dt * 1.05) % FREE_LOTS.length;
    }
    const slot = Math.floor(clock.slot);
    carpark.update(slot, inCarpark > 0.5, dt, still);
    if (slot !== clock.reported) {
      clock.reported = slot;
      if (!clock.byHand) options.onSlot(slot);
    }
  }

  // ---------- town label ----------
  const name = document.createElement("b");
  const sales = document.createElement("span");
  label.replaceChildren(name, sales);
  const anchor = new THREE.Vector3();
  function placeLabel(show: boolean) {
    label.style.opacity = show ? "1" : "0";
    if (!show) return;
    const t = TOWNS[town];
    if (name.textContent !== t.name) {
      name.textContent = t.name;
      sales.textContent = `${t.sales.toLocaleString("en-US")} resales in 12 months`;
    }
    anchor.set(t.x, t.pieces * STACK_STEP + 0.12, t.z).project(camera);
    const x = ((anchor.x + 1) / 2) * width;
    const y = ((1 - anchor.y) / 2) * height;
    const flip = x + label.offsetWidth > width - 10;
    label.classList.toggle("flip", flip);
    label.style.transform = `translate(${flip ? x - label.offsetWidth : x}px, ${y - label.offsetHeight}px)`;
  }

  /** Lower the resolution if this device can't hold the frame rate. */
  function keepUp(elapsed: number) {
    if (++speed.frames <= 40) return;
    speed.slow = speed.slow * 0.95 + (elapsed > 0.026 ? 0.05 : 0);
    speed.average += (elapsed - speed.average) * (speed.average ? 0.05 : 1);
    // If the last step didn't help, the limit is elsewhere, such as a phone's low power mode.
    if (speed.slow <= 0.7 || density <= 0.7 || speed.average > speed.before * 0.9) return;
    density = Math.max(0.7, density - 0.25);
    Object.assign(speed, { frames: 0, slow: 0, average: 0, before: speed.average });
    resize();
  }

  // ---------- loop ----------
  let request = 0;
  function loop(now: number) {
    request = requestAnimationFrame(loop);
    const covered = cover.getBoundingClientRect().top <= -140; // the cover's top edge is slanted
    const hidden = document.hidden || innerWidth <= 40 || innerHeight <= 40;
    if (covered || hidden || lost) {
      last = now;
      return;
    }
    if (innerWidth !== width || innerHeight !== height) resize();
    if (!visible) {
      last = now;
      shownAt = now;
      if (!introduced && !still && scrollY < height * 0.2) {
        if (options.firstVisit) code.open(singaporeClock(new Date()).split(" ")[0]);
        else code.reveal();
      }
      introduced = true;
    }
    frame(now);
    if (!visible) {
      visible = true;
      options.onVisible();
    }
  }

  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault(); // lets the browser give it back
      lost = true;
      visible = false;
      options.onHidden();
    },
    { signal },
  );
  canvas.addEventListener("webglcontextrestored", () => (lost = false), { signal });

  // Get the slow first-time work done before the opening starts, a little per frame.
  const nextFrame = () => new Promise(requestAnimationFrame);
  const compiled = post.compile(world, camera);
  for (const map of block.maps) {
    await nextFrame();
    renderer.initTexture(map);
  }
  await compiled;
  await nextFrame();
  post.warmUp(world, camera);
  await nextFrame();
  request = requestAnimationFrame(loop);

  return {
    /** Swap in another block, keeping the scroll position. */
    async show(id: BlockId) {
      const next = await fetchBlock(options.assets, id, options.onProgress, signal);
      if (still) options.onHidden();
      else await code.cover();
      if (signal.aborted) return;
      const old = block;
      world.remove(old.group);
      block = createBlock(stage, plant, next);
      acts = createActs(stage, block);
      world.add(block.group);
      await post.compile(world, camera); // before letting go of the old block, to share its shaders
      old.dispose();
      if (still) visible = false; // reports the first frame
      options.onProgress("");
    },
    /** Change the time of day. */
    async setTime(next: Period) {
      if (next === wanted) return;
      wanted = next;
      if (!still) await code.cover();
      time = wanted; // it may have been changed again meanwhile
      snap = true;
      touch.idle = 0;
    },
    /** Move the carpark clock by hand. It stops running by itself. */
    setSlot(slot: number) {
      Object.assign(clock, { slot, byHand: true });
    },
    destroy() {
      lifetime.abort();
      cancelAnimationFrame(request);
      block.dispose();
      disposeTree(world);
      post.dispose();
      code.dispose();
      renderer.dispose();
    },
  };
}
