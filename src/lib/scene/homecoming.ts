import type { Act } from "./acts";
import type { Block } from "./block";
import type { Stage } from "./stage";

/** Evening: a lift brings people home. */
export function createHomecoming(stage: Stage, block: Block): Act {
  void [stage, block];
  return { update() {} };
}
