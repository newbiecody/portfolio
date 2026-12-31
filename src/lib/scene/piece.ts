import { project } from "./shaders";

/** The 99 movable pieces: baked walls, reflective glass, and light in the windows. */
export const piece = {
  vertex: /* glsl */ `
attribute float aF, aT;
attribute vec3 iHome;
attribute vec2 aW, iType, iGlow, iTile, iLit;
attribute vec4 iOff, iRot;
uniform float uStr, uHalf, uQ;
varying vec3 vW, vN, vL;
varying vec2 vU, vV, vG, vWin;
varying float vF, vLit, vPiece;
vec3 rot(vec3 p) {
  float cy = cos(iLit.y), sy = sin(iLit.y);
  p = vec3(p.x*cy+p.z*sy, p.y, p.z*cy-p.x*sy);
  vec3 a = iRot.xyz;
  float c = cos(iRot.w), s = sin(iRot.w);
  return p*c+cross(a, p)*s+a*dot(a, p)*(1.-c);
}
void main() {
  vL = position/uQ;
  vec3 c = vec3(0, uHalf, 0), p = rot((position-c)*vec3(1., uStr, 1.)*iOff.w)+c+iHome+iOff.xyz;
  float sh = aT<.5?1.:aT<1.5?iType.x:iType.y;
  if(sh<.5)p = vec3(0, -999., 0);
  vN = rot(normal);
  vW = p;
  vV = uv;
  vU = (uv*.97+.015+iTile)/10.;
  vF = aF;
  vLit = iLit.x;
  vG = iGlow;
  vWin = aW;
  vPiece = iTile.x+iTile.y*10.;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform sampler2D uMap, uApart, uWin;
varying vec3 vW, vN, vL;
varying vec2 vU, vV, vG, vWin;
varying float vF, vLit, vPiece;
/** Light in one window: rgb is its colour, a how far it is on. Plain warm yellow by day. */
vec4 window() {
  float cell = floor(vWin.x+.5)+floor(vWin.y);
  vec4 t = texelFetch(uWin, ivec2(int(cell), int(floor(vPiece+.5))), 0);
  float on = max(smoothstep(t.a-.07, t.a+.07, vLit)*(1.-t.g), t.r);
  float seed = h2(vec2(cell, floor(vPiece+.5))+.5), kind = floor(t.b*255.+.5);
  vec3 own = kind<.5?uWarm*mix(.8, 1.3, seed):kind<1.5?vec3(.82, .93, 1.)*mix(.75, 1.05, seed)
    :vec3(.10, .24, .80)*(.55+.45*vn(vec2(uT*1.3+seed*40., seed*9.)));
  float varied = clamp(uNight+uDusk*.35, 0., 1.);
  // A dark frame between the windows of a wide pane.
  float edge = smoothstep(.02, .1, min(fract(vWin.y), 1.-fract(vWin.y)));
  return vec4(mix(uWarm*1.25, own, varied), on*(1.-uNight*.65*(1.-edge)));
}
void main() {
  vec3 c = mix(texture2D(uMap, vU).rgb, texture2D(uApart, vU).rgb, vG.y)*1.42;
  c = relight(c, vW);
  vec3 n = normalize(vN), v = normalize(cameraPosition-vW);
  if(vF>.5) {
    float fr = pow(1.-max(dot(n, v), 0.), 3.);
    c = mix(c, sky(reflect(-v, n)), .16+.5*fr);
    vec4 lit = window();
    c = mix(c, lit.rgb, lit.a*.96);
  }
  float deep = smoothstep(.45, -1.4, vL.z);
  c+=uWarm*vG.x*deep*.55;
  gl_FragColor = vec4(fog(c, vW), 1.);
}
`,
};
