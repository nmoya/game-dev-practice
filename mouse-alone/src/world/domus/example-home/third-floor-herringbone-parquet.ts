import * as THREE from "three";
import { slateTiles } from "./interior-finishes.ts";
import { sharedFinish, surfaceMaps } from "./surface-materials.ts";

const parquet = sharedFinish(() => {
  const plankLength = 5; // Each rectangular board is five widths long.
  const grid = 30;
  const pixelsPerWidth = 32;
  const size = grid * pixelsPerWidth;
  const pixels = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size);
  const wrap = (n: number, period: number) => ((n % period) + period) % period;

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / pixelsPerWidth;
    const v = (y + 0.5) / pixelsPerWidth;
    const col = Math.floor(u);
    const row = Math.floor(v);
    // Alternate runs of horizontal and vertical boards along the diagonals.
    // Their square ends meet each other's sides, rather than forming a mitered chevron.
    const band = wrap(col - row, 2 * plankLength);
    const horizontal = band < plankLength;
    const startCol = horizontal ? col - band : col;
    const startRow = horizontal ? row : row - (2 * plankLength - band - 1);
    const along = horizontal ? u - startCol : v - startRow;
    const across = horizontal ? v - row : u - col;
    const seed = wrap(startCol, grid) * 157 + wrap(startRow, grid) * 263 + (horizontal ? 41 : 0);
    const variation = Math.sin(seed * 1.73) * 11 + Math.cos(seed * 0.82) * 6;
    const rings = across * 42 + 1.6 * Math.sin(along * 1.7 + seed + across * 3);
    const grain = 5 * Math.sin(rings) + 3 * Math.sin(rings * 1.8 + seed) +
      3 * Math.sin(across * 13 + along * 0.9 + seed);
    const edge = Math.min(along, plankLength - along, across, 1 - across);
    const bevel = Math.max(0, 1 - edge / 0.055);
    const shade = variation + grain - 29 * bevel;
    relief[y * size + x] = 170 + 4 * grain - 145 * bevel;
    const pixel = (y * size + x) * 4;
    pixels[pixel] = 174 + shade;
    pixels[pixel + 1] = 123 + 0.86 * shade;
    pixels[pixel + 2] = 76 + 0.71 * shade;
    pixels[pixel + 3] = 255;
  }

  const repeat = 1 / (grid * 5.2);
  const maps = surfaceMaps("Warm oak herringbone parquet", size, pixels, relief, repeat, repeat, Math.PI / 4);
  return new THREE.MeshStandardMaterial({ ...maps, roughness: 0.51, bumpScale: 0.095 });
});

export function layThirdFloorParquet(level: THREE.Group) {
  const material = parquet();
  const bathroom = level.getObjectByName("Japanese Bathroom");
  if (bathroom instanceof THREE.Mesh) bathroom.material = slateTiles();
  for (const name of ["Living room", "Kitchen", "Storage", "Hallway"]) {
    const surface = level.getObjectByName(name);
    if (surface instanceof THREE.Mesh) surface.material = material;
  }
  // Fill the thresholds between room polygons with the same plan-space UVs.
  // The actual room surfaces still control picking.
  const strips = [
    [204, 88, 210, 567], [210, 276, 291, 282],
    [210, 316, 291, 322], [210, 456, 291, 462],
  ].map(([x1, z1, x2, z2]) => new THREE.Shape([
    new THREE.Vector2(x1, -z1), new THREE.Vector2(x2, -z1),
    new THREE.Vector2(x2, -z2), new THREE.Vector2(x1, -z2),
  ]));
  const thresholds = new THREE.Mesh(new THREE.ShapeGeometry(strips), material);
  thresholds.name = "Continuous parquet beneath room thresholds";
  thresholds.rotation.x = -Math.PI / 2;
  thresholds.position.y = level.getObjectByName("Living room")!.position.y;
  thresholds.receiveShadow = true;
  thresholds.raycast = () => {};
  level.add(thresholds);
}
