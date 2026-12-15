import * as THREE from "three";
import { tiles } from "./interior-finishes.ts";

export function layThirdFloorParquet(level: THREE.Group) {
  const plankLength = 5; // Each rectangular board is five widths long.
  const grid = 40;
  const pixelsPerWidth = 16;
  const size = grid * pixelsPerWidth;
  const pixels = new Uint8Array(size * size * 4);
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
    const variation = Math.sin(seed * 1.73) * 14 + Math.cos(seed * 0.82) * 6;
    const grain = 4 * Math.sin(across * 54 + 1.6 * Math.sin(along * 2.4 + seed)) +
      2.6 * Math.sin(across * 95 + along * 1.2 + seed) + 2 * Math.sin(across * 18 + along * 0.9 + seed);
    const edge = Math.min(along, plankLength - along, across, 1 - across);
    const shade = variation + grain - (edge < 0.05 ? 13 : 0);
    const pixel = (y * size + x) * 4;
    pixels[pixel] = 174 + shade;
    pixels[pixel + 1] = 123 + 0.86 * shade;
    pixels[pixel + 2] = 76 + 0.71 * shade;
    pixels[pixel + 3] = 255;
  }

  const map = new THREE.DataTexture(pixels, size, size);
  map.name = "Warm oak herringbone parquet";
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(1 / (grid * 5.2));
  map.rotation = Math.PI / 4;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.65 });

  const bathroom = level.getObjectByName("Japanese Bathroom");
  if (bathroom instanceof THREE.Mesh) bathroom.material = tiles("#222426", "#777671", 1, 1);
  for (const name of ["Living room", "Kitchen", "Storage", "Hallway"]) {
    const surface = level.getObjectByName(name);
    if (surface instanceof THREE.Mesh) surface.material = material;
  }
  // Fill the thresholds between room polygons with the same plan-space UVs.
  // The actual room surfaces still control picking.
  const outline = new THREE.Shape([[70, -87], [291, -87], [291, -568], [70, -568]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const thresholds = new THREE.Mesh(new THREE.ShapeGeometry(outline), material);
  thresholds.name = "Continuous parquet beneath room thresholds";
  thresholds.rotation.x = -Math.PI / 2;
  thresholds.position.y = 0.03;
  thresholds.receiveShadow = true;
  thresholds.raycast = () => {};
  level.add(thresholds);
}
