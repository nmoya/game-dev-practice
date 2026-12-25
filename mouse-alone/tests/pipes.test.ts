import R from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { beforeAll, expect, test } from 'vitest';
import { game } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { outlets, pipeExit, pipeMaze } from '../src/world/pipes.ts';
import { roofWaypoint, waypoint } from '../src/world/route.ts';

beforeAll(async () => {
  await R.init();
});

test('drop into the duct, walk both forks and reach three distinct outlets', () => {
  const { body, spawn } = pipeMaze();
  for (const [id, x, z] of [
    ['water', -30, -30],
    ['vent', 30, -60],
    ['bedroom', -30, -60],
  ] as const) {
    body.place(spawn);
    let p = spawn;
    for (let i = 0; i < 30; i++) p = body.move(new Vector3(), false, false);
    expect(p.y).toBeCloseTo(game.radius, 1);
    for (let i = 0; i < 180 && p.z > z; i++) {
      const previous = p;
      p = body.move(new Vector3(0, 0, -1), false, false);
      expect(p.z).toBeLessThan(previous.z);
      expect(pipeExit(p)).toBeUndefined();
    }
    for (let i = 0; i < 90 && !pipeExit(p); i++)
      p = body.move(new Vector3(Math.sign(x), 0, 0), false, false);
    expect(pipeExit(p)).toBe(id);
  }
  body.world.free();
});

test.each([false, true])(
  'roof guidance reaches the split sleeve from spawn and both bathroom outlets (sprint=%s)',
  (sprint) => {
    const { levels, root } = house();
    const { destinations, inside } = outlets(levels);
    const body = physics(root);
    for (const start of [new Vector3(...game.spawn), destinations.water, destinations.vent]) {
      body.place(start, start === destinations.water ? 32 : 0);
      let p = start;
      for (let i = 0; i < 2400 && !inside(p); i++) {
        const d = roofWaypoint(p, levels[3]).point.sub(p);
        d.y = 0;
        p = body.move(d.normalize(), sprint, false);
      }
      expect(
        inside(p),
        `from ${start.toArray()} stuck at ${p.toArray()} -> ${roofWaypoint(p, levels[3]).point.toArray()}`,
      ).toBe(true);
    }
    body.world.free();
  },
);

test('bedroom AC drops onto the bed within walking distance of the cheese', () => {
  const { levels, root } = house();
  const { destinations } = outlets(levels);
  const body = physics(root);
  let p = destinations.bedroom;
  body.place(p);
  for (let i = 0; i < 45; i++) p = body.move(new Vector3(), false, false);
  expect(p.y).toBeCloseTo(50 + 12.85 + game.radius, 1);
  for (let i = 0; i < 180; i++) {
    const d = waypoint(p).point.sub(p);
    d.y = 0;
    p = body.move(d.normalize(), false, false);
    if (p.distanceTo(new Vector3(...game.goal)) < game.reach) break;
  }
  expect(p.distanceTo(new Vector3(...game.goal)), p.toArray().join(',')).toBeLessThan(game.reach);
  body.world.free();
});

test('only crawling into a torn end triggers entry, not crossing the gap or jumping on top', () => {
  const { levels, root } = house();
  const { inside } = outlets(levels);
  const roof = levels[3];
  const body = physics(root);
  expect(inside(roof.localToWorld(new Vector3(299, 3, 12)))).toBe(false);
  for (const dx of [-1, 1]) {
    let p = roof.localToWorld(new Vector3(307, 0, 12));
    body.place(p);
    expect(inside(p)).toBe(false);
    for (let i = 0; i < 20 && !inside(p); i++) p = body.move(new Vector3(dx, 0, 0), false, false);
    expect(inside(p)).toBe(true);
  }
  body.world.free();
});
