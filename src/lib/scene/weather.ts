import type { Act } from "./acts";
import type { Block } from "./block";
import type { Stage } from "./stage";

/** Sunlight left at a world position under the cloud, 1 when there is none. Included in every shader. */
export const shadeGlsl = /* glsl */ `
uniform vec4 uCloud;
float shade(vec3 w) {
  return 1.;
}
`;

/** Afternoon: a cloud follows the pointer, and a tap brings a shower. */
export function createWeather(stage: Stage, block: Block): Act {
  void [stage, block];
  return { update() {} };
}
