import * as THREE from "three";
import type { ModelTools } from "../three-floor-model.ts";

function weatheredDecking() {
  const width = 512;
  const height = 512;
  const rows = 16;
  const boards = 3;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const across = (y + 0.5) * rows / height;
    const row = Math.floor(across);
    const rib = across - row;
    const sideGap = Math.min(rib, 1 - rib) < 0.03;
    const groove = Math.cos(2 * Math.PI * rib * 7);
    for (let x = 0; x < width; x++) {
      const along = ((x + 0.5) * boards / width + (row * 0.382) % 1) % boards;
      const board = Math.floor(along);
      const endGap = Math.min(along - board, 1 - (along - board)) < 0.008;
      const seed = row * 53 + board * 37;
      const wear = 9 * Math.sin(seed * 1.12) + 7 * Math.sin(along * 2 * Math.PI + seed) +
        4 * Math.sin(along * 6 * Math.PI + rib * 5 + seed);
      const grain = 4 * Math.sin(rib * 139 + Math.sin(along * 8 * Math.PI + seed) * 2);
      const tint = wear + grain - 8 * groove - (sideGap || endGap ? 32 : 0);
      const offset = (y * width + x) * 4;
      pixels[offset] = 132 + tint;
      pixels[offset + 1] = 126 + tint;
      pixels[offset + 2] = 115 + tint;
      pixels[offset + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.name = "Weathered grooved roof decking";
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / (boards * 126), 1 / (rows * 11));
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.93 });
}

type Point = [x: number, z: number];
type Part = [x: number, y: number, z: number, width: number, height: number, depth: number];

export function dressRoofTerrace(level: THREE.Group, fixtures: THREE.Group, { box }: ModelTools) {
  const floor = level.getObjectByName("Roof");
  if (floor instanceof THREE.Mesh) floor.material = weatheredDecking();

  const chimneys = new THREE.Group();
  chimneys.name = "Two roof chimneys";
  fixtures.add(chimneys);
  for (const [name, x, z, width, depth, angle, vents, color] of [
    ["West roof chimney", 27.5, 224, 78, 19, Math.PI / 2, 5, "#a29e94"],
    ["East roof chimney", 290, 193, 64, 36, 0, 4, "#b2aa9c"],
  ] as const) {
    const stack = new THREE.Group();
    stack.name = name;
    stack.position.set(x, 0.15, z);
    stack.rotation.y = angle;
    chimneys.add(stack);
    const bounds = (w: number, d: number): [number, number, number, number] => [-w / 2, -d / 2, w / 2, d / 2];
    box(stack, bounds(width, depth), 0.75, "#6b6b64").name = "Chimney base flashing";
    box(stack, bounds(width, depth), 19.2, color, 0.75).name = "Concrete chimney shaft";
    box(stack, bounds(width - 1.1, depth * 0.42), 6.7, "#383735", 19.95).name = "Recessed chimney flue";
    // Full-depth piers leave dark openings beneath the cap on both long faces.
    const pier = 3.8;
    for (let i = 0; i <= vents; i++) {
      const left = -width / 2 + i * (width - pier) / vents;
      box(stack, [left, -depth / 2, left + pier, depth / 2], 6.7, color, 19.95).name = "Chimney vent pier";
    }
    box(stack, bounds(width + 1.9, depth + 1.9), 1.6, "#929087", 26.65);
    box(stack, bounds(width + 1.9, depth + 1.9), 3.45, "#817e75", 28.25, 2.4).name = "Sloped concrete chimney cap";
  }

  const fence = new THREE.Group();
  fence.name = "Open galvanized roof railings";
  fixtures.add(fence);
  const metal = new THREE.MeshStandardMaterial({ color: "#b1bab9", roughness: 0.53, metalness: 0.27 });
  const runs: Point[][] = [
    // End the perimeter fencing at the chimney footprints.
    [[322, 423], [322, 458], [18, 458], [18, 263]],
    [[18, 185], [18, 18], [322, 18], [322, 175]],
    [[322, 211], [322, 293], [257, 293]],
    // The stairs turn out onto the terrace through the long side of the hatch.
    // The lower half of that side and the entire bottom edge are guarded.
    [[257, 350], [257, 423], [322, 423]],
    [[322, 293], [322, 423]],
  ];
  const rails: Part[] = [];
  const posts: Part[] = [];
  const bars: Part[] = [];
  const plates: Part[] = [];
  const placed = new Set<string>();

  function post(x: number, z: number) {
    const key = `${x},${z}`;
    if (placed.has(key)) return;
    placed.add(key);
    posts.push([x, 12.65, z, 2.8, 25.3, 2.8]);
    plates.push([x, 0.46, z, 4.65, 0.62, 4.65]);
  }
  for (const run of runs) for (let i = 1; i < run.length; i++) {
    const [x0, z0] = run[i - 1];
    const [x1, z1] = run[i];
    const length = Math.hypot(x1 - x0, z1 - z0);
    const horizontal = z0 === z1;
    const bays = Math.ceil(length / 58);
    for (let bay = 0; bay < bays; bay++) {
      const bayWidth = length / bays;
      const x = (n: number) => x0 + (x1 - x0) * (bay + n) / bays;
      const z = (n: number) => z0 + (z1 - z0) * (bay + n) / bays;
      post(x(0), z(0));
      post(x(1), z(1));
      for (const [y, height, depth] of [[24.5, 1.65, 2.05], [2.4, 1.15, 1.5]]) {
        rails.push([x(0.5), y, z(0.5), horizontal ? bayWidth : depth, height, horizontal ? depth : bayWidth]);
      }
      const spacing = Math.ceil(bayWidth / 5.8);
      for (let j = 1; j < spacing; j++) {
        bars.push([x(j / spacing), 13.4, z(j / spacing), 0.88, 21.3, 0.88]);
      }
    }
  }
  const shape = new THREE.BoxGeometry(1, 1, 1);
  const transform = new THREE.Object3D();
  for (const [name, parts] of [
    ["Metal handrails and lower rails", rails], ["Square metal posts", posts],
    ["Open metal balusters", bars], ["Metal post mounting plates", plates],
  ] as const) {
    const pieces = new THREE.InstancedMesh(shape, metal, parts.length);
    pieces.name = name;
    pieces.castShadow = true;
    pieces.receiveShadow = true;
    parts.forEach(([x, y, z, w, h, d], index) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      pieces.setMatrixAt(index, transform.matrix);
    });
    fence.add(pieces);
  }
}
