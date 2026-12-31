import type { Act } from "./acts";
import type { Block } from "./block";
import type { Stage } from "./stage";

/** Morning: washing goes out where the visitor points. */
export function createLaundry(stage: Stage, block: Block): Act {
  void [stage, block];
  return { update() {} };
}
