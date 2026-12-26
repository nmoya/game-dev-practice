import { test, expect, beforeAll } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Mesh, Raycaster, Vector3 } from 'three';
import { surfaceMaterial } from '../src/world/domus/example-home/surface-materials.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { outlets, pipeExit, pipeMaze } from '../src/world/pipes.ts';
import { waypoint } from '../src/world/route.ts';
import { entranceFoot, game, rise, shaft, skirtX, skirtWidth } from '../src/config/game.ts';

const livingRoom = () => new Vector3(144, 0.9, 397);

beforeAll(async () => {
  await R.init();
});

test('the split AC sleeve admits the mouse from the roof', () => {
  const { root, levels } = house();
  const start = levels[3].localToWorld(new Vector3(307, 0, 12));
  const { move, world } = physics(root, start);
  let p = start;
  for (let i = 0; i < 21; i++) p = move(new Vector3(-1, 0, 0), false, false);
  const local = levels[3].worldToLocal(p);
  expect(local.x).toBeLessThan(300);
  expect(local.y).toBeLessThan(1);
  expect(local.y).toBeGreaterThan(-1);
  world.free();
});

test('jump up the scratching post via the desktop', () => {
  const { root, levels } = house();
  const office = levels[2];
  let p = office.localToWorld(new Vector3(155, 1, 85));
  const { move, world } = physics(root, p);
  for (let i = 0; i < 20; i++) p = move(new Vector3(), false, false);
  for (const [x, z, height] of [
    [161, 85, 4],
    [162, 80, 7.2],
    [168, 80, 10.4],
    [172, 84, 13.6],
    [172, 91, 17.1],
    [169, 86, 20.5],
    [163, 86, 23.7],
    [162, 80, 26.9],
    [169, 82, 30.1],
  ]) {
    const target = office.localToWorld(new Vector3(x, height + 0.65, z));
    for (let i = 0; i < 36; i++) {
      const direction = target.clone().sub(p);
      direction.y = 0;
      p = move(direction.clampLength(0, i < 5 ? 0 : 1), false, i === 0);
    }
    expect(p.distanceTo(target), `at ${p.toArray()} heading for ${target.toArray()}`).toBeLessThan(1);
  }
  world.free();
});

test('the mouse starts grounded on the entrance tiles and can walk straight up to floor 3', () => {
  const { move, world } = physics(house().root);
  const start = new Vector3(...game.spawn);
  const ground = move(new Vector3(), false, false);
  expect(ground.y).toBeCloseTo(-rise + game.radius + 0.15, 1);
  expect(ground.distanceTo(start)).toBeLessThan(0.03);
  const forward = new Vector3(0, 0, -1);
  let p = ground;
  for (let i = 0; i < 420 && p.z > 355; i++) p = move(forward, false, false);
  expect(p.distanceTo(new Vector3(skirtX, 0.65, 355))).toBeLessThan(1);
  world.free();
});

test('ordinary treads stop walking, sprinting and repeated jumps on every flight', () => {
  const body = physics(house().root);
  const forward = new Vector3(0, 0, -1);
  try {
    for (const y of [-rise, 0, rise]) {
      const foot = y < 0 ? entranceFoot : shaft[3];
      for (const x of [shaft[0] + 3, 272, shaft[2] - skirtWidth - 1]) {
        for (const [fast, jump] of [
          [false, false],
          [true, false],
          [true, true],
        ]) {
          body.place(new Vector3(x, y + 0.65, foot + 5));
          let p = body.move(new Vector3(), false, false);
          for (let i = 0; i < 240; i++) p = body.move(forward, fast, jump);
          expect(p.z).toBeGreaterThan(foot - 1);
          expect(p.y).toBeGreaterThan(y);
          expect(p.y).toBeLessThan(y + 7);
        }
      }
    }
  } finally {
    body.world.free();
  }
});

test.each([false, true])(
  'both sides of every skirt board support continuous travel (sprint=%s)',
  (fast) => {
    const { root, levels } = house();
    const body = physics(root);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    try {
      for (const [index, base] of [-rise, 0, rise].entries()) {
        const board = levels[index].getObjectByName('Maple skirt board')!;
        const foot = index === 0 ? entranceFoot : shaft[3];
        const grade = rise / (foot - shaft[1]);
        for (const sign of [-1, 1]) {
          const x = skirtX + (sign * skirtWidth) / 4;
          const up = sign < 0;
          const target = up ? shaft[1] - 4 : foot + 4;
          const direction = new Vector3(0, 0, sign);
          let p = new Vector3(x, base + (up ? 0 : rise) + 0.65, up ? foot + 4 : shaft[1] - 4);
          body.place(p);
          for (let i = 0; i < 360 && (target - p.z) * sign > 0; i++) {
            p = body.move(direction, fast, false);
            if (p.z <= shaft[1] || p.z >= foot) continue;
            ray.ray.origin.set(p.x, p.y + 2, p.z);
            const surface = ray.intersectObject(board)[0].point.y;
            expect(surface).toBeCloseTo(base + 0.15 + grade * (foot - p.z), 3);
            expect(Math.abs(p.y - surface - game.radius * Math.hypot(1, grade))).toBeLessThan(0.15);
            expect(body.motion.grounded).toBe(true);
          }
          expect((p.z - target) * sign).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeCloseTo(base + (up ? rise : 0) + 0.65, 1);
        }
      }
    } finally {
      body.world.free();
    }
  },
);

test('the open-side handrails climb with the treads and leave the turn clear', () => {
  const { levels } = house();
  const [left, front, right, foot] = shaft;
  for (const index of [1, 2]) {
    const stairs = levels[index].getObjectByName('Oak staircase')!;
    const rail = stairs.getObjectByName('White stair handrail')!;
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const fraction of [0.05, 0.4, 0.75]) {
      const z = foot - fraction * (foot - front);
      ray.ray.origin.set(left + 1, (index + 1) * rise, z);
      const y = ray.intersectObject(rail)[0].point.y;
      ray.ray.origin.x = left + 3;
      const clearance = y - ray.intersectObject(stairs)[0].point.y;
      expect(clearance).toBeGreaterThan(18);
      expect(clearance).toBeLessThan(21);
      ray.ray.origin.x = right - 1;
      expect(ray.intersectObject(rail)).toHaveLength(0);
    }
    ray.ray.origin.set(left + 1, (index + 1) * rise, front + 5);
    expect(ray.intersectObject(rail)).toHaveLength(0);
  }
});

test('looking up across each flight reveals continuous wall plaster under steps, turn and skirt', () => {
  const { levels } = house();
  const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0));
  for (const [index, foot] of [entranceFoot, shaft[3], shaft[3]].entries()) {
    const stairs = levels[index].getObjectByName('Oak staircase')!;
    for (const x of [shaft[0] + 1, 267, 275, skirtX]) {
      for (const fraction of [0.08, 0.5, 0.82, 0.96]) {
        ray.ray.origin.set(x, (index - 1) * rise - 5, foot - fraction * (foot - shaft[1]));
        const hit = ray.intersectObject(stairs)[0];
        expect((hit.object as Mesh).material).toBe(surfaceMaterial('plaster', 0xe3c9aa));
        expect(hit.distance).toBeCloseTo(5 + fraction * rise - (3 * rise) / 32, 3);
      }
    }
    const side = new Raycaster(
      new Vector3(shaft[0] - 2, index * rise - 6, shaft[1] + (foot - shaft[1]) * 0.2),
      new Vector3(1, 0, 0),
    );
    const infill = side.intersectObject(stairs)[0];
    expect(infill.distance).toBeCloseTo(2);
    expect((infill.object as Mesh).material).toBe(surfaceMaterial('plaster', 0xe3c9aa));
  }
});

test('the inner treads rise toward the hall and meet each floor finish flush', () => {
  const { levels } = house();
  for (const [index, name] of ['Hallway', 'Landing', 'Roof stairs'].entries()) {
    const stairs = levels[index].getObjectByName('Oak staircase')!;
    const floor = levels[index + 1].getObjectByName(name)!;
    const ray = new Raycaster(new Vector3(256.5, index * rise + 2, 370), new Vector3(0, -1, 0));
    const exit = ray.intersectObject(stairs)[0].point.y;
    ray.ray.origin.x = 255.5;
    expect(exit).toBeCloseTo(ray.intersectObject(floor)[0].point.y, 4);
    ray.ray.origin.x = 267;
    expect(ray.intersectObject(stairs)[0].point.y).toBeLessThan(exit - 1);
  }
});

test.each([false, true])(
  'the guide follows each board and turns left on the landing without jumping (sprint=%s)',
  (sprint) => {
    const { root, levels } = house();
    const { move, world } = physics(root);
    let p = new Vector3(...game.spawn);
    try {
      for (const height of [0, rise, 2 * rise]) {
        let crossedBoard = false;
        for (let i = 0; i < 1000; i++) {
          p = move(waypoint(p, levels[3], false).point.sub(p).normalize(), sprint, false);
          if (p.y > height - 40 && p.y < height - 5) {
            expect(Math.abs(p.x - skirtX)).toBeLessThan(skirtWidth / 2);
            crossedBoard = true;
          }
          if (p.x < 255 && p.z < 380 && p.y > height) break;
        }
        expect(crossedBoard, p.toArray().join(',')).toBe(true);
        expect(p.x).toBeLessThan(255);
        expect(p.z).toBeGreaterThan(345);
        expect(p.z).toBeLessThan(shaft[1]);
        expect(p.y).toBeCloseTo(height + 0.65, 1);
      }
    } finally {
      world.free();
    }
  },
);

test('a jump rises above three plan units and lands back on the parquet', () => {
  const { move, world } = physics(house().root, livingRoom());
  const still = new Vector3();
  for (let i = 0; i < 30; i++) move(still, false, false);
  const ground = move(still, false, false).y;
  expect(ground).toBeCloseTo(game.radius + 0.15, 1);
  const heights = Array.from({ length: 60 }, (_, i) => move(still, false, i === 0).y);
  expect(Math.max(...heights)).toBeGreaterThan(ground + 3);
  expect(Math.abs(heights.at(-1)! - ground)).toBeLessThan(0.025); // Rapier contact offset
  world.free();
});

test('the furnished dining aisle connects the living room to the kitchen and the kitchen counter blocks travel', () => {
  const { root } = house();
  let p = livingRoom();
  const { move, world } = physics(root, p);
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

test('the closed bedroom door stops the mouse beside the flap', () => {
  const { root, levels } = house();
  const start = levels[2].localToWorld(new Vector3(224, 1, 399));
  const { move, world } = physics(root, start);
  let p = start;
  for (let i = 0; i < 30; i++) p = move(new Vector3(0, 0, 1), false, false);
  const local = levels[2].worldToLocal(p);
  expect(local.z).toBeGreaterThan(402);
  expect(local.z).toBeLessThan(404);
  world.free();
});

test('walk all three flights and through the mouse door both ways to the foot of the bed', () => {
  let p = livingRoom();
  const { move, world } = physics(house().root, p);
  const waypoints = [
    [182, 374, 0],
    [230, 374, 0],
    [230, 355, 0],
    [skirtX, 355, 0],
    [skirtX, 472, -50],
    [skirtX, 355, 0],
    [230, 355, 0],
    [230, 444, 0],
    [skirtX, 444, 0],
    [skirtX, 355, 50],
    [230, 355, 50],
    [230, 444, 50],
    [skirtX, 444, 50],
    [skirtX, 355, 100],
    [230, 355, 100],
    [skirtX, 355, 100],
    [skirtX, 444, 50],
    [230, 444, 50],
    [230, 531, 50],
    [194, 531, 50],
    [166, 531, 50],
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

test('jumping toward the bed from its foot gives only a normal jump', () => {
  const { move, world } = physics(house().root, new Vector3(170, 51, game.goal[2]));
  const still = new Vector3();
  for (let i = 0; i < 30; i++) move(still, false, false);
  const ground = move(still, false, false).y;
  const forward = new Vector3(-1, 0, 0);
  const heights = Array.from({ length: 60 }, (_, i) => move(forward, true, i === 0).y);
  expect(Math.max(...heights) - ground).toBeGreaterThan(3);
  expect(Math.max(...heights) - ground).toBeLessThan(5);
  expect(heights.at(-1)).toBeCloseTo(ground, 1);
  world.free();
});

test.each([true, false])('following the HUD reaches the cheese via the pipes (sprint=%s)', (sprint) => {
  const { root, levels } = house();
  const { destinations, inside } = outlets(levels);
  const { move, place, world } = physics(root);
  let p = new Vector3(...game.spawn);
  for (let i = 0; i < 2400 && !inside(p); i++) {
    const d = waypoint(p, levels[3], false).point.sub(p);
    d.y = 0;
    p = move(d.normalize(), sprint, false);
  }
  expect(inside(p), p.toArray().join(',')).toBe(true);

  const pipes = pipeMaze();
  p = pipes.spawn;
  for (let i = 0; i < 360 && !pipeExit(p); i++) {
    const direction = p.z > -60 ? new Vector3(0, 0, -1) : new Vector3(-1, 0, 0);
    p = pipes.body.move(direction, sprint, false);
  }
  expect(pipeExit(p)).toBe('bedroom');
  pipes.body.world.free();

  p = destinations.bedroom;
  place(p);
  const cheese = new Vector3(...game.goal);
  for (let i = 0; i < 180 && p.distanceTo(cheese) > game.reach; i++) {
    const d = waypoint(p, levels[3], true).point.sub(p);
    d.y = 0;
    p = move(d.normalize(), sprint, false);
  }
  expect(p.distanceTo(cheese), p.toArray().join(',')).toBeLessThan(game.reach);
  p = new Vector3(166, 51, game.goal[2]);
  expect(waypoint(p, levels[3], true).name).toBe('Bedroom door');
  world.free();
});
