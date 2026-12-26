import * as THREE from "three";
import { roomVertices } from "../plan-geometry.ts";
import type { ModelTools } from "../three-floor-model.ts";
import { sharedFinish, surfaceMaps } from "./surface-materials.ts";

const octagons = sharedFinish(() => {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size);
  // Each repeat contains one white octagon and a quarter of a black tile at each corner.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = Math.min(x + 0.5, size - x - 0.5) / size;
    const v = Math.min(y + 0.5, size - y - 0.5) / size;
    const grout = u + v >= 0.22 && (u + v < 0.24 || Math.min(u, v) < 0.013);
    const tile = u + v < 0.22 ? [38, 37, 34] : grout ? [169, 162, 151] : [238, 234, 224];
    relief[y * size + x] = grout ? 32 : 186 + 9 * Math.sin(32 * u) * Math.cos(24 * v);
    pixels.set([...tile, 255], (y * size + x) * 4);
  }
  const maps = surfaceMaps("Victorian octagon-and-dot tiles", size, pixels, relief, 1 / 9);
  return new THREE.MeshStandardMaterial({ ...maps, roughness: 0.42, bumpScale: 0.065 });
});

export function tileEntrance(surface: THREE.Mesh, outline: string, tools: ModelTools) {
  surface.material = octagons();
  // Follow the actual room edges up to the first riser.
  const vertices = roomVertices(outline).map(([x, z]) => new THREE.Vector2(x, z));
  const edgeNormals = vertices.map((point, index) => {
    const edge = vertices[(index + 1) % vertices.length].clone().sub(point);
    return new THREE.Vector2(-edge.y, edge.x).normalize();
  });
  function inset(distance: number) {
    return vertices.map((point, index) => {
      const before = edgeNormals[(index + vertices.length - 1) % vertices.length];
      const after = edgeNormals[index];
      const offset = before.clone().add(after).multiplyScalar(distance / (1 + before.dot(after)));
      const corner = point.clone().add(offset);
      return new THREE.Vector2(corner.x, -corner.y);
    });
  }
  const trim = new THREE.Group();
  trim.name = "Entrance tile border";
  surface.add(trim);
  for (const [outer, inner, color] of [[0, 1.25, "#2a2926"], [1.25, 3.6, "#e5ded2"], [3.6, 4.5, "#2a2926"]] as const) {
    const border = new THREE.Shape(inset(outer));
    border.holes.push(new THREE.Path(inset(inner)));
    const strip = tools.mesh(trim, new THREE.ShapeGeometry(border), color);
    strip.position.z = 0.035;
    strip.castShadow = false;
    strip.raycast = () => {};
  }
}
