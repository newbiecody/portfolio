import * as THREE from "three";
import { shore as shader } from "./shaders";
import { setAttributes, type Stage } from "./stage";
import { coastline } from "./towns";

/** Singapore for the map chapter: shallows, beach and grass, each a slightly smaller outline. */
export function addIsland(stage: Stage, parent: THREE.Object3D) {
  const curve = new THREE.CatmullRomCurve3(
    coastline.map(({ x, z }) => new THREE.Vector3(x, 0, z)),
    true,
  );
  const points = curve.getSpacedPoints(360).slice(0, -1);
  const winding =
    THREE.ShapeUtils.area(points.map((p) => new THREE.Vector2(p.x, p.z))) > 0 ? 1 : -1;

  const outline = (grow: number) =>
    points.map((p, i) => {
      const before = points[(i + points.length - 1) % points.length];
      const after = points[(i + 1) % points.length];
      const [dx, dz] = [after.x - before.x, after.z - before.z];
      const k = (grow * winding) / (Math.hypot(dx, dz) || 1);
      return new THREE.Vector2(p.x + dz * k, p.z - dx * k);
    });

  const layers = [
    { grow: 0.34, y: 0.015 },
    { grow: 0.13, y: 0.03 },
    { grow: -0.1, y: 0.045 },
  ];
  layers.forEach(({ grow, y }, i) => {
    const shape = outline(grow);
    const position = THREE.ShapeUtils.triangulateShape(shape, [])
      .flat()
      .flatMap((v) => [shape[v].x, y, shape[v].y]);
    stage.add(
      parent,
      setAttributes(new THREE.BufferGeometry(), { position: [position, 3] }),
      stage.material(
        shader,
        { uK: stage.state.shore, uI: { value: i } },
        { transparent: true, depthWrite: false },
      ),
      1 + i * 0.1,
    );
  });
}
