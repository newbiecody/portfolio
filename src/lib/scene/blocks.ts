import type { Vec3 } from "./math";

export const BLOCKS = {
  "142": { name: "Block 142, Potong Pasir", fact: "Built 1984, with a roof like a ski slope." },
  "259": { name: "Block 259, Ang Mo Kio", fact: "Built 1981. The only round HDB block." },
  duxton: {
    name: "The Pinnacle@Duxton",
    fact: "Built 2009. Seven towers, joined at the 26th and 50th storeys.",
  },
  rochor: {
    name: "Rochor Centre",
    fact: "Built 1977. Demolished from 2018, shown as it stood in 2016.",
  },
} as const;

export type BlockId = keyof typeof BLOCKS;
export const BLOCK_IDS: BlockId[] = ["142", "259", "duxton", "rochor"];

const STORAGE_KEY = "block";
const isBlock = (id: unknown): id is BlockId => BLOCK_IDS.includes(id as BlockId);

/** `#block=rochor` asks for one. Otherwise random, but never the one this visitor saw last. */
export function pickBlock(): BlockId {
  const asked = location.hash.match(/block=(\w+)/)?.[1];
  if (isBlock(asked)) return asked;
  let last: string | null = null;
  try {
    last = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked. A repeat is fine.
  }
  const choices = BLOCK_IDS.filter((id) => id !== last);
  return choices[Math.floor(Math.random() * choices.length)];
}

export function rememberBlock(id: BlockId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // See pickBlock.
  }
}

export const nextBlock = (id: BlockId) => BLOCK_IDS[(BLOCK_IDS.indexOf(id) + 1) % BLOCK_IDS.length];

/** Base64 typed arrays, written by tools/block-models/pack.py. */
export interface PackedMesh {
  /** Int16 positions, in thousandths of a scene unit. */
  p: string;
  /** Uint16 texture coordinates, 0 to 65535. */
  u: string;
  /** Uint8 per triangle: bit 0 marks window glass, the rest is the optional layer. */
  g?: string;
}

/** Storeys, kind (0 slab, 1 sloping, 2 hipped roof, 3 shophouses, 4 offices), outline x, z, x, z... in metres. */
export type Neighbour = [storeys: number, kind: number, outline: number[]];

/** x and z in metres, size, turn in radians, kind (0 rain tree, 1 round tree, 2 palm, 3 shrub). */
export type Tree = [x: number, z: number, size: number, turn: number, kind: number];

/** Camera position, then the point it looks at. */
export type View = [number, number, number, number, number, number];

type Piece = [
  x: number,
  y: number,
  z: number,
  yaw: number,
  type: number,
  awning: number,
  laundry: number,
  lit: number,
];

export interface BlockData {
  mods: (PackedMesh & { h: number })[];
  flats: Piece[];
  rest: PackedMesh;
  roof: PackedMesh;
  trees: Tree[];
  nb: Neighbour[];
  /** Warm interiors, seen through the gaps: centre, size, yaw. */
  core: [...centre: Vec3, ...size: Vec3, yaw: number][];
  meta: {
    id: BlockId;
    /** Scene units per metre. */
    q: number;
    /** Width of one piece. */
    w: number;
    /** Width the camera has to fit. */
    wide: number;
    /** Depth of the front face, where the pointer is tested. */
    zf: number;
    /** Roofline as x, height pairs. */
    top: [number, number][];
    /** Camera for the block, the tour, the map (shared, so null) and the last chapter. */
    view: [View, View, null, View];
    city: number;
    /** How far a piece slides out. */
    push: number;
    /** How far the four lit pieces move sideways, relative to where they started. */
    spread: number;
    /** Height that the idle movement wanders over. */
    idle: number;
  };
}

const IMAGES = ["flats", "apart", "rest", "roof", "ground"] as const;
export type BlockAssets = { geo: BlockData } & Record<(typeof IMAGES)[number], ImageBitmap>;

/** Download one block: its geometry and five baked textures. */
export async function fetchBlock(
  root: string,
  id: BlockId,
  onProgress: (text: string) => void,
  signal: AbortSignal,
): Promise<BlockAssets> {
  let done = 0;
  const get = async <T>(file: string, read: (r: Response) => Promise<T>) => {
    const r = await fetch(`${root}/${id}/${file}`, { signal });
    if (!r.ok) throw new Error(`${id}/${file}: ${r.status}`);
    const value = await read(r);
    onProgress(`Loading ${BLOCKS[id].name}, ${++done} of ${IMAGES.length + 1}`);
    return value;
  };
  const image = (name: string) =>
    get(`${name}.webp`, async (r) =>
      createImageBitmap(await r.blob(), { imageOrientation: "flipY" }),
    );
  const [geo, flats, apart, rest, roof, ground] = await Promise.all([
    get("geo.json", (r) => r.json() as Promise<BlockData>),
    ...IMAGES.map(image),
  ] as const);
  return { geo, flats, apart, rest, roof, ground } as BlockAssets;
}
