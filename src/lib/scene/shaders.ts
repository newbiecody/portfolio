import { gradeGlsl } from "./daylight";
import { shadeGlsl } from "./weather";

// GLSL for the scene. `common` is prepended to every fragment shader.
// Everything is drawn in linear colour; tone mapping happens once, in post.ts.

export const common = /* glsl */ `
uniform float uT, uFar, uSea, uQ, uCity;
uniform vec3 uSun, uZen, uMid, uHor, uWarm;
float h2(vec2 p) {
  p = fract(p*vec2(123.34, 456.21));
  p+=dot(p, p+45.32);
  return fract(p.x*p.y);
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(h2(i), h2(i+vec2(1, 0)), f.x), mix(h2(i+vec2(0, 1)), h2(i+1.), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for(int i = 0;i<5;i++) {
    s+=a*vn(p);
    p = p*2.03+17.1;
    a*=.5;
  }
  return s;
}
${gradeGlsl}
vec3 sky(vec3 d) {
  float y = max(d.y, 0.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .22, y));
  c = mix(c, uZen, smoothstep(.12, .75, y));
  float g = max(dot(d, uSun), 0.);
  vec3 glow = mix(vec3(1., .93, .78), vec3(1., .52, .22), uDusk)*(1.-uNight);
  return c+glow*(pow(g, 10.)*.16+pow(g, 220.)*.7);
}
vec3 fog(vec3 c, vec3 w) {
  vec3 v = w-cameraPosition;
  float d = length(v)/uFar;
  float f = (1.-exp(-pow(d/215., 1.5)))*.92;
  return mix(c, mix(uHor, uMid, .22), f);
}
${shadeGlsl}
/** For anything the sun lights. Things that glow by themselves skip it. */
vec3 relight(vec3 c, vec3 w) {
  return grade(c*shade(w), w);
}
`;

export const project = "gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);";

/** Scene units per metre in the carpark. */
export const LOT_SCALE = 0.4;

export const estate = {
  vertex: /* glsl */ `
attribute vec4 aS;
uniform float uY;
varying vec3 vW, vN;
varying vec4 vS;
varying float vY;
void main() {
  vec3 p = position;
  vY = p.y;
  p.y+=uY;
  vW = p;
  vN = normal;
  vS = aS;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform float uFade, uLeft;
varying vec3 vW, vN;
varying vec4 vS;
varying float vY;
void main() {
  if(vW.y<-.02)discard;
  vec3 c = vec3(.80, .79, .75);
  float seed = floor(vS.z/7.7+.5);
  if(vS.y<-1.5)c = mix(vec3(.50, .13, .07), vec3(.36, .085, .05), step(.5, fract(vW.x*2.3+vW.z*2.3)));
  else if(vS.y<-.5)c = vec3(.62, .62, .60);
  else {
    float y = (vY/uQ-.63)/.49, f = fract(y), r = floor(y);
    float bay = vS.x/(.83*uQ), bf = fract(bay);
    if(vS.w>3.5) {
      float g = h2(vec2(floor(bay*1.6), r)+seed);
      c = mix(vec3(.20, .30, .38), vec3(.30, .42, .50), g);
      c = mix(c, vec3(.74, .75, .74), step(f, .26));
      c = mix(c, vec3(.68, .70, .70), step(fract(bay*.5+seed*.3), mix(.06, .34, fract(seed*.41))));
    }
    else if(vS.w>2.5) {
      float un = vS.x/(.95*uQ), k = floor(un), uf = fract(un), g = h2(vec2(k, seed));
      c = g<.2?vec3(.82, .79, .72):g<.36?vec3(.80, .66, .42):g<.5?vec3(.52, .66, .68):g<.62?vec3(.78, .54, .46):g<.76?vec3(.60, .70, .56):vec3(.84, .83, .80);
      float w3 = fract(uf*3.);
      vec3 sh = mix(vec3(.16, .26, .24), vec3(.30, .16, .10), step(.5, h2(vec2(k, seed+3.))));
      if(y<0.)c = mix(vec3(.10, .095, .09), c, step(uf, .12));
      else c = mix(c, sh, step(.22, f)*step(f, .80)*step(.16, w3)*step(w3, .84)*step(.1, uf)*step(uf, .94));
      c = mix(c, vec3(.80), step(uf, .05));
    }
    else if(y<0.) {
      c = mix(vec3(.10, .10, .095), vec3(.72, .71, .68), step(bf, .14));
    }
    else {
      float open = step(.46, f)*step(f, .90);
      vec3 dk = mix(vec3(.075, .10, .12), vec3(.20, .19, .17), step(.7, h2(vec2(floor(bay), r)+seed)));
      c = mix(c, dk, open*step(.05, bf));
      float m = mod(r+seed, 5.);
      if(m<.5&&f<.46)c = mix(vec3(.82, .47, .29), vec3(.40, .60, .70), step(.5, fract(seed*.37)));
      if(vS.w>.5&&vS.w<1.5&&vS.y<1.05&&vS.y>.14)c = mix(mix(vec3(.24, .12, .10), vec3(.42, .17, .14), step(.55, vS.y)), vec3(.82), step(fract(bay*1.5), .16));
      float dd = smoothstep(26., 95., length(vW-cameraPosition)/uFar);
      c = mix(c, vec3(.55, .55, .53), dd*.6);
    }
  }
  float l = max(dot(normalize(vN), uSun), 0.);
  c*=vec3(.40, .50, .62)+vec3(1.10, 1.02, .86)*l;
  c = fog(relight(c, vW), vW);
  float left = smoothstep(-9., -15., vW.x)*uLeft;
  c = mix(c, mix(uHor, uMid, .35), clamp(.26+.60*uFade+.42*left, 0., .93));
  float late = max(uDusk, uNight);
  if(late>0.&&vS.y>=-.5) {
    // Two windows to a bay, each with its own fixed chance of being lit.
    vec2 cell = vec2(vS.x/(.415*uQ), (vY/uQ-.63)/.49), f = fract(cell), a = max(fwidth(cell), .02);
    vec2 k = floor(cell);
    float chance = h2(k+seed+.5);
    float on = step(chance, .10*uDusk+.24*uNight)*step(0., cell.y);
    vec2 pane = smoothstep(vec2(.16, .48)-a, vec2(.16, .48)+a, f)*(1.-smoothstep(vec2(.84, .86)-a, vec2(.84, .86)+a, f));
    vec3 light = h2(k+seed+9.)<.7?vec3(.85, .43, .13):vec3(.36, .52, .72);
    // Dimmer far off and behind the text, so the main block stays the bright one.
    light*=.45+.55*h2(k+seed+4.);
    c = mix(c, light, on*pane.x*pane.y*late*(1.-.78*uFade)*(1.-.80*smoothstep(-6., -12., vW.x)*uLeft)*mix(.62, .80, uNight));
  }
  gl_FragColor = vec4(c, 1.);
}
`,
};

export const planting = {
  vertex: /* glsl */ `
attribute float aC;
attribute vec4 iA;
uniform float uY, uK, uT;
varying vec3 vW, vN;
varying float vC, vI;
void main() {
  vec3 p = position;
  float c = cos(iA.w), s = sin(iA.w);
  mat2 r = mat2(c, -s, s, c);
  p.xz = r*p.xz;
  vN = normal;
  vN.xz = r*vN.xz;
  p*=iA.z;
  float hh = smoothstep(.6, 2.6, p.y);
  p.x+=(sin(uT*1.1+iA.x*3.+p.z)*.03+sin(uT*2.7+position.y*5.+position.x*4.)*.008)*hh;
  p.xz+=iA.xy;
  p.y+=uY*.6;
  vW = p;
  vC = aC;
  vI = fract(iA.x*7.31+iA.y*3.7);
  ${project}
}
`,
  fragment: /* glsl */ `
uniform float uK;
varying vec3 vW, vN;
varying float vC, vI;
void main() {
  if(vW.y<-.02)discard;
  vec3 c;
  float l = max(dot(normalize(vN), uSun), 0.);
  if(vC<0.)c = vec3(.33, .27, .20)*(.45+.85*l);
  else {
    vec3 a = mix(vec3(.028, .068, .020), vec3(.150, .235, .062), vC);
    a = mix(a, a*vec3(1.25, 1.05, .7), vI*.6);
    if(uK>2.5&&vI>.45)a = mix(a, mix(vec3(.80, .10, .34), vec3(.95, .42, .62), vC), step(.52, vC));
    c = a*(vec3(.52, .62, .62)+vec3(1.45, 1.36, 1.10)*l);
    c+=a*vec3(.35, .4, .08)*pow(max(dot(normalize(vW-cameraPosition), uSun), 0.), 3.);
  }
  vec3 o = fog(relight(c, vW)+c*vec3(1.6, .9, .35)*lamp(vW)*smoothstep(2.4, .3, vW.y), vW);
  // Keeps the trees behind the text light enough for dark ink at dusk.
  o = mix(o, mix(uHor, uMid, .35), .42*uDusk*smoothstep(-5., -11., vW.x));
  gl_FragColor = vec4(o, 1.);
}
`,
};

export const standing = {
  vertex: /* glsl */ `
uniform float uY;
varying vec3 vW;
varying vec2 vU;
void main() {
  vec3 p = position;
  p.y+=uY;
  vU = uv;
  vW = p;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform sampler2D uMap;
uniform float uGone, uOpen;
varying vec3 vW;
varying vec2 vU;
void main() {
  if(vW.y<-.02||h2(gl_FragCoord.xy)<uGone)discard;
  vec3 c = texture2D(uMap, vU).rgb*1.42;
  c+=vec3(.27, .28, .29)*uOpen*smoothstep(.10, .0, max(c.r, max(c.g, c.b)));
  // The void deck's lights: the ground storey of the block.
  float deck = smoothstep(.62, .42, vW.y/uQ)*(uNight+.3*uDusk);
  vec3 o = relight(c, vW)+(c*vec3(.62, .44, .22)+vec3(.020, .012, .004))*deck;
  gl_FragColor = vec4(fog(o, vW), 1.);
}
`,
};

export const core = {
  vertex: /* glsl */ `
varying vec3 vW;
void main() {
  vec3 p = position;
  vW = p;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform float uC;
varying vec3 vW;
void main() {
  if(uC<.02)discard;
  gl_FragColor = vec4(fog(uWarm*(.55+.75*uC+.3*fbm(vW.xy*1.4+uT*.15)), vW), 1.);
}
`,
};

export const ground = {
  vertex: /* glsl */ `
varying vec3 vW;
void main() {
  vec3 p = position;
  vW = p;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform sampler2D uMap;
uniform float uLot;
varying vec3 vW;
float ln(float d, float w, float a) {
  return 1.-smoothstep(w-a, w+a, abs(d));
}
vec3 lot(vec2 w, vec3 grass, float n2) {
  vec2 q = w/.40;
  float a = max(fwidth(q.x)+fwidth(q.y), .02)*.7;
  vec3 tar = vec3(.150, .156, .166)*mix(.86, 1.16, n2)*mix(.92, 1.06, vn(q*.35)), kerb = vec3(.60, .59, .56);
  vec3 c = grass;
  float side = max(abs(q.x-3.)-26.6, abs(q.y)-25.);
  float rd = abs(q.y-34.)-4.;
  float lane = max(abs(q.x-26.4)-3.2, abs(q.y-28.)-8.);
  float t = min(min(side, rd), lane);
  c = mix(c, kerb, 1.-smoothstep(.45-a, .45+a, t));
  c = mix(c, tar, 1.-smoothstep(-a, a, t));
  c = mix(c, vec3(.74), ln(q.y-34., .07, a)*step(fract(q.x/5.), .45));
  float z = q.y;
  vec2 rw = z<-19.5?vec2(-24.3, 1.):z<-12.9?vec2(99., 0.):z<-8.1?vec2(-12.9, 0.):z<-3.3?vec2(-8.1, 1.):z<3.3?vec2(99., 0.):z<8.1?vec2(3.3, 0.):z<12.9?vec2(8.1, 1.):z<19.5?vec2(99., 0.):vec2(19.5, 0.);
  if(rw.x<90.&&abs(q.x)<22.8+a&&abs(z)<24.3) {
    float cx = (q.x+22.8)/2.4, ce = floor(cx), f = (fract(cx+.5)-.5)*2.4;
    float isl = step(ce, .5)+step(17.5, ce)+(rw.y>.5?step(abs(ce-9.), .5):0.);
    float yy = z-rw.x;
    c = mix(c, vec3(.78, .78, .76), max(ln(f, .06, a), max(ln(yy, .06, a), ln(yy-4.8, .06, a))*(1.-step(.2, min(yy, 4.8-yy)))*.0));
    if(isl>.5) {
      vec2 g = vec2((fract(cx)-.5)*2.4, yy-2.4);
      float b = max(abs(g.x)-.95, abs(g.y)-2.1);
      c = mix(c, kerb, 1.-smoothstep(-a, a, b));
      c = mix(c, grass*.95, 1.-smoothstep(-a, a, b+.22));
    }
  }
  return c;
}
void main() {
  vec2 u = vec2(vW.x/64.+.5, -vW.z/64.+.5);
  vec2 e = smoothstep(.0, .05, u)*smoothstep(1., .95, u);
  float d = length(vW-cameraPosition)/uFar;
  float n = fbm(vW.xz*.42), n2 = vn(vW.xz*9.)*.6+vn(vW.xz*23.)*.4;
  vec3 far = mix(vec3(.085, .165, .045), vec3(.15, .25, .062), n);
  far = mix(far, mix(vec3(.33, .33, .30), vec3(.42, .41, .38), n2), uCity*.55*smoothstep(4., -22., vW.z));
  vec3 c = texture2D(uMap, clamp(u, 0., 1.)).rgb;
  c = mix(far, c, e.x*e.y);
  float g = smoothstep(.02, .10, c.g-max(c.r, c.b)*1.05);
  c*=mix(1., mix(.72, 1.30, n2)*mix(.90, 1.12, n), g*smoothstep(70., 18., d));
  c*=1.42;
  if(uLot>.001)c = mix(c, lot(vW.xz, far*mix(.78, 1.25, n2)*1.42, n2), uLot);
  if(uSea>.001) {
    vec2 q = vW.xz*.5;
    float w = fbm(q+vec2(uT*.05, uT*.03)), w2 = fbm(q*3.1-uT*.09);
    vec3 s = mix(vec3(.09, .40, .50), vec3(.34, .68, .68), smoothstep(17., 4., length(vW.xz*vec2(.8, 1.25)))*.8+.35*w);
    s+=vec3(.9, 1., .95)*smoothstep(.72, .84, w2)*.13;
    c = mix(c, s, uSea);
  }
  float pool = lamp(vW)*(1.-uSea)*(1.-uLot);
  vec3 o = fog(relight(c, vW)+(c*vec3(.85, .50, .18)+vec3(.012, .007, .002))*pool, vW);
  o = mix(o, mix(uHor, uMid, .22), smoothstep(80., 230., d));
  gl_FragColor = vec4(o, 1.);
}
`,
};

export const shore = {
  vertex: /* glsl */ `
varying vec3 vW;
void main() {
  vec3 p = position;
  vW = p;
  ${project}
}
`,
  fragment: /* glsl */ `
uniform float uK, uI;
varying vec3 vW;
void main() {
  float n = fbm(vW.xz*1.3), a = smoothstep(0., 1., uK*1.6-.6*fbm(vW.xz*.35));
  vec3 c = uI<.5?vec3(.85, .98, .96):uI<1.5?vec3(.90, .80, .58):mix(vec3(.16, .29, .09), vec3(.30, .42, .15), n)*1.3;
  if(uI<.5)a*=.45+.25*sin(uT*1.2+n*9.);
  gl_FragColor = vec4(fog(relight(c, vW), vW), a);
}
`,
};

export const car = {
  vertex: /* glsl */ `
attribute float aC;
attribute vec3 iC;
attribute vec4 iA;
attribute vec2 iB;
varying vec3 vW, vN, vC;
varying float vK;
void main() {
  vec3 p = position;
  p.z*=iB.x;
  p.y*=mix(1., iB.y, smoothstep(.6, 1., p.y));
  float c = cos(iA.z), s = sin(iA.z);
  p = vec3(p.x*c+p.z*s, p.y, p.z*c-p.x*s)*${LOT_SCALE}*iA.w;
  p.xz+=iA.xy;
  vW = p;
  if(iA.w<.01)p.y = -999.;
  vN = vec3(normal.x*c+normal.z*s, normal.y, normal.z*c-normal.x*s);
  vC = iC;
  vK = aC;
  ${project}
}
`,
  fragment: /* glsl */ `
varying vec3 vW, vN, vC;
varying float vK;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition-vW);
  float l = max(dot(n, uSun), 0.), fr = pow(1.-max(dot(n, v), 0.), 4.);
  vec3 b = vK<.5?vC:vK<1.5?vec3(.025, .035, .045):vK<2.5?vec3(.022):vK<3.5?vec3(.85):vK<4.5?vec3(.55, .03, .02):vec3(.38);
  vec3 c = b*(vec3(.42, .52, .64)*(.55+.45*n.y)+vec3(1.35, 1.26, 1.06)*l);
  vec3 h = normalize(uSun+v);
  if(vK<1.5)c+=sky(reflect(-v, n))*(vK<.5?.05+.32*fr:.16+.6*fr)+vec3(1., .95, .85)*pow(max(dot(n, h), 0.), 90.)*.9;
  gl_FragColor = vec4(fog(relight(c, vW), vW), 1.);
}
`,
};

export const carShadow = {
  vertex: /* glsl */ `
attribute vec4 iA;
varying vec2 vU;
varying float vA;
void main() {
  vU = position.xz;
  vA = iA.w;
  vec3 p = vec3(position.x*1.55, 0., position.z*2.75);
  float c = cos(iA.z), s = sin(iA.z);
  p = vec3(p.x*c+p.z*s, 0., p.z*c-p.x*s)*${LOT_SCALE};
  p.xz+=iA.xy+vec2(-.12, -.17);
  p.y = .012;
  if(iA.w<.01)p.y = -999.;
  ${project}
}
`,
  fragment: /* glsl */ `
varying vec2 vU;
varying float vA;
void main() {
  vec2 q = abs(vU);
  float a = (1.-smoothstep(.50, .92, q.x))*(1.-smoothstep(.66, .95, q.y));
  gl_FragColor = vec4(.012, .02, .035, a*.62*vA);
}
`,
};

export const sky = {
  vertex: /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition, 1.);
}
`,
  fragment: /* glsl */ `
varying vec3 vD;
float cl(vec2 p) {
  float b = fbm(p*.55+vec2(uT*.006, 0.));
  return b*.62+fbm(p*1.9+vec2(uT*.011, 3.))*.38;
}
void main() {
  vec3 d = normalize(vD);
  vec3 c = sky(d);
  // The last of the sunset, low on the right, away from the text.
  c+=vec3(.55, .22, .03)*pow(max(dot(d, vec3(.394, .020, -.919)), 0.), 40.)*uDusk;
  if(uNight>0.) {
    vec2 q = vec2(atan(d.x, d.z), d.y)*130., k = floor(q);
    float r = h2(k);
    vec2 at = .2+.6*vec2(h2(k+31.), h2(k+57.));
    float star = step(.993, r)*(1.-smoothstep(.04, .17, length(q-k-at)));
    c+=vec3(.42, .48, .64)*star*(.30+.70*fract(r*431.))*smoothstep(.04, .14, d.y)*uNight;
  }
  if(d.y>.005) {
    vec2 p = d.xz/(d.y+.16)*1.55+vec2(4.2, 1.7);
    float n = cl(p), a = smoothstep(.46, .58, n)*smoothstep(.01, .10, d.y), s = cl(p+uSun.xz*.16);
    vec3 dark = mix(mix(vec3(.74, .84, .94), vec3(.50, .36, .66), uDusk), vec3(.016, .023, .046), uNight);
    vec3 lit = mix(mix(vec3(1.35, 1.33, 1.28), vec3(1.9, .80, .50), uDusk), vec3(.052, .050, .078), uNight);
    vec3 k = mix(dark, lit, clamp(.62+(n-s)*4.2+.25*smoothstep(.72, .56, n), 0., 1.));
    c = mix(c, k, a*mix(.94, .7, uNight));
  }
  float an = atan(d.x, d.z)*9., hz = (.010+.016*fbm(vec2(an, 1.))+.006*vn(vec2(an*9., 2.)))*(1.-uSea);
  if(d.y<hz) {
    c = mix(grade(vec3(.16, .30, .12), vec3(0.)), mix(uHor, uMid, .22), .62);
    vec2 q = vec2(atan(d.x, d.z)*340., d.y*420.), k = floor(q);
    float far = step(.91, h2(k))*(1.-smoothstep(.20, .45, length(fract(q)-.5)));
    c+=vec3(.34, .19, .07)*far*(.25+.75*h2(k+13.))*smoothstep(0., .008, d.y)*uNight;
  }
  gl_FragColor = vec4(c, 1.);
}
`,
};

export const bright = /* glsl */ `
uniform sampler2D t;
uniform float uGlow;
void main() {
  vec3 c = max(texture2D(t, v).rgb, 0.);
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(min(c, vec3(4.))*smoothstep(1.05-.40*uGlow, 1.7-.45*uGlow, l), 1.);
}
`;

export const blur = /* glsl */ `
uniform sampler2D t;
uniform vec2 d;
void main() {
  vec3 c = texture2D(t, v).rgb*.227;
  c+=(texture2D(t, v+d*1.385).rgb+texture2D(t, v-d*1.385).rgb)*.316;
  c+=(texture2D(t, v+d*3.231).rgb+texture2D(t, v-d*3.231).rgb)*.0703;
  gl_FragColor = vec4(c, 1.);
}
`;

/** `decode` is where code.ts turns the finished picture into letters. */
export const composite = (decode = "") => /* glsl */ `
uniform sampler2D t, a;
uniform float uT, uGlow;
${decode}
float h(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453);
}
void main() {
  vec2 q = v-.5;
  float r = dot(q, q);
  vec3 c = max(texture2D(t, v).rgb, 0.)+texture2D(a, v).rgb*.35;
  c*=.93*(1.-r*.2);
  // Less contrast at night, or the navy shadows clip to black.
  c = mix(vec3(.20), c, 1.10-.08*uGlow);
  c = max(c, 0.);
  c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.);
  float l = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(l), c, 1.15);
  c = pow(max(c, 0.), vec3(1./2.2));
  ${decode && "c = decode(c, v);"}
  c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.012;
  gl_FragColor = vec4(c, 1.);
}
`;
