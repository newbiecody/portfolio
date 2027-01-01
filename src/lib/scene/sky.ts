import * as THREE from "three";
import { sky as shader } from "./shaders";
import type { Stage } from "./stage";

export function addSky(stage: Stage, parent: THREE.Object3D) {
  const material = stage.material(shader, {}, { side: THREE.BackSide, depthWrite: false });
  // After everything that can hide it, and before the ground, which reaches further out.
  stage.add(parent, new THREE.SphereGeometry(320, 48, 28), material, 1);
}
