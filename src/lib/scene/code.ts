import * as THREE from "three";
import { clamp, smooth } from "./math";

const CELL = 64;
const SIDE = 8;
// Digits, code, and letters from Singapore's four languages.
const LETTERS = [
  ..."0123456789012345",
  ..."{}<>=;/*+[]()#&|",
  ..."HDBLKSGABENRUTYZ",
  ..."組屋家樓新加坡",
  ..."கநமலஅஆஇஉ",
].slice(0, SIDE * SIDE);

function letters() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CELL * SIDE;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `600 ${CELL * 0.74}px ui-monospace, Menlo, Consolas, monospace`;
  for (let i = 0; i < SIDE * SIDE; i++) {
    const letter = LETTERS[i % LETTERS.length];
    g.fillText(letter, ((i % SIDE) + 0.5) * CELL, (Math.floor(i / SIDE) + 0.54) * CELL, CELL * 0.9);
  }
  return new THREE.CanvasTexture(canvas);
}

const NUMERALS = [1024, 320] as const;

export const codeGlsl = /* glsl */ `
uniform sampler2D uDepth, uLetters, uNumerals;
uniform mat4 uUnproject;
uniform vec3 uEye, uInk, uHome;
uniform vec2 uSize, uFocus, uText;
uniform float uCode, uBig, uRush, uNumeral, uClock, uPixel;

float ch(vec2 p) {
  p = fract(p*vec2(.1031, .1030));
  p+=dot(p, p.yx+33.33);
  return fract((p.x+p.y)*p.x);
}
/** Slow, soft unevenness. */
float drift(vec2 p) {
  vec2 i = floor(p), f = p-i;
  f = f*f*(3.-2.*f);
  return mix(mix(ch(i), ch(i+vec2(1., 0.)), f.x), mix(ch(i+vec2(0., 1.)), ch(i+1.), f.x), f.y);
}
/** One letter and its soft glow, for a cell of a grid. */
vec2 letter(vec2 g, float seed) {
  vec2 i = floor(g), f = g-i;
  float r = ch(i+seed);
  float n = floor(ch(i+seed+floor(uClock*(.4+r*3.)+r*9.)*7.)*64.);
  vec2 at = (vec2(mod(n, 8.), 7.-floor(n/8.))+clamp(f, .04, .96))/8.;
  float round = smoothstep(.5, .25, length(f-.5));
  return vec2(textureLod(uLetters, at, 1.).r, textureLod(uLetters, at, 4.).r*round);
}
/** Light running down each column. */
float rain(vec2 i, float seed) {
  float r = ch(vec2(i.x, seed));
  float k = fract(i.y*(.018+.03*r)+uClock*(.35+.5*r)+r*17.);
  return pow(k, 5.);
}
/** Letters stuck to a surface. Their size steps by powers of two, so they stay readable at any distance. */
vec2 onSurface(vec2 at, float size, float seed) {
  float level = log2(size), k = fract(level), base = exp2(floor(level));
  vec2 g = at/base;
  vec2 a = letter(g, seed)*(.55+1.6*rain(floor(g), seed));
  vec2 b = letter(g*.5, seed+3.)*(.55+1.6*rain(floor(g*.5), seed+3.));
  return mix(a, b, smoothstep(.35, .65, k));
}
vec3 worldAt(vec2 p, float z) {
  vec4 w = uUnproject*vec4(vec3(p, z)*2.-1., 1.);
  return w.xyz/w.w;
}
vec3 decode(vec3 c, vec2 p) {
  float aspect = uSize.x/uSize.y;
  float z = texture2D(uDepth, p).r;
  vec2 fromFocus = (p-uFocus)*vec2(aspect, 1.);

  // Lifted at night, or there is no block to see.
  float l = pow(dot(c, vec3(.3, .59, .11)), 1.-.62*uGlow);
  vec3 w = worldAt(p, z);
  vec2 ink;
  // Later is how long a thing waits before it turns real: the block first, then what is around it.
  float light, later;
  if(z<.99999) {
    // Neighbours on the same surface, so edges don't tilt the letters.
    vec2 e = 1./uSize;
    vec3 xa = worldAt(p+vec2(e.x, 0.), texture2D(uDepth, p+vec2(e.x, 0.)).r)-w;
    vec3 xb = w-worldAt(p-vec2(e.x, 0.), texture2D(uDepth, p-vec2(e.x, 0.)).r);
    vec3 ya = worldAt(p+vec2(0., e.y), texture2D(uDepth, p+vec2(0., e.y)).r)-w;
    vec3 yb = w-worldAt(p-vec2(0., e.y), texture2D(uDepth, p-vec2(0., e.y)).r);
    vec3 n = cross(dot(xa, xa)<dot(xb, xb)?xa:xb, dot(ya, ya)<dot(yb, yb)?ya:yb);
    float facing = abs(dot(normalize(n), normalize(w-uEye)));
    n = abs(n);
    float size = distance(w, uEye)*.4987/uSize.y*uPixel*mix(9., 34., uBig);
    vec2 at = n.y>max(n.x, n.z)?w.xz:n.x>n.z?w.zy:w.xy;
    ink = onSurface(at, size, 1.);
    // Too flat to read: an even shimmer instead of a moire.
    ink = mix(vec2(.13, .10), ink, smoothstep(.10, .38, facing));
    light = .05+1.9*pow(l, 2.6);
    later = smoothstep(5., 70., distance(w, uHome))*.5+drift(w.xy*.4+w.z*.3)*.5;
  } else {
    vec2 g = p*uSize/(uPixel*mix(13., 30., uBig));
    ink = letter(g, 5.)*rain(floor(g), 5.);
    light = .55;
    later = .35+drift(p*vec2(aspect, 1.)*2.5)*.5;
  }
  float glow = ink.y*.75;
  float shine = (ink.x*1.15+glow)*light;

  // Numerals built from letters.
  if(uNumeral>0.) {
    vec2 q = fromFocus/(mix(.24, 1.15, uBig)*min(1., aspect*1.1))+vec2(.5*3.2, .5);
    q.x/=3.2;
    if(all(greaterThan(q, vec2(0.)))&&all(lessThan(q, vec2(1.)))) {
      vec2 g = q*vec2(3.2, 1.)*34.;
      float inside = texture2D(uNumerals, (floor(g)+.5)/34./vec2(3.2, 1.)).r;
      vec2 s = letter(g, 11.);
      shine = mix(shine, inside*(s.x*1.3+s.y*.9)*(.7+rain(floor(g), 11.))+shine*(1.-inside)*.45, uNumeral);
    }
  }
  // Letters rushing past while the camera pulls back.
  for(int i = 0;i<5;i++) {
    if(uRush<=0.)break;
    float d = fract(float(i)/5.+uClock*.75);
    vec2 g = fromFocus*mix(1.6, 26., d*d)+float(i)*19.;
    float r = ch(floor(g)+float(i));
    if(r>.80) {
      vec2 s = letter(g, float(i));
      shine+=(s.x+s.y*.8)*(r-.8)*7.*sin(d*3.1416)*uRush;
    }
  }
  // Quieter behind the text: left of it on wide screens, below it on narrow ones.
  float quiet = uText.x>0.?smoothstep(uText.x+.1, uText.x-.06, p.x):smoothstep(uText.y+.06, uText.y-.04, p.y);
  shine = min(shine, mix(9., .5, quiet))*(1.-.72*quiet);
  vec3 code = uInk*shine+vec3(1.)*pow(max(shine-.75, 0.), 2.)*.55+uInk*.025;
  // How real this spot is, from 0 to 1.
  float m = clamp((1.-uCode)*1.25-later*.25, 0., 1.);
  // Letters swell until they join up into the surface they are on...
  float body = smoothstep(0., 1.-.55*min(1., ink.x*.5+ink.y*1.3), m*1.05);
  // ...which starts in the colour of the code, then takes its own.
  vec3 surface = mix(uInk*(.02+.62*l*l), c, smoothstep(.34, .95, m))*body;
  // What is left of the letters sinks in, already in the surface's colour.
  vec3 left = mix(code, c*shine*.7, smoothstep(.15, .7, m))*(1.-smoothstep(.5, 1., m));
  return surface+left*(1.-surface);
}
`;

export type Ink = "green" | "blue";
const INKS: Record<Ink, string> = { green: "#1fff6a", blue: "#5cc4ff" };

/** Seconds: how long the camera pulls back, and when the code starts to turn real. */
const INTRO = { pull: 3.7, melt: 1.7, end: 4.2 };
const SWAP = { into: 0.6, hold: 0.1, out: 1.3 };

/** Turns the picture into letters and back: once when the scene opens, briefly when it changes. */
export function createCode(ink: Ink) {
  const numerals = document.createElement("canvas");
  [numerals.width, numerals.height] = NUMERALS;
  const uniforms = {
    uCode: { value: 0 },
    uBig: { value: 0 },
    uRush: { value: 0 },
    uNumeral: { value: 0 },
    uClock: { value: 0 },
    uPixel: { value: 1 },
    uInk: { value: new THREE.Color() },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
    /** Right edge of the text if it is beside the scene, else its top edge. Shares of the screen. */
    uText: { value: new THREE.Vector2() },
    uSize: { value: new THREE.Vector2(1, 1) },
    /** The middle of the block. */
    uHome: { value: new THREE.Vector3() },
    uEye: { value: new THREE.Vector3() },
    uUnproject: { value: new THREE.Matrix4() },
    uLetters: { value: letters() },
    uNumerals: { value: new THREE.CanvasTexture(numerals) },
  };
  let intro = Infinity;
  let swap = Infinity;
  /** Waiting for whatever changes while the picture is all code. */
  let full: (() => void) | null = null;

  const code = {
    uniforms,
    /** 0 at the final view, 1 right up against the block. */
    near: 0,
    get active() {
      return uniforms.uCode.value > 0;
    },
    setInk(next: Ink) {
      uniforms.uInk.value.set(INKS[next]).convertLinearToSRGB();
    },
    open(words: string) {
      const g = numerals.getContext("2d")!;
      g.clearRect(0, 0, ...NUMERALS);
      g.fillStyle = "#fff";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${NUMERALS[1] * 0.98}px ui-monospace, Menlo, Consolas, monospace`;
      g.fillText(words, NUMERALS[0] / 2, NUMERALS[1] * 0.53, NUMERALS[0]);
      uniforms.uNumerals.value.needsUpdate = true;
      intro = 0;
    },
    /** Resolves once the picture is all code. It turns back by itself. */
    cover() {
      return new Promise<void>((done) => {
        full?.();
        full = done;
        // Pressed again on the way out: carry on from the same amount of code.
        swap = swap < Infinity ? Math.min(swap, uniforms.uCode.value * SWAP.into) : 0;
      });
    },
    skip() {
      intro = Infinity;
    },
    update(dt: number) {
      uniforms.uClock.value += dt;
      let amount = 0;
      if (intro < INTRO.end) {
        intro += dt;
        const pull = clamp(intro / INTRO.pull, 0, 1);
        code.near = 1 - (1 - (1 - pull) ** 3) * smooth(-0.35, 0.35, pull);
        // Even speed: the shader eases each stage itself.
        amount = 1 - clamp((intro - INTRO.melt) / (INTRO.end - INTRO.melt), 0, 1);
        uniforms.uBig.value = (1 - smooth(0, 2.1, intro)) ** 1.5;
        uniforms.uRush.value = 1 - smooth(0.5, 1.9, intro);
        uniforms.uNumeral.value = smooth(0.25, 0.6, intro) * (1 - smooth(1.5, 2.1, intro));
      } else {
        code.near = uniforms.uBig.value = uniforms.uRush.value = uniforms.uNumeral.value = 0;
      }
      if (swap < Infinity) {
        swap += dt;
        if (swap >= SWAP.into && full) {
          full();
          full = null;
        }
        const out = SWAP.into + SWAP.hold;
        amount = Math.max(
          amount,
          clamp(swap / SWAP.into, 0, 1) * (1 - clamp((swap - out) / SWAP.out, 0, 1)),
        );
        if (swap > out + SWAP.out) swap = Infinity;
      }
      uniforms.uCode.value = amount;
    },
    dispose() {
      uniforms.uLetters.value.dispose();
      uniforms.uNumerals.value.dispose();
    },
  };
  code.setInk(ink);
  return code;
}
export type Code = ReturnType<typeof createCode>;
