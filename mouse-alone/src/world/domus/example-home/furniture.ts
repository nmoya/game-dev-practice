import * as T from "three";
import { finishBox } from "./surface-materials.ts";
import type { ModelTools } from "../three-floor-model.ts";

type Point = [number, number, number];
type Section = [height: number, halfWidth: number, halfDepth: number, radius: number];

function loft(sections: Section[]) {
  const vertices: number[] = [];
  const indices: number[] = [];
  const stride = 20;
  for (const [y, w, d, radius] of sections) {
    const r = Math.min(radius, w, d);
    for (let corner = 0; corner < 4; corner++) {
      const sx = corner === 0 || corner === 3 ? 1 : -1;
      const sz = corner < 2 ? 1 : -1;
      for (let i = 0; i <= 4; i++) {
        const angle = (corner + i / 4) * Math.PI / 2;
        vertices.push(sx * (w - r) + r * Math.cos(angle), y, sz * (d - r) + r * Math.sin(angle));
      }
    }
  }
  const last = vertices.length / 3 - stride;
  for (let i = 0; i < stride; i++) {
    const next = (i + 1) % stride;
    for (let row = 0; row < last; row += stride) {
      const a = row + i, b = row + next;
      indices.push(a, a + stride, b, b, a + stride, b + stride);
    }
    if (i > 0 && next) indices.push(0, i, next, last, last + next, last + i);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function furniture(mesh: ModelTools["mesh"]) {
  function cushion(parent: T.Group, at: Point, size: Point, color: string, radius: number) {
    const axis = size.indexOf(Math.min(...size));
    const w = size[axis === 0 ? 1 : 0] / 2;
    const h = size[axis] / 2;
    const d = size[axis === 2 ? 1 : 2] / 2;
    const welt = Math.min(0.16, h * 0.1);
    const half: Section[] = [
      [welt, w, d, radius],
      [welt * 1.6, w - welt, d - welt, radius],
      [h * 0.45, w - welt * 0.6, d - welt * 0.6, radius],
      [h * 0.68, w - radius * 0.18, d - radius * 0.18, radius],
      [h * 0.84, w - radius * 0.48, d - radius * 0.48, radius],
      [h * 0.94, w - radius, d - radius, radius],
      [h, w * 0.42, d * 0.42, radius],
    ];
    const bottom = half.map<Section>(([y, x, z, r]) => [-y, x, z, r]).reverse();
    const geometry = loft([...bottom, ...half]);
    if (axis === 0) geometry.rotateZ(-Math.PI / 2);
    if (axis === 2) geometry.rotateX(Math.PI / 2);
    const item = mesh(parent, geometry, color);
    item.position.set(...at);
    return finishBox(item, "fabric", color);
  }

  function leg(parent: T.Group, at: Point, [width, height, depth]: Point, color: string, finish: "metal" | "wood" = "wood") {
    const w = width / 2, h = height / 2, d = depth / 2;
    const r = Math.min(w, d) * 0.38;
    const section = (y: number, scale: number): Section => [y, w * scale, d * scale, r * scale];
    const item = mesh(parent, loft([
      section(-h, 0.55), section(-h + 0.11, 0.65), section(-h + 0.35, 0.65),
      section(-h + 0.4, 0.59), section(-h + 0.48, 0.68),
      section(h * 0.52, 1), section(h - 0.1, 1), section(h, 0.92),
    ]), color);
    item.position.set(...at);
    return finishBox(item, finish, color);
  }

  function curvedBack(parent: T.Group, at: Point, [width, height, depth]: Point, color: string) {
    const r = depth * 0.14;
    const w = width / 2 - r;
    const bow = depth * 0.38;
    const thickness = depth - bow - 2 * r;
    const outline = new T.Shape();
    outline.moveTo(-w, 0);
    outline.quadraticCurveTo(0, bow * 2, w, 0);
    outline.lineTo(w, -thickness);
    outline.quadraticCurveTo(0, bow * 2 - thickness, -w, -thickness);
    outline.closePath();
    const geometry = new T.ExtrudeGeometry(outline, {
      depth: height - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 3,
    }).rotateX(-Math.PI / 2).center();
    geometry.computeBoundingBox();
    const size = geometry.boundingBox!.getSize(new T.Vector3());
    geometry.scale(width / size.x, 1, depth / size.z);
    const item = mesh(parent, geometry, color);
    item.position.set(...at);
    return finishBox(item, "wood", color);
  }

  return { cushion, leg, curvedBack };
}

export function detail(part: T.Mesh, kind: Parameters<typeof finishBox>[1], tint: string) {
  part.userData.decorative = true;
  return finishBox(part, kind, tint);
}
