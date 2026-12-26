import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { game } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';
import { houseMotion } from '../src/world/house-motion.ts';
import { physics } from '../src/world/physics.ts';
import R from '@dimforge/rapier3d-compat';

const { root, levels } = house();

test.each([
  { floor: 1, names: ['TV remote', 'Sunrise art magazine', 'Sunset art magazine'] },
  { floor: 2, names: ['Cardboard parcel', 'Catnip fish'] },
  { floor: 3, names: ['Off duty lifeguard', 'Hot dog queue'] },
])(
  'floor $floor discoveries sit on the finish and leave camera clearance intact',
  ({ floor, names }) => {
    const level = levels[floor];
    const furnishings = level.getObjectByName('Furnishings')!;
    for (const name of names) {
      const prop = furnishings.getObjectByName(name)!;
      expect(prop.userData.decorative).toBe(true);
      const bounds = new Box3().setFromObject(prop, true);
      const center = bounds.getCenter(new Vector3());
      for (const x of [bounds.min.x, center.x, bounds.max.x]) {
        for (const z of [bounds.min.z, center.z, bounds.max.z]) {
          const ray = new Raycaster(new Vector3(x, bounds.max.y + 1, z), new Vector3(0, -1, 0));
          const support = ray.intersectObject(level).find((hit) => hit.object !== prop);
          expect(support?.point.y, name).toBeCloseTo(bounds.min.y, 4);
        }
      }
    }
  },
);

test('the remote and scattered magazines stay low and do not overlap', () => {
  const occupied: Box3[] = [];
  for (const name of ['TV remote', 'Sunrise art magazine', 'Sunset art magazine']) {
    const bounds = new Box3().setFromObject(levels[1].getObjectByName(name)!, true);
    expect(bounds.getSize(new Vector3()).y).toBeLessThan(0.6);
    for (const other of occupied) expect(bounds.intersectsBox(other)).toBe(false);
    occupied.push(bounds);
  }
});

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

test('house motion stays anchored, samples play time without drift and leaves clearance fixed', async () => {
  await R.init();
  const { root, levels } = house();
  const body = physics(root);
  const animate = houseMotion(levels);
  const cats = root.getObjectsByProperty('name', 'White cat');
  expect(cats).toHaveLength(2);
  const flank = cats[0].getObjectByName('Sleeping flank')!;
  const tail = cats[0].getObjectByName('Curled tail')!;
  const base = tail.localToWorld(tail.pivot!.clone());
  const origin = flank.getWorldPosition(new Vector3()).add(new Vector3(-1, 4, 0));
  const clearance = () => body.clearance(origin, new Vector3(0, -1, 0), 6);
  const rest = clearance();
  expect(rest).toBeGreaterThan(0);
  expect(rest).toBeLessThan(4);
  const crown = levels[3].getObjectByName('Arching leaves')!;
  const soil = crown.getWorldPosition(new Vector3());
  const indoor = levels[1].getObjectByName('Arching leaves')!;
  const pose = () => [flank.scale.y, flank.position.y, tail.rotation.x, crown.rotation.x];
  const height = flank.scale.y;
  const bottom = flank.position.y - height;
  animate(8.5);
  const peak = pose();
  expect(flank.scale.y).toBeGreaterThan(height);
  expect(flank.position.y - flank.scale.y).toBeCloseTo(bottom);
  expect(tail.rotation.x).toBeLessThan(0);
  expect(tail.localToWorld(tail.pivot!.clone()).distanceTo(base)).toBeCloseTo(0);
  expect(crown.rotation.x).not.toBe(0);
  expect(crown.getWorldPosition(new Vector3())).toEqual(soil);
  expect(indoor.rotation.x).toBe(0);
  expect(clearance()).toBe(rest);
  animate(0);
  expect(tail.rotation.x).toBe(0);
  for (let frame = 1; frame <= 510; frame++) animate(frame / 60);
  expect(pose()).toEqual(peak);
  animate(8.5);
  expect(pose()).toEqual(peak);
  body.world.free();
});
