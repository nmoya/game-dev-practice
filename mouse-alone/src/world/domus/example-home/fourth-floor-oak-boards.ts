import * as THREE from "three";
import { sharedFinish, surfaceMaps } from "./surface-materials.ts";

const longboards = sharedFinish(() => {
  const acrossCount = 16;
  const alongCount = 8;
  const width = 512;
  const height = 512;
  const pixels = new Uint8Array(width * height * 4);
  const relief = new Uint8Array(width * height);
  for (let x = 0; x < width; x++) {
    const across = (x + 0.5) * acrossCount / width;
    const row = Math.floor(across);
    const acrossBoard = across - row;
    // Stagger the end joints while keeping long, straight grain along the plan's Z axis.
    const stagger = ((row * 37 + row % 3 * 11) % 97) / 97;
    for (let y = 0; y < height; y++) {
      const along = ((y + 0.5) * alongCount / height + stagger) % alongCount;
      const board = Math.floor(along);
      const alongBoard = along - board;
      const seed = row * 53 + board * 131;
      const tone = 8 * Math.sin(seed * 1.24) + 4 * Math.cos(seed * 0.51);
      const grain = 3.8 * Math.sin(acrossBoard * 49 + 1.7 * Math.sin(alongBoard * 5 + seed)) +
        2.8 * Math.sin(acrossBoard * 92 + alongBoard * 8 + seed) +
        1.8 * Math.sin(acrossBoard * 16 + alongBoard * 11 + seed);
      const seam = Math.min(acrossBoard, 1 - acrossBoard) < 0.028 ||
        Math.min(alongBoard, 1 - alongBoard) < 0.012;
      const shade = tone + grain - (seam ? 17 : 0);
      relief[y * width + x] = 160 + 5 * grain - (seam ? 100 : 0);
      const pixel = (y * width + x) * 4;
      pixels[pixel] = 181 + shade;
      pixels[pixel + 1] = 138 + shade * 0.93;
      pixels[pixel + 2] = 94 + shade * 0.83;
      pixels[pixel + 3] = 255;
    }
  }

  const maps = surfaceMaps("Honey oak longboards", width, pixels, relief, 1 / (acrossCount * 9.5), 1 / (alongCount * 66));
  return new THREE.MeshStandardMaterial({ ...maps, roughness: 0.61, bumpScale: 0.09 });
});

export function layFourthFloorBoards(level: THREE.Group) {
  const material = longboards();
  for (const name of ["Left office", "Right office", "Landing", "Bedroom", "Boiler Room"]) {
    const surface = level.getObjectByName(name);
    if (surface instanceof THREE.Mesh) surface.material = material;
  }
  // Carry the boards across dry-room openings without overlaying either tiled room.
  const thresholds = [
    [142, 246, 173, 252], [190, 246, 222, 252],
    [216, 401, 243, 407], [244, 262, 250, 285],
  ].map(([x1, z1, x2, z2]) => new THREE.Shape([
    new THREE.Vector2(x1, -z1), new THREE.Vector2(x2, -z1),
    new THREE.Vector2(x2, -z2), new THREE.Vector2(x1, -z2),
  ]));
  const transitions = new THREE.Mesh(new THREE.ShapeGeometry(thresholds), material);
  transitions.name = "Longboards across dry-room thresholds";
  transitions.rotation.x = -Math.PI / 2;
  transitions.position.y = level.getObjectByName("Landing")!.position.y;
  transitions.receiveShadow = true;
  transitions.raycast = () => {};
  level.add(transitions);
}
