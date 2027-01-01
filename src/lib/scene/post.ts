import * as THREE from "three";
import { codeGlsl, type Code } from "./code";
import { nightGlow } from "./daylight";
import { blur, bright, composite } from "./shaders";
import type { Uniform } from "./stage";

const vertexShader = /* glsl */ `
varying vec2 v;
void main() {
  v = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

/** Draws the scene to a float buffer, then adds a soft bloom, tone mapping and a little grain. */
export function createPost(renderer: THREE.WebGLRenderer, time: Uniform, code: Code) {
  const target = (samples = 0) =>
    new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples,
      depthBuffer: samples > 0,
    });
  const main = target(4);
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const [a, b] = [target(), target()];

  const pass = (fragment: string, uniforms: Record<string, Uniform<unknown>>) =>
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: "varying vec2 v;\n" + fragment,
      depthTest: false,
      depthWrite: false,
    });
  const brightPass = pass(bright, { t: { value: main.texture }, uGlow: nightGlow });
  const direction = { value: new THREE.Vector2() };
  const source: Uniform<THREE.Texture | null> = { value: null };
  const blurPass = pass(blur, { t: source, d: direction });
  const finish = {
    t: { value: main.texture },
    a: { value: a.texture },
    uT: time,
    uGlow: nightGlow,
  };
  const compositePass = pass(composite(), finish);
  const codePass = pass(composite(codeGlsl), {
    ...finish,
    ...code.uniforms,
    uDepth: { value: main.depthTexture },
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene().add(quad);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const run = (material: THREE.Material, to: THREE.WebGLRenderTarget | null) => {
    quad.material = material as THREE.MeshBasicMaterial;
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
  };

  return {
    resize(width: number, height: number) {
      main.setSize(width, height);
      code.uniforms.uSize.value.set(width, height);
      for (const t of [a, b]) t.setSize(Math.max(1, width >> 3), Math.max(1, height >> 3));
    },
    /** Compile every shader without blocking the page. */
    async compile(world: THREE.Scene, view: THREE.Camera) {
      const compile = (materials: THREE.Material[], to: THREE.WebGLRenderTarget | null) => {
        const all = new THREE.Scene();
        for (const m of materials) all.add(new THREE.Mesh(quad.geometry, m));
        renderer.setRenderTarget(to);
        return renderer.compileAsync(all, camera);
      };
      // Shaders differ by what they draw to, so each compiles with its own target set.
      const finishing = [
        compile([brightPass, blurPass], a),
        compile([compositePass, codePass], null),
      ];
      renderer.setRenderTarget(main);
      await Promise.all([...finishing, renderer.compileAsync(world, view)]);
    },
    /** Draw once with both endings. The first use of a shader is slow even when it is compiled. */
    warmUp(world: THREE.Scene, view: THREE.Camera) {
      this.render(world, view);
      run(codePass, null);
    },
    render(world: THREE.Scene, view: THREE.Camera) {
      main.resolveDepthBuffer = code.active; // only the code reads it
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.render(world, view);
      run(brightPass, a);
      for (let i = 0; i < 2; i++) {
        source.value = a.texture;
        direction.value.set(1 / a.width, 0);
        run(blurPass, b);
        source.value = b.texture;
        direction.value.set(0, 1 / b.height);
        run(blurPass, a);
      }
      if (code.active) {
        const { uEye, uUnproject } = code.uniforms;
        uEye.value.copy((view as THREE.PerspectiveCamera).position);
        uUnproject.value
          .multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
          .invert();
      }
      run(code.active ? codePass : compositePass, null);
    },
    dispose() {
      main.depthTexture?.dispose();
      for (const t of [main, a, b]) t.dispose();
      for (const m of [brightPass, blurPass, compositePass, codePass]) m.dispose();
      quad.geometry.dispose();
    },
  };
}
