import R from '@dimforge/rapier3d-compat';
import * as T from 'three';
import { expect, test } from 'vitest';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { floorContacts } from '../src/world/floor-contacts.ts';
import { shaft } from '../src/config/game.ts';

const { levels } = house();
const trim = levels.map((level) => level.getObjectsByProperty('name', 'Architectural trim'));

function surface(floor: number, x: number, z: number, height = 4) {
  const level = levels[floor];
  const start = level.localToWorld(new T.Vector3(x, height, z));
  const ray = new T.Raycaster(start, new T.Vector3(0, -1, 0));
  const [hit] = ray.intersectObjects(trim[floor]);
  return hit && level.worldToLocal(hit.point).y;
}

test('skirting meets at corners and stops at both sides of the mouse doorway', () => {
  for (const [x, z] of [
    [56.5, 311.9],
    [56.5, 312.1],
    [57.1, 312.1],
  ]) {
    expect(surface(0, x, z) * levels[0].scale.y).toBeCloseTo(1.95);
  }
  for (const x of [214, 245]) expect(surface(2, x, 400.75)).toBeCloseTo(1.95);
  for (const x of [228, 229.5, 231]) {
    expect(surface(2, x, 400.75)).toBeUndefined();
    expect(surface(2, x, 404)).toBeGreaterThan(0.15);
    expect(surface(2, x, 404)).toBeLessThan(0.25);
  }
});

test('window ledges sit below the glass and clear existing sill faces', () => {
  for (const [floor, x, z, sill] of [
    [1, 247, 567, 13],
    [2, 179, 575, 20],
    [2, 122, 36, 7],
  ]) {
    const top = surface(floor, x, z, sill + 20);
    expect(top).toBeGreaterThan(sill);
    expect(top).toBeLessThan(sill + 0.1);
  }
});

test('the nosing follows the world-space stair cutout at each plan scale', () => {
  for (const floor of [1, 2, 3]) {
    const level = levels[floor];
    const point = level.worldToLocal(new T.Vector3(shaft[0], level.position.y, shaft[1]));
    expect(surface(floor, point.x + 5, point.z - 0.5)).toBeGreaterThan(0.15);
    expect(surface(floor, point.x + 5, point.z + 0.5)).toBeUndefined();
  }
});

test('batched trim contributes neither camera and movement colliders nor room-sized contact shadows', async () => {
  await R.init();
  const root = new T.Group();
  for (const parts of trim) {
    const level = new T.Group();
    level.add(...parts.map((part) => part.clone()));
    root.add(level);
  }
  const { world, clearance } = physics(root);
  try {
    expect(world.colliders.len()).toBe(1);
    expect(clearance(new T.Vector3(229, 1, 398), new T.Vector3(0, 0, 1), 12)).toBe(12);
    expect(floorContacts(root.children as T.Group[]).texture.image.data?.some(Boolean)).toBe(false);
  } finally {
    world.free();
  }
});
