import * as THREE from "three";
import type { Stage } from "./stage";

/**
 * Turns a colour lit by the baked morning sun into dusk (`uDusk`) or night (`uNight`), and places
 * the lamps that light the ground at night. Included in every shader, after `h2`.
 */
export const gradeGlsl = /* glsl */ `
uniform float uDusk, uNight;
vec3 grade(vec3 c, vec3 w) {
  float l = dot(c, vec3(.3, .59, .11));
  // Golden on what the sun reached, lilac in the shade.
  c = mix(c, c*mix(vec3(.70, .58, .80), vec3(1.04, .70, .48), smoothstep(.03, .75, l)), uDusk);
  // Sunlit grass and leaves would stay a midday green.
  float leaf = clamp((c.g-max(c.r, c.b))*6., 0., 1.);
  c = mix(c, vec3(.78, .60, .30)*dot(c, vec3(.3, .59, .11)), leaf*.5*uDusk);
  // The soft knee flattens the baked sunlight, so morning shadows don't read as moonlight.
  vec3 n = mix(c, vec3(l), .35);
  return mix(c, n/(n+.55)*vec3(.095, .130, .250), uNight);
}
/** Warm pools on the ground around the block, 0 to 1. */
float lamp(vec3 w) {
  vec2 g = w.xz/2.4, i = floor(g);
  if(h2(i+3.)<.4)return 0.;
  vec2 d = (g-i-.25-.5*vec2(h2(i+7.), h2(i+19.)))*2.4;
  return exp(-dot(d, d)*2.6)*smoothstep(18., 9., length(w.xz*vec2(.75, 1.)))*uNight;
}
`;

/** How far into night the bloom and tone curve are. post.ts draws with it. */
export const nightGlow = { value: 0 };

// Linear colours, chosen for how they come out of the tone mapping in post.ts.
const DUSK = {
  zen: new THREE.Color("#7884bf"),
  mid: new THREE.Color("#ab97cc"),
  hor: new THREE.Color("#ffb68a"),
  // Low in the west.
  sun: new THREE.Vector3(0.78, 0.3, 0.55).normalize(),
};
const NIGHT = {
  zen: new THREE.Color("#182035"),
  mid: new THREE.Color("#243149"),
  // City haze.
  hor: new THREE.Color("#4c4250"),
};

const mornings = new WeakMap<Stage, ReturnType<typeof morningOf>>();
const morningOf = ({ uniforms }: Stage) => ({
  zen: uniforms.uZen.value.clone(),
  mid: uniforms.uMid.value.clone(),
  hor: uniforms.uHor.value.clone(),
  sun: uniforms.uSun.value.clone(),
});

/** Set the sky colours for the time of day. Both run from 0 to 1. */
export function setDaylight(stage: Stage, dusk: number, night: number) {
  const { uniforms } = stage;
  let day = mornings.get(stage);
  if (!day) mornings.set(stage, (day = morningOf(stage)));
  uniforms.uDusk.value = dusk;
  uniforms.uNight.value = nightGlow.value = night;
  // Share of what night leaves, so a change from evening to night never passes through day.
  const k = night < 1 ? Math.min(1, dusk / (1 - night)) : 0;
  uniforms.uZen.value.copy(day.zen).lerp(DUSK.zen, k).lerp(NIGHT.zen, night);
  uniforms.uMid.value.copy(day.mid).lerp(DUSK.mid, k).lerp(NIGHT.mid, night);
  uniforms.uHor.value.copy(day.hor).lerp(DUSK.hor, k).lerp(NIGHT.hor, night);
  uniforms.uSun.value.copy(day.sun).lerp(DUSK.sun, dusk).normalize();
}
