import * as THREE from "three";
import { sky as shader } from "./shaders";
import type { Stage } from "./stage";

export function addSky(stage: Stage, parent: THREE.Object3D) {
  const material = stage.material(shader, {}, { side: THREE.BackSide, depthWrite: false });
  stage.add(parent, new THREE.SphereGeometry(320, 48, 28), material, -5);
}
