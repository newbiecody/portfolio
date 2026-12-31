/** Resales in each town over 12 months, from flatlas.sg (data to November 2026): name, lat, lng, sales. */
// prettier-ignore
const SALES: [name: string, lat: number, lng: number, sales: number][] = [
  ["Tampines", 1.349, 103.943, 2165],
  ["Woodlands", 1.43, 103.786, 1897],
  ["Sengkang", 1.388, 103.892, 1808],
  ["Punggol", 1.405, 103.909, 1746],
  ["Yishun", 1.427, 103.838, 1605],
  ["Jurong West", 1.341, 103.703, 1562],
  ["Bukit Batok", 1.355, 103.756, 1415],
  ["Bedok", 1.326, 103.929, 1404],
  ["Hougang", 1.369, 103.889, 1284],
  ["Choa Chu Kang", 1.389, 103.742, 1067],
  ["Toa Payoh", 1.334, 103.856, 1051],
  ["Bukit Merah", 1.281, 103.82, 961],
  ["Ang Mo Kio", 1.372, 103.846, 904],
  ["Sembawang", 1.442, 103.815, 900],
  ["Queenstown", 1.297, 103.79, 832],
  ["Bukit Panjang", 1.379, 103.771, 820],
  ["Kallang/Whampoa", 1.315, 103.868, 795],
  ["Pasir Ris", 1.374, 103.951, 776],
  ["Geylang", 1.319, 103.889, 662],
  ["Clementi", 1.314, 103.764, 529],
  ["Jurong East", 1.334, 103.737, 495],
  ["Bishan", 1.352, 103.846, 453],
  ["Serangoon", 1.353, 103.871, 406],
  ["Central Area", 1.29, 103.849, 190],
  ["Marine Parade", 1.306, 103.907, 138],
  ["Bukit Timah", 1.331, 103.8, 63],
];

/** Singapore's coastline as [lng, lat]. Source: Natural Earth. */
// prettier-ignore
const COAST: [number, number][] = [
  [103.96, 1.39], [103.985, 1.385], [104, 1.38], [104.003, 1.373], [103.992, 1.355],
  [103.974, 1.335], [103.953, 1.318], [103.931, 1.311], [103.906, 1.302], [103.888, 1.295],
  [103.86, 1.28], [103.848, 1.268], [103.827, 1.262], [103.802, 1.265], [103.784, 1.274],
  [103.776, 1.287], [103.755, 1.297], [103.73, 1.302], [103.708, 1.306], [103.665, 1.304],
  [103.647, 1.309], [103.64, 1.323], [103.643, 1.338], [103.676, 1.38], [103.679, 1.399],
  [103.683, 1.411], [103.694, 1.421], [103.708, 1.429], [103.74, 1.427], [103.762, 1.431],
  [103.791, 1.447], [103.805, 1.454], [103.83, 1.453], [103.856, 1.439], [103.931, 1.408],
];

export const PIECES = 99;

/** Height of one piece in a town's stack, in scene units. */
export const STACK_STEP = 0.424;

const toMap = (lat: number, lng: number) => ({ x: (lng - 103.822) * 50, z: (1.352 - lat) * 62 });

export const coastline = COAST.map(([lng, lat]) => toMap(lat, lng));

export interface Town {
  name: string;
  sales: number;
  x: number;
  z: number;
  /** How many of the 99 pieces stand here. */
  pieces: number;
}

/** Share the 99 pieces out by sales, largest remainder first, with at least one per town. */
function shareOut(): Town[] {
  const total = SALES.reduce((sum, [, , , sales]) => sum + sales, 0);
  const towns = SALES.map(([name, lat, lng, sales]) => {
    const quota = (sales / total) * PIECES;
    return { name, sales, ...toMap(lat, lng), quota, pieces: Math.max(1, Math.floor(quota)) };
  });
  let left = PIECES - towns.reduce((sum, t) => sum + t.pieces, 0);
  for (const t of [...towns].sort((a, b) => b.quota - b.pieces - (a.quota - a.pieces))) {
    if (left-- > 0) t.pieces++;
  }
  return towns.map(({ quota: _, ...town }) => town);
}

export const TOWNS = shareOut();

/** One resting place per piece on the map, stacked by town. */
export const SLOTS = TOWNS.flatMap((t, town) =>
  Array.from({ length: t.pieces }, (_, i) => ({ town, x: t.x, y: 0.06 + i * STACK_STEP, z: t.z })),
);
export type Slot = (typeof SLOTS)[number];
