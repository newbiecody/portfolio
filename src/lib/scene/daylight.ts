import type { Stage } from "./stage";

/** Turns a colour lit by the baked morning sun into dusk (`uDusk`) or night (`uNight`). Included in every shader. */
export const gradeGlsl = /* glsl */ `
uniform float uDusk, uNight;
vec3 grade(vec3 c, vec3 w) {
  c = mix(c, c*vec3(1.05, .80, .66), uDusk);
  return mix(c, c*vec3(.07, .10, .19), uNight);
}
`;

/** Set the sky colours for the time of day. Both run from 0 to 1. */
export function setDaylight(stage: Stage, dusk: number, night: number) {
  stage.uniforms.uDusk.value = dusk;
  stage.uniforms.uNight.value = night;
}
