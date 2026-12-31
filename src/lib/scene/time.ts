/** Part of the Singapore day the scene opens in. Each has its own light and its own thing to do. */
export const PERIODS = ["morning", "afternoon", "evening", "night"] as const;
export type Period = (typeof PERIODS)[number];

const isPeriod = (p: unknown): p is Period => PERIODS.includes(p as Period);

/** Minutes since midnight in Singapore, which is UTC+8 all year. */
const minutesInSingapore = (date: Date) => (date.getUTCHours() * 60 + date.getUTCMinutes() + 480) % 1440;

export function periodAt(date: Date): Period {
  const m = minutesInSingapore(date);
  if (m < 7 * 60 || m >= 19.5 * 60) return "night";
  if (m < 12 * 60) return "morning";
  return m < 18 * 60 ? "afternoon" : "evening";
}

/** `#time=night` asks for one, and combines with `#block=259`. Otherwise it is whatever time it is in Singapore. */
export function pickPeriod(): Period {
  const asked = location.hash.match(/time=(\w+)/)?.[1];
  return isPeriod(asked) ? asked : periodAt(new Date());
}

/** "9.14 pm" */
export function singaporeClock(date: Date) {
  const m = minutesInSingapore(date);
  const hour = Math.floor(m / 60);
  return `${hour % 12 || 12}.${String(m % 60).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}
