import { test, expect, beforeAll } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { waypoint } from '../src/world/route.ts';
import { game } from '../src/config/game.ts';

beforeAll(async () => {
  await R.init();
});

test('a jump rises above three plan units and lands back on the parquet', () => {
  const { move, world } = physics(house().root);
  const still = new Vector3();
  for (let i = 0; i < 30; i++) move(still, false, false);
  const ground = move(still, false, false).y;
  expect(ground).toBeCloseTo(game.radius + 0.15, 1);
  const heights = Array.from({ length: 60 }, (_, i) => move(still, false, i === 0).y);
  expect(Math.max(...heights)).toBeGreaterThan(ground + 3);
  expect(Math.abs(heights.at(-1)! - ground)).toBeLessThan(0.025); // Rapier contact offset
  world.free();
});

test('the furnished dining aisle connects spawn to the kitchen and the kitchen counter blocks travel', () => {
  const { root } = house();
  const { move, world } = physics(root);
  let p = new Vector3(...game.spawn);
  for (const [x, z] of [
    [181, 356],
    [181, 211],
    [248, 204],
  ]) {
    const target = new Vector3(x, 0, z);
    for (let i = 0; i < 500; i++) {
      const d = target.clone().sub(p);
      d.y = 0;
      if (d.length() < 1) break;
      p = move(d.normalize(), false, false);
    }
    expect(p.distanceTo(target), p.toArray().join(',')).toBeLessThan(2);
  }
  for (let i = 0; i < 120; i++) p = move(new Vector3(1, 0, 0), true, false);
  expect(p.x).toBeGreaterThan(255);
  expect(p.x).toBeLessThan(280);
  world.free();
});

test("the boiler room and Marilia's office share a full-height wall", () => {
  const { root, levels } = house();
  const { world } = physics(root);
  const upper = levels[2];
  for (const x of [251, 270, 289]) {
    for (const y of [game.radius + 0.15, 44]) {
      for (const [z, direction] of [
        [240, 1],
        [248.5, -1],
      ]) {
        const origin = upper.localToWorld(new Vector3(x, y, z));
        const ray = new R.Ray(origin, new Vector3(0, 0, direction));
        const hit = world.castRay(ray, 2, true);
        const face = direction === 1 ? 241 : 248;
        expect(hit?.timeOfImpact).toBeCloseTo(Math.abs(face - z) * upper.scale.z);
      }
    }
  }
  world.free();
});

test('walk all three flights up and down and climb onto the bed without jumping', () => {
  const { move, world } = physics(house().root);
  let p = new Vector3(...game.spawn);
  const waypoints = [
    [182, 374, 0],
    [230, 374, 0],
    [230, 355, 0],
    [272, 355, 0],
    [272, 444, -50],
    [272, 355, 0],
    [230, 355, 0],
    [230, 444, 0],
    [272, 444, 0],
    [272, 355, 50],
    [230, 355, 50],
    [230, 444, 50],
    [272, 444, 50],
    [272, 355, 100],
    [230, 355, 100],
    [272, 355, 100],
    [272, 444, 50],
    [230, 444, 50],
    [230, 531, 50],
    [194, 531, 50],
    [125, 531, 64.5],
  ];
  for (const [x, z, y] of [...waypoints, ...waypoints.slice(0, -1).reverse()]) {
    const target = new Vector3(x, y + 0.65, z);
    for (let i = 0; i < 600; i++) {
      const d = target.clone().sub(p);
      d.y = 0;
      if (d.length() < 0.5) break;
      p = move(d.normalize(), false, false);
    }
    expect(p.distanceTo(target), `at ${p.toArray()} heading for ${target.toArray()}`).toBeLessThan(1.2);
  }
  world.free();
});

test.each([true, false])('following the HUD reaches the cheese (sprint=%s)', (sprint) => {
  const { move, world } = physics(house().root);
  let p = new Vector3(...game.spawn);
  const cheese = new Vector3(...game.goal);
  for (let i = 0; i < 1800 && p.distanceTo(cheese) > game.reach; i++) {
    const d = waypoint(p).point.sub(p);
    d.y = 0;
    p = move(d.normalize(), sprint, false);
  }
  expect(p.distanceTo(cheese), p.toArray().join(',')).toBeLessThan(game.reach);
  world.free();
});
