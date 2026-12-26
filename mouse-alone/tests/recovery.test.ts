import R from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { game, rise } from '../src/config/game.ts';
import { createMouse } from '../src/player/mouse.ts';
import { cheese, feast, mattressLanding } from '../src/world/cheese.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { exits, outlets, pipeMaze } from '../src/world/pipes.ts';
import { roofWaypoint } from '../src/world/route.ts';
import { startRun } from '../src/world/run.ts';

test('falls and restarts clear both worlds, interrupted passages and the feast before another win', async () => {
  await R.init();
  const { root, levels } = house();
  const openings = outlets(levels);
  const home = physics(root);
  const pipes = pipeMaze();
  const mouse = createMouse();
  const target = cheese();
  const pos = mouse.root.position;
  const restart = () => startRun(home, pipes, openings, mouse.root, target);
  let run = restart();
  function recover() {
    run = restart();
    expect(run.passage.body).toBe(home);
    expect(run.passage.active).toBe(false);
    expect(run.passage.reachedBedroom).toBe(false);
    expect(run.passage.opacity).toBe(1);
    expect(run.follow).toMatchObject({ yaw: 0, pitch: 0.28, distance: game.cameraDistance });
    expect(mouse.root.rotation.y).toBe(0);
    expect(pos.toArray()).toEqual(game.spawn);
    expect(target.visible).toBe(true);
    expect(target.position.toArray()).toEqual(game.goal);
    expect(target.scale.toArray()).toEqual([1, 1, 1]);
    for (const body of [home, pipes.body]) {
      expect(body.fell).toBe(false);
      expect(body.motion).toMatchObject({ speed: 0, vertical: 0, placed: true });
    }
    for (let i = 0; i < 6; i++) pos.copy(home.move(new Vector3(), false, false));
    expect(home.motion.grounded).toBe(true);
    expect(pos.distanceTo(new Vector3(...game.spawn))).toBeLessThan(0.03);
  }
  function cross() {
    run.passage.enter();
    expect(run.passage.active).toBe(true);
    for (let i = 0; i < 120 && run.passage.active; i++) run.passage.step();
    expect(run.passage.active).toBe(false);
  }
  function climb() {
    for (let i = 0; i < 2400 && !openings.inside(pos); i++) {
      const direction = roofWaypoint(pos, levels[3]).point.sub(pos).setY(0);
      pos.copy(home.move(direction.normalize(), true, false));
    }
    cross();
    expect(run.passage.body).toBe(pipes.body);
  }
  try {
    for (const body of [home, pipes.body]) {
      if (body === pipes.body) climb();
      body.place(new Vector3(-100, -rise - 7, -100));
      for (let i = 0; i < 20 && !body.fell; i++) body.move(new Vector3(1, 0, 0), true, true);
      expect(run.passage.body.fell).toBe(true);
      recover();
    }
    climb();
    pos.set(-34, 0.55, -60);
    run.passage.enter();
    for (let i = 0; i < 16; i++) run.passage.step();
    expect(run.passage.reachedBedroom).toBe(true);
    expect(run.passage.opacity).toBeLessThan(0.1);
    recover();
    recover();
    for (const { id, x, z } of [...exits, exits[2]]) {
      climb();
      const move = (dx: number, dz: number) =>
        pos.copy(pipes.body.move(new Vector3(dx, 0, dz), true, false));
      for (let i = 0; i < 150 && pos.z > z; i++) move(0, -1);
      for (let i = 0; i < 90 && Math.abs(pos.x) < 33; i++) move(Math.sign(x), 0);
      cross();
      expect(run.passage.body).toBe(home);
      expect(
        mattressLanding(
          run.passage.reachedBedroom,
          home.motion.grounded,
          pos,
          openings.destinations.bedroom,
        ),
      ).toBe(id === 'bedroom');
      if (id === 'bedroom') {
        const ending = feast(home, run.follow, target);
        for (let i = 0; i < 10 / game.step && ending.opacity; i++) ending.step(pos);
        expect(ending.opacity).toBe(0);
        expect(target.visible).toBe(false);
      } else {
        expect(pos.x).toBeCloseTo(openings.destinations[id].x, 1);
        expect(pos.z).toBeCloseTo(openings.destinations[id].z, 1);
      }
      recover();
    }
  } finally {
    home.world.free();
    pipes.body.world.free();
  }
});
