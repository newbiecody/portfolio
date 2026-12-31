import * as THREE from "three";
import type { BlockAssets } from "./blocks";
import { addEstate } from "./estate";
import { noise } from "./math";
import type { Planter } from "./planting";
import { core, ground, piece, standing } from "./shaders";
import { disposeTree, setAttributes, unpackMesh, type Stage } from "./stage";
import { SLOTS, type Slot } from "./towns";

/** One of the 99 pieces. */
export interface Flat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  height: number;
  /** One of the four that stay behind in "4 of 99". */
  lit: boolean;
  type: number;
  /** Position within its type's instanced mesh. */
  instance: number;
  /** Where it stands on the map. */
  slot: Slot;
  /** Six fixed random numbers, so each piece moves its own way. */
  r: number[];
  /** Spring that slides it out, and its speed. */
  push: number;
  speed: number;
  /** Window light, 0 to 1. */
  glow: number;
}

/** Per-instance values that change every frame. */
export interface PieceType {
  offset: THREE.InstancedBufferAttribute;
  spin: THREE.InstancedBufferAttribute;
  glow: THREE.InstancedBufferAttribute;
  light: THREE.InstancedBufferAttribute;
  stretch: { value: number };
  /** Stretch that makes a stack on the map one even height per piece. */
  mapStretch: number;
}

function texture(image: ImageBitmap) {
  const t = new THREE.Texture(image);
  t.flipY = false; // already flipped while decoding
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return { value: t };
}

/** One HDB block with its lawn, neighbours and trees. */
export function createBlock(stage: Stage, plant: Planter, assets: BlockAssets) {
  const { geo } = assets;
  const { meta } = geo;
  const { state } = stage;
  const group = new THREE.Group();
  const maps = {
    flats: texture(assets.flats),
    apart: texture(assets.apart),
    rest: texture(assets.rest),
    roof: texture(assets.roof),
    ground: texture(assets.ground),
  };
  stage.uniforms.uQ.value = meta.q / 0.175;
  stage.uniforms.uCity.value = meta.city;
  const mapScale = 0.8 / meta.w;

  const flats = geo.flats.map(([x, y, z, yaw, type, , , lit], i): Flat => ({
    x,
    y,
    z,
    yaw,
    type,
    height: geo.mods[type].h,
    lit: lit === 1,
    instance: 0,
    slot: SLOTS[0],
    r: [0, 1, 2, 3, 4, 5].map((s) => noise(i, s)),
    push: 0,
    speed: 0,
    glow: 1,
  }));
  [...flats].sort((a, b) => a.r[5] - b.r[5]).forEach((f, i) => (f.slot = SLOTS[i]));

  const types = geo.mods.map((mod, type): PieceType => {
    const mine = geo.flats.flatMap((f, i) => (f[4] === type ? [i] : []));
    mine.forEach((f, i) => (flats[f].instance = i));
    const geometry = unpackMesh(mod, new THREE.InstancedBufferGeometry());
    geometry.instanceCount = mine.length;
    const instanced = (name: string, size: number, read: (index: number) => number[]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(read)), size);
      a.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    instanced("iHome", 3, (i) => [flats[i].x, flats[i].y, flats[i].z]);
    instanced("iTile", 2, (i) => [i % 10, Math.floor(i / 10)]);
    instanced("iType", 2, (i) => [geo.flats[i][5], geo.flats[i][6]]);
    const values: PieceType = {
      light: instanced("iLit", 2, (i) => [1, flats[i].yaw]),
      offset: instanced("iOff", 4, () => [0, 0, 0, 1]),
      spin: instanced("iRot", 4, () => [0, 1, 0, 0]),
      glow: instanced("iGlow", 2, () => [0, 0]),
      stretch: { value: 1 },
      mapStretch: 0.408 / (mod.h * mapScale),
    };
    stage.add(
      group,
      geometry,
      stage.material(piece, {
        uMap: maps.flats,
        uApart: maps.apart,
        uStr: values.stretch,
        uHalf: { value: mod.h / 2 },
      }),
    );
    return values;
  });

  stage.add(
    group,
    unpackMesh(geo.rest, new THREE.BufferGeometry()),
    stage.material(standing, {
      uMap: maps.rest,
      uOpen: state.opened,
      uY: state.sink,
      uGone: state.zero,
    }),
  );
  stage.add(
    group,
    unpackMesh(geo.roof, new THREE.BufferGeometry()),
    stage.material(standing, {
      uMap: maps.roof,
      uOpen: state.opened,
      uY: state.lift,
      uGone: state.gone,
    }),
  );

  const interiors = geo.core.flatMap(([x, y, z, w, h, d, yaw]) => [
    ...new THREE.BoxGeometry(w, h, d).toNonIndexed().rotateY(yaw).translate(x, y, z).attributes
      .position.array,
  ]);
  stage.add(
    group,
    setAttributes(new THREE.BufferGeometry(), { position: [interiors, 3] }),
    stage.material(core, { uC: state.core }),
  );

  // Lawn, paths and roads. The same plane becomes the sea, then the carpark.
  stage.add(
    group,
    new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2),
    stage.material(ground, { uMap: maps.ground, uLot: state.lot }, { side: THREE.FrontSide }),
    -1,
  );
  addEstate(stage, group, {
    neighbours: geo.nb,
    scale: meta.q,
    sink: state.sink,
    fade: state.opened,
  });
  plant(group, geo.trees, meta.q, state.sink);

  /** Height of the roofline above x, or -1 outside the block. */
  function topAt(x: number) {
    for (let i = 1; i < meta.top.length; i++) {
      const [[x0, y0], [x1, y1]] = [meta.top[i - 1], meta.top[i]];
      if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
    return -1;
  }

  return {
    group,
    flats,
    types,
    meta,
    mapScale,
    topAt,
    width: meta.top[meta.top.length - 1][0] - meta.top[0][0],
    dispose() {
      disposeTree(group);
      for (const map of Object.values(maps)) map.value.dispose();
    },
  };
}
export type Block = ReturnType<typeof createBlock>;
