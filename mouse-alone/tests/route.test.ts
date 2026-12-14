import { test, expect, beforeAll } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { game } from '../src/config/game.ts';

beforeAll(async () => {
  await R.init();
});

test('a jump rises above three plan units and lands back on the parquet', () => {
  const { move, world } = physics(house().active);
  const still = new Vector3();
  for (let i = 0; i < 30; i++) move(still, false, false);
  const ground = move(still, false, false).y;
  expect(ground).toBeCloseTo(game.radius + 0.15, 1);
  const heights = Array.from({ length: 60 }, (_, i) => move(still, false, i === 0).y);
  expect(Math.max(...heights)).toBeGreaterThan(ground + 3);
  expect(Math.abs(heights.at(-1)! - ground)).toBeLessThan(0.025); // Rapier contact offset
  world.free();
});

test('the furnished dining aisle connects spawn to the cheese and the kitchen counter blocks travel', () => {
  const { active } = house();
  const { move, world } = physics(active);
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
