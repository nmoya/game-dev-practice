import { Box3, Mesh, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { game } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';

const { root, levels } = house();

test('reading props rest separately within the oak top and cannot block the camera', () => {
  const table = root.getObjectByName('Square oak side table')!;
  const top = new Box3().setFromObject(table.getObjectByName('Oak tabletop')!, true);
  const [book, mug] = ['Linen notebook', 'Sage coffee mug'].map((name) => {
    const prop = table.getObjectByName(name)!;
    prop.traverse((part) => {
      if (part instanceof Mesh) expect(part.userData.decorative).toBe(true);
    });
    const bounds = new Box3().setFromObject(prop, true);
    expect(bounds.min.y).toBeCloseTo(top.max.y, 4);
    for (const axis of ['x', 'z'] as const) {
      expect(bounds.min[axis]).toBeGreaterThan(top.min[axis]);
      expect(bounds.max[axis]).toBeLessThan(top.max[axis]);
    }
    return bounds;
  });
  expect(book.intersectsBox(mug)).toBe(false);
});

test('foliage stays rooted and clear of both pipe mouths, the AC and the cheese', () => {
  const roof = levels[3];
  const cues = [
    ...[302, 312].map((x) => roof.localToWorld(new Vector3(x, 0, 12))),
    root.getObjectByName('Air conditioner above the bed')!.getWorldPosition(new Vector3()),
    new Vector3(...game.goal),
  ];
  for (const level of levels.slice(1)) {
    const crowns = level.getObjectsByProperty('name', 'Arching leaves');
    expect(crowns.length).toBeGreaterThan(0);
    for (const crown of crowns) {
      expect(crown.userData.decorative).toBe(true);
      const bounds = new Box3().setFromObject(crown, true);
      const soil = new Box3().setFromObject(crown.parent!.getObjectByName('Potting soil')!, true);
      expect(bounds.min.y).toBeGreaterThan(soil.min.y);
      expect(bounds.min.y).toBeLessThanOrEqual(soil.max.y);
      for (const point of cues) expect(bounds.distanceToPoint(point)).toBeGreaterThan(game.reach);
    }
  }
});
