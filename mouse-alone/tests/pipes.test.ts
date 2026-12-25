import R from '@dimforge/rapier3d-compat';
import { Color, Raycaster, Vector3 } from 'three';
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

test('the bedroom vent shows amber light from the bed without the casing hiding it', () => {
  const { root, levels } = house();
  outlets(levels);
  root.updateMatrixWorld(true);
  const eye = levels[2].localToWorld(new Vector3(114, 14, 479.5));
  const vent = levels[2].localToWorld(new Vector3(74.32, 28.95, 479.5));
  const ray = new Raycaster(eye, vent.sub(eye).normalize());
  const [hit] = ray.intersectObject(root);
  expect(hit.object).toMatchObject({ material: { color: new Color(0xffb33e) } });
});

test('bedroom AC drops onto the bed within walking distance of the cheese', () => {
  const { levels, root } = house();
  const { destinations } = outlets(levels);
  const body = physics(root);
  let p = destinations.bedroom;
  body.place(p);
  for (let i = 0; i < 45; i++) p = body.move(new Vector3(), false, false);
  expect(p.y).toBeCloseTo(50 + 12.85 + game.radius, 1);
  for (let i = 0; i < 180; i++) {
    const d = waypoint(p, levels[3], true).point.sub(p);
    d.y = 0;
    p = body.move(d.normalize(), false, false);
    if (p.distanceTo(new Vector3(...game.goal)) < game.reach) break;
  }
  expect(p.distanceTo(new Vector3(...game.goal)), p.toArray().join(',')).toBeLessThan(game.reach);
  body.world.free();
});

test('the crawl prompt leads through the gap and points into either reachable end', () => {
  const { levels } = house();
  const { inside } = outlets(levels);
  const roof = levels[3];
  const guide = (x: number, y: number, z: number) =>
    roofWaypoint(roof.localToWorld(new Vector3(x, y, z)), roof);
  expect(guide(307, 0, 28).name).toBe('Broken AC pipe');
  expect(guide(307, 3, 12).name).toBe('Broken AC pipe');
  const approach = guide(306, 0, 17);
  expect(approach.name).toBe('Crawl into either end');
  expect(inside(approach.point)).toBe(false);
  for (const side of [-1, 1]) {
    const hint = guide(307 + side, 0, 12);
    expect(hint.name).toBe(approach.name);
    expect(inside(hint.point)).toBe(true);
    expect(Math.sign(hint.point.x - approach.point.x)).toBe(side);
  }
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
