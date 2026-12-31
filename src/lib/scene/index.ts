import * as THREE from "three";
import { createBlock, type Flat } from "./block";
import { fetchBlock, type BlockId, type View } from "./blocks";
import { createCarpark } from "./carpark";
import { chapterAt, CHAPTER } from "./chapters";
import { addIsland } from "./island";
import { clamp, mix, smooth } from "./math";
import { FREE_LOTS, FULL_AT } from "./occupancy";
import { createPlanter } from "./planting";
import { createPost } from "./post";
import { LOT_SCALE } from "./shaders";
import { addSky } from "./sky";
import { createStage, disposeTree } from "./stage";
import { STACK_STEP, TOWNS } from "./towns";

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
  /** The carpark clock moved by itself. */
  onSlot: (slot: number) => void;
}
export type BlockScene = Awaited<ReturnType<typeof createScene>>;

const MAP_VIEW: View = [1.2, 17, 32.5, 0, 0.2, 0.4];
const CARPARK_VIEW: View = [5.5, 14.2, 27.5, 0.9, 0.2, 1.6];
/** Below this width the text sits under the scene instead of beside it. */
const NARROW = 1000;
const UNDERGROUND = -15;
const FADE_MS = 420;

export async function createScene(options: SceneOptions, first: BlockId) {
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
  const post = createPost(renderer, uniforms.uT);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 700);

  let block = createBlock(stage, plant, assets);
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
    post.resize(Math.floor(width * density), Math.floor(height * density));
  }
  resize();

  // ---------- pointer ----------
  const pointer = { x: 0, y: 0, active: false };
  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / width) * 2 - 1;
    pointer.y = 1 - (e.clientY / height) * 2;
    pointer.active = true;
  };
  addEventListener("pointermove", onPointer, { signal });
  addEventListener("pointerdown", onPointer, { signal });
  document.addEventListener("pointerleave", () => (pointer.active = false), { signal });

  const raycaster = new THREE.Raycaster();
  const facade = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const seaLevel = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  /** Where the block opens: under the pointer, or wandering when there is none. */
  const opening = new THREE.Vector3(0, 20, 0);
  const hit = new THREE.Vector3();
  const drift = { x: 0, y: 0 };

  // ---------- time ----------
  let progress = 0;
  let last = performance.now();
  let shownAt = last;
  let visible = false;
  let lost = false;
  let town = 0;
  const speed = { frames: 0, slow: 0 };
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

    moveCamera(p, age);
    if (pointer.active) raycaster.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
    const touching = updateOpening(t);
    if (onMap > 0.6 && pointer.active) town = nearestTown() ?? town;

    const solid = p < 1.5 ? 1 - apart : rebuilt;
    const open = movePieces({ p, own, t, dt, age, apart, onMap, solid, touching });
    runClock(inCarpark, dt);

    const { opened, core, lift, gone, sink, shore, lot, lotSink } = state;
    const leaving = p < 1.5;
    opened.value = leaving ? smooth(0.02, 0.2, apart) : 1 - smooth(0.9, 1, rebuilt);
    const settled = leaving ? 1 - smooth(0.02, 0.3, apart) : smooth(0.93, 1, rebuilt);
    const flash = p < 1 ? smooth(0, 0.08, apart) * (1 - smooth(0.08, 0.3, apart)) : 0;
    core.value = clamp(open * 0.5) * settled + flash;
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
    const [x, y, z, lookX, lookY, lookZ] = a.map((v, i) => mix(v, b[i], k));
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
    camera.lookAt(lookX, lookY, lookZ);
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
  }

  function updateOpening(t: number) {
    const { meta } = block;
    facade.constant = -meta.zf;
    const touching =
      pointer.active &&
      !still &&
      raycaster.ray.intersectPlane(facade, hit) !== null &&
      hit.y > 0 &&
      hit.y < block.topAt(hit.x) + 0.6;
    if (!touching) {
      hit.set(
        (Math.sin(t * 0.27) * 0.27 - 0.1) * block.width,
        (0.4 + 0.18 * Math.sin(t * 0.23 + 1)) * meta.idle,
        0,
      );
    }
    opening.lerp(hit, still ? 1 : 0.09);
    return touching;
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
    solid: number;
    touching: boolean;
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

    let open = 0;
    flats.forEach((f, i) => {
      const s = slide(f, m);
      open += s;
      const pose = poseOf(f, i, s, m);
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
    return open;
  }

  /** Spring a piece out of the wall when the opening is near it. */
  function slide(f: Flat, { dt, solid, touching }: Moment) {
    const d = Math.hypot((f.x - opening.x) * 0.62, f.y + f.height / 2 - opening.y);
    const pull = Math.exp((-d * d) / 1.9) * (touching ? 1 : 0.55);
    const want = pull * solid * solid * (0.5 + 0.65 * f.r[0]);
    f.speed += ((want - f.push) * 46 - f.speed * 9) * dt;
    f.push = still ? want : f.push + f.speed * dt;
    return Math.max(0, f.push);
  }

  function poseOf(f: Flat, i: number, s: number, m: Moment): Pose {
    const { meta, mapScale } = block;
    const { p, own, t, age, apart, onMap } = m;
    const { r } = f;
    const car = carpark.cars[i];
    const outX = s * Math.sin(f.yaw) * meta.push;
    const outZ = s * Math.cos(f.yaw) * meta.push;
    // Lights are on for the first few seconds, then go out one by one, except for four.
    const morning = age > 5 ? 0 : 1 - smooth(0, 0.12, age - 1.1 - r[1] * 2.7);
    const pose: Pose = {
      x: outX,
      y: 0,
      z: outZ,
      yaw: f.yaw,
      spin: s * 0.24 * (r[1] - 0.5),
      size: 1,
      glow: s * 0.9,
      alone: smooth(0.02, 0.45, s),
      light: f.lit ? 1 : morning,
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
      pose.x = mix(pose.x, outX, homing);
      pose.y = mix(pose.y, 0, homing) + hop * (2 + r[4] * 3);
      pose.z = mix(pose.z, outZ, homing);
      pose.size = mix(pose.size, 1, homing);
      pose.spin = hop * (r[1] - 0.5) * 2;
      pose.yaw = mix(pose.yaw, f.yaw, homing);
      pose.alone = 1 - smooth(0.93, 1, homing) * (1 - smooth(0.02, 0.45, s));
      pose.glow = s * 0.9 * homing + hop * 0.2;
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
    if (speed.slow <= 0.7 || density <= 0.7) return;
    density = Math.max(0.7, density - 0.25);
    Object.assign(speed, { frames: 0, slow: 0 });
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
  request = requestAnimationFrame(loop);

  return {
    /** Swap in another block, keeping the scroll position. */
    async show(id: BlockId) {
      const next = await fetchBlock(options.assets, id, options.onProgress, signal);
      options.onHidden();
      await new Promise((done) => setTimeout(done, still ? 0 : FADE_MS));
      if (signal.aborted) return;
      world.remove(block.group);
      block.dispose();
      block = createBlock(stage, plant, next);
      world.add(block.group);
      visible = false; // replays the arrival and reports the first frame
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
      renderer.dispose();
    },
  };
}
