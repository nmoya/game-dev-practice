import * as THREE from "three";
import type { Box, Floor, Layer, Room, Volume } from "./floorplan-data.ts";
import { roomVertices } from "./plan-geometry.ts";

type ModelOptions = {
  roomColor?: (floor: number, room: number) => string;
  slabColor?: (floor: number) => string;
  omitVolume?: (volume: Volume) => boolean;
  decorate?: (floor: number, level: THREE.Group, fixtures: THREE.Group, tools: ModelTools) => void;
};
export type ModelTools = {
  mesh: (group: THREE.Group, geometry: THREE.BufferGeometry, color: string) => THREE.Mesh;
  box: (group: THREE.Group, bounds: Box, height: number, color: string, base?: number, taper?: number) => THREE.Mesh;
  cylinder: (group: THREE.Group, x: number, z: number, radius: number, height: number, color: string, base?: number, bottom?: number) => THREE.Mesh;
  lamp: (group: THREE.Group, x: number, z: number, height: number) => void;
};

export function createFloorModel(floors: Floor[], layers: Layer[], options: ModelOptions = {}) {
  const root = new THREE.Group();
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const lamps: THREE.PointLight[] = [];
  const roomMeshes = new Map<THREE.Object3D, Room>();

  function mesh(group: THREE.Group, geometry: THREE.BufferGeometry, color: string) {
    let material = materials.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
      materials.set(color, material);
    }
    const part = new THREE.Mesh(geometry, material);
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
    return part;
  }

  function box(group: THREE.Group, [left, top, right, bottom]: Box, height: number, color: string, base = 0, taper = 0) {
    const geometry = new THREE.BoxGeometry(right - left, height, bottom - top);
    if (taper) {
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        if (positions.getY(i) < 0) continue;
        positions.setX(i, positions.getX(i) - Math.sign(positions.getX(i)) * taper);
        positions.setZ(i, positions.getZ(i) - Math.sign(positions.getZ(i)) * taper);
      }
      geometry.computeVertexNormals();
      geometry.userData.bakeForExport = true;
    }
    const part = mesh(group, geometry, color);
    part.position.set((left + right) / 2, base + height / 2, (top + bottom) / 2);
    return part;
  }

  function cylinder(group: THREE.Group, x: number, z: number, radius: number, height: number, color: string, base = 0, bottom = radius) {
    const part = mesh(group, new THREE.CylinderGeometry(radius, bottom, height, 16), color);
    part.position.set(x, base + height / 2, z);
    return part;
  }

  function lamp(group: THREE.Group, x: number, z: number, height: number) {
    const light = new THREE.PointLight("#ffc68a", 0, 160, 2);
    light.position.set(x, height, z);
    group.add(light);
    lamps.push(light);
  }

  const levels = floors.map((floor, index) => {
    const layer = layers[index];
    const level = new THREE.Group();
    level.name = floor.label;
    root.add(level);
    // Keep source plan coordinates local to each floor group.
    level.scale.setScalar(layer.scale);
    level.position.set(layer.offset[0] * layer.scale, 0, layer.offset[1] * layer.scale);
    layer.slabs.forEach((slab) => {
      box(level, slab, 12, "#776b60", -12);
      box(level, slab, 2, options.slabColor?.(index) ?? "#c5a180", -2);
    });

    floor.rooms.forEach((room, roomIndex) => {
      const outline = new THREE.Shape(roomVertices(room.outline).map(([x, y]) => new THREE.Vector2(x, -y)));
      const surface = mesh(level, new THREE.ShapeGeometry(outline), options.roomColor?.(index, roomIndex) ?? "#dbbc98");
      surface.rotation.x = -Math.PI / 2;
      surface.position.y = 0.15;
      surface.castShadow = false;
      surface.name = room.label;
      roomMeshes.set(surface, room);
    });

    const fixtures = new THREE.Group();
    fixtures.name = "Walls and fixtures";
    level.add(fixtures);
    for (const volume of layer.volumes) {
      if (options.omitVolume?.(volume)) continue;
      const { box: bounds, height, palette, z, taper } = volume;
      box(fixtures, bounds, height / layer.scale, palette?.[0] ?? "#e3c9aa", (z ?? 0) / layer.scale, taper);
    }
    options.decorate?.(index, level, fixtures, { mesh, box, cylinder, lamp });
    return level;
  });
  return { root, levels, lamps, roomMeshes };
}

export type FloorModel = ReturnType<typeof createFloorModel>;

export function roomAtRay({ root, levels, roomMeshes }: FloorModel, ray: THREE.Raycaster) {
  const visible = levels.filter((level) => level.visible);
  const [hit] = ray.intersectObjects(visible, true);
  if (!hit) return;
  const room = roomMeshes.get(hit.object);
  if (room) return room;

  // Project furniture straight down on its own level. Continuing the camera
  // ray could land in a neighboring room or on a lower floor.
  let level = hit.object;
  while (level.parent && level.parent !== root) level = level.parent;
  const down = new THREE.Raycaster(hit.point, new THREE.Vector3(0, -1, 0));
  const [floor] = down.intersectObjects(level.children.filter((child) => roomMeshes.has(child)), false);
  return floor ? roomMeshes.get(floor.object) : undefined;
}
