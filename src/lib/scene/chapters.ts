/** Scroll chapters, in page order. The scene and the text both read these. */
export const CHAPTER = { block: 0, tour: 1, map: 2, carpark: 3, model: 4 } as const;

/** Share of the carpark section during which the scene holds still. */
const HOLD = 0.36;

/** Position between chapters for a scroll offset: 2.5 is halfway from the map to the carpark. */
export function chapterAt(offsets: number[], y: number) {
  for (let i = 0; i < offsets.length - 1; i++) {
    if (y >= offsets[i + 1]) continue;
    const f = (y - offsets[i]) / (offsets[i + 1] - offsets[i]);
    return i === CHAPTER.carpark ? i + Math.max(0, (f - HOLD) / (1 - HOLD)) : i + f;
  }
  return offsets.length - 1;
}
