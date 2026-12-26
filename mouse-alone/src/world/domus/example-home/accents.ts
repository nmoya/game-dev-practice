import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { finishBox, surfaceMaterial } from "./surface-materials.ts";

type Point = [number, number, number];

export function accent(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, at: Point) {
  const part = new T.Mesh(geometry, material);
  part.userData.decorative = true;
  part.position.set(...at);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

function rosette() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const greens = ["#53795a", "#749353", "#446947", "#93ab65"].map(tint => new T.Color(tint));
  for (let leaf = 0; leaf < 19; leaf++) {
    const tier = leaf / 18;
    for (let row = 0; row <= 12; row++) {
      const t = row / 12;
      const angle = leaf * 2.4 + 0.22 * t;
      const radius = 0.6 + (9.5 - 7 * tier) * t;
      const height = (5 + tier * 11) * t + (7 - tier * 4) * Math.sin(Math.PI * t);
      const width = 0.08 + 2.25 * Math.sin(Math.PI * t) ** 0.85;
      for (const edge of [-1, -0.07, 0, 0.07, 1]) {
        const i = positions.length / 3;
        const x = radius * Math.cos(angle) - edge * width * Math.sin(angle);
        const z = radius * Math.sin(angle) + edge * width * Math.cos(angle);
        positions.push(x, height + width * Math.abs(edge) * 0.29, z);
        const shade = greens[leaf % greens.length].clone().multiplyScalar(0.52 + t * 0.6 + (edge === 0 ? 0.65 : 0));
        colors.push(shade.r, shade.g, shade.b);
        if (row && edge !== -1) indices.push(i - 6, i - 5, i, i - 6, i, i - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const leaves = rosette();
const foliage = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.7 });
const pot = new T.CylinderGeometry(8, 6, 10, 32);
const rim = new T.CylinderGeometry(8.35, 8.2, 1.25, 32);
const soil = new T.CylinderGeometry(7.5, 7.5, 0.25, 32);

export function planter(parent: T.Group, at: Point, size: number) {
  const base = new T.Group();
  base.name = "Terracotta planter";
  base.position.set(...at);
  base.scale.setScalar(size);
  parent.add(base);
  const vessel = new T.Mesh(pot, surfaceMaterial("ceramic", "#ad6145"));
  vessel.position.y = 5;
  vessel.castShadow = vessel.receiveShadow = true;
  base.add(vessel);
  accent(base, rim, surfaceMaterial("ceramic", "#db9166"), [0, 9.5, 0]);
  accent(base, soil, surfaceMaterial("plaster", "#483326"), [0, 10.1, 0]).name = "Potting soil";
  const crown = accent(base, leaves, foliage, [0, 10.18, 0]);
  crown.name = "Arching leaves";
  crown.rotation.y = at[0] * 0.37;
}

const valve = new T.CylinderGeometry(0.72, 0.72, 1.8, 12);
const collar = new T.CylinderGeometry(0.55, 0.55, 1, 8);

export function radiatorColumns(parent: T.Group, pairs: number, spacing: number, y: number, size: Point, tint = "#f7f2e9") {
  const across = size[0] < size[2];
  const geometry = new RoundedBoxGeometry(...size, 2, across ? 0.55 : 0.65);
  const column = finishBox(new T.Mesh(geometry, surfaceMaterial("metal", tint)), "metal", tint);
  column.castShadow = column.receiveShadow = true;
  for (let i = -pairs; i <= pairs; i++) {
    const part = column.clone();
    part.position.set(across ? i * spacing : 0, y, across ? 0 : i * spacing);
    parent.add(part);
  }
}

export function radiatorTrim(parent: T.Group, at: Point) {
  const [x, y, z] = at;
  accent(parent, collar, surfaceMaterial("metal", "#b58b54"), at).rotation.z = Math.PI / 2;
  accent(parent, valve, surfaceMaterial("ceramic", "#ebe2cc"), [x + 1.35, y, z]).rotation.z = Math.PI / 2;
}
