import R from '@dimforge/rapier3d-compat';
import * as T from 'three';
import { expect, test } from 'vitest';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { floorContacts } from '../src/world/floor-contacts.ts';
import { entranceFoot, rise, shaft } from '../src/config/game.ts';

const { levels } = house();
const trim = levels.map((level) => level.getObjectsByProperty('name', 'Architectural trim'));

test('balcony bays meet the plaster lintel with one surface on each side', () => {
  const level = levels[1];
  for (const x of [71, 219, 284]) {
    for (const side of [-1, 1]) {
      for (const y of [35.89, 35.91, 36.5]) {
        const origin = level.localToWorld(new T.Vector3(x, y, 84 + 4 * side));
        const ray = new T.Raycaster(origin, new T.Vector3(0, 0, -side), 0, 1.01);
        const hits = ray.intersectObject(level);
        expect(hits).toHaveLength(1);
        expect(hits[0].distance).toBeCloseTo(1);
      }
    }
  }
});

test('only the oak cap covers the bookshelf back and sides', () => {
  const shelf = levels[1].getObjectByName('Small bookshelf')!;
  for (const [x, z] of [
    [-4.9, 3],
    [-4.5, 3],
    [1, -15.4],
    [1, 15.4],
  ]) {
    const origin = shelf.localToWorld(new T.Vector3(x, 16, z));
    const ray = new T.Raycaster(origin, new T.Vector3(0, -1, 0));
    const [cap, support] = ray.intersectObject(shelf);
    expect(cap.distance).toBeCloseTo(0.4);
    expect(cap.object).toHaveProperty('material.name', 'wood:a87143');
    expect(support.distance).toBeCloseTo(1.4);
  }
  for (const x of [-4.9, 4.9]) {
    const origin = shelf.localToWorld(new T.Vector3(x, 16, 16.03));
    expect(new T.Raycaster(origin, new T.Vector3(0, -1, 0)).intersectObject(shelf)).toHaveLength(0);
  }
});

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

test('narrow stair boards meet capped wall skirting from foot to landing at every plan scale', () => {
  const [, head, wall, back] = shaft;
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  for (const [index, foot] of [entranceFoot, back, back].entries()) {
    const board = levels[index].getObjectByName('Maple skirt board')!;
    const bounds = new T.Box3().setFromObject(board);
    expect(bounds.max.x).toBeCloseTo(wall);
    expect(bounds.max.x - bounds.min.x).toBeLessThanOrEqual(2.5);
    const base = levels[index].position.y;
    for (const z of [foot - 0.01, (foot + head) / 2, head + 0.01]) {
      const y = base + (rise * (foot - z)) / (foot - head);
      ray.ray.origin.set(wall - 0.25, y + 3, z);
      const hits = ray.intersectObjects(trim[index]);
      const cap = hits[0];
      const body = hits.find((hit) => hit.object !== cap.object)!;
      expect(cap.point.y).toBeCloseTo(y + 1.95);
      expect(body.point.y).toBeCloseTo(y + 1.65);
      expect((cap.object as T.Mesh).material).toBe((board as T.Mesh).material);
      ray.ray.origin.x = wall - 0.51;
      expect(ray.intersectObject(board)[0].point.y).toBeCloseTo(y + 0.15);
    }
    for (const [floor, z] of [
      [index, foot + 0.01],
      [index + 1, head - 0.01],
    ]) {
      for (const x of [wall - 0.25, wall + 0.25, ...(floor === 3 ? [] : [290.49, 290.51])]) {
        const y = levels[floor].position.y;
        ray.ray.origin.set(x, y + 3, z);
        expect(ray.intersectObjects(trim[floor])[0].point.y).toBeCloseTo(y + 1.95);
      }
    }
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
