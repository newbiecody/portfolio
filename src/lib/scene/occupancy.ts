/**
 * Free lots at HDB carpark B63 (Blk 739/745 Bedok Reservoir Road) on 17 November 2026,
 * every half hour from midnight. Source: data.gov.sg carpark availability.
 */
// prettier-ignore
export const FREE_LOTS = [
  62, 61, 57, 60, 61, 61, 59, 59, 61, 61, 61, 58, 58, 55, 51, 39, 35, 26, 17, 32, 27, 25, 21, 12,
  2, 0, 0, 13, 15, 16, 14, 1, 4, 0, 2, 4, 0, 0, 14, 12, 18, 24, 25, 35, 38, 35, 38, 49,
];
export const TOTAL_LOTS = 99;

/** 12.30 pm, the first reading with every lot taken. */
export const FULL_AT = 25;

export function clockLabel(slot: number) {
  const hour = slot >> 1;
  return `${hour % 12 || 12}.${slot % 2 ? "30" : "00"} ${hour < 12 ? "am" : "pm"}`;
}

export function lotsLabel(slot: number) {
  const free = FREE_LOTS[slot];
  if (free === 0) return "Full";
  return `${free} ${free === 1 ? "lot" : "lots"} free`;
}
