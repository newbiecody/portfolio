import type { Act } from "./acts";
import type { Block } from "./block";
import type { Stage } from "./stage";

/** Night: windows light up behind the pointer. */
export function createNightlights(stage: Stage, block: Block): Act {
  void [stage, block];
  return { update() {} };
}
