import R from '@dimforge/rapier3d-compat';
import { BoxGeometry, Group, Mesh, Raycaster, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { game } from '../src/config/game.ts';
import { createMouse } from '../src/player/mouse.ts';
import { physics } from '../src/world/physics.ts';

const idle = { grounded: true, vertical: 0, speed: 0, placed: false };

test('the paws draw the quilt over the body, freeze on pause and uncover on restart', () => {
  const { root, animate } = createMouse();
  const quilt = root.getObjectByName('quilt')!;
  const paw = root.getObjectByName('front paw')!;
  const awake = paw.position.clone();
  expect(quilt.visible).toBe(false);
  animate(game.step, idle, 0, false, { chewing: 0, tucked: 0.55, settled: 0 });
  const halfway = quilt.position.clone();
  const grip = paw.position.clone();
  expect(quilt.visible).toBe(true);
  expect(grip.y).toBeGreaterThan(awake.y);
  animate(0);
  expect(quilt.position).toEqual(halfway);
  expect(paw.position).toEqual(grip);
  animate(game.step, idle, 0, false, { chewing: 0, tucked: 1, settled: 1 });
  expect(paw.position.z).toBeLessThan(grip.z);
  expect(quilt.position.z).toBeLessThan(halfway.z);
  root.updateMatrixWorld();
  const above = new Raycaster(new Vector3(0, 2, 0.25), new Vector3(0, -1, 0));
  expect(above.intersectObject(root)[0].object.parent).toBe(quilt);
  const camera = new Vector3(2.4, 1.5, -1.95);
  const face = root.getObjectByName('muzzle')!.getWorldPosition(new Vector3());
  const sight = new Raycaster(camera, face.clone().sub(camera).normalize(), 0, camera.distanceTo(face));
  expect(sight.intersectObject(quilt)).toHaveLength(0);
  animate(game.step, { ...idle, placed: true });
  expect(quilt.visible).toBe(false);
  expect(paw.position).toEqual(awake);
});

test('returning to play after a bite restores the muzzle and opens the eyes', () => {
  const { root, animate } = createMouse();
  const muzzle = root.getObjectByName('muzzle')!;
  const head = root.getObjectByName('head')!;
  const face = () => head.children.map((part) => [part.scale.y, part.position.y, part.visible]);
  animate(game.step);
  const awake = face();
  const height = muzzle.position.y;
  animate(game.step, idle, 0, false, { chewing: 1, settled: 1 });
  expect(muzzle.position.y).toBeLessThan(height);
  expect(face()).not.toEqual(awake);
  animate(game.step, { ...idle, placed: true });
  expect(face()).toEqual(awake);
});

test('the stride lengthens into a sprint and settles when a wall stops travel', async () => {
  await R.init();
  const floor = new Mesh(new BoxGeometry(10, 2, 200));
  floor.position.y = -1;
  const wall = new Mesh(new BoxGeometry(10, 10, 1));
  wall.position.z = -70;
  const body = physics(new Group().add(floor, wall), new Vector3(0, 0.51, 0));
  const mouse = createMouse();
  const paw = mouse.root.getObjectByName('hind paw')!;
  const forward = new Vector3(0, 0, -1);
  function stride(fast: boolean) {
    const samples = Array.from({ length: 60 }, () => {
      body.move(forward, fast, false);
      mouse.animate(game.step, body.motion);
      return paw.position.z;
    }).slice(30);
    return Math.max(...samples) - Math.min(...samples);
  }
  try {
    const walk = stride(false);
    expect(walk).toBeGreaterThan(0.2);
    expect(stride(true)).toBeGreaterThan(walk * 1.3);
    expect(stride(true)).toBeLessThan(0.01);
  } finally {
    body.world.free();
  }
});

test('takeoff tucks the paws, descent pitches forward and landing compression recovers', () => {
  const { root, animate } = createMouse();
  const body = root.getObjectByName('body')!;
  const paw = root.getObjectByName('front paw')!;
  const rest = paw.position.y;
  for (const sign of [1, -1]) {
    for (let i = 0; i < 10; i++)
      animate(game.step, { ...idle, grounded: false, vertical: sign * game.jump });
    expect(body.rotation.x * sign).toBeGreaterThan(0.1);
    expect(paw.position.y).toBeGreaterThan(rest + 0.1);
  }
  animate(game.step);
  expect(body.scale.y).toBeLessThan(0.9);
  for (let i = 0; i < 30; i++) animate(game.step);
  expect(body.scale.y).toBeGreaterThan(0.95);
  expect(paw.position.y).toBeCloseTo(rest);
});

test('turn lag freezes on pause, decays on resume and ignores outlet rotations', () => {
  const { root, animate } = createMouse();
  const tail = root.getObjectByName('tail')!;
  root.position.set(...game.spawn);
  root.rotation.y = 1;
  animate(game.step, idle, 0.45);
  expect(tail.rotation.y).toBeLessThan(-0.3);
  const pose = () => {
    root.updateMatrixWorld();
    const matrices: number[][] = [];
    root.traverse((part) => matrices.push(part.matrixWorld.toArray()));
    return matrices;
  };
  const paused = pose();
  animate(0, idle, Math.PI, true);
  expect(pose()).toEqual(paused);
  for (let i = 0; i < 30; i++) animate(game.step);
  expect(Math.abs(tail.rotation.y)).toBeLessThan(0.15);
  animate(game.step, { ...idle, grounded: false, vertical: -40 }, -0.45);
  animate(game.step, { ...idle, placed: true }, Math.PI);
  expect(Math.abs(tail.rotation.y)).toBeLessThan(0.15);
  expect(root.getObjectByName('body')!.scale.y).toBeGreaterThan(0.95);
  expect(root.position.toArray()).toEqual(game.spawn);
  expect(root.rotation.y).toBe(1);
});

test('nearby scent raises the head and pulses the muzzle even during a walk', () => {
  const { root, animate } = createMouse();
  const head = root.getObjectByName('head')!;
  const muzzle = root.getObjectByName('muzzle')!;
  const walk = { ...idle, speed: game.speed };
  for (let i = 0; i < 60; i++) animate(game.step, walk);
  const baseline = head.rotation.x;
  const samples = Array.from({ length: 60 }, () => {
    animate(game.step, walk, 0, true);
    return muzzle.position.z;
  });
  expect(head.rotation.x).toBeGreaterThan(baseline + 0.1);
  expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.04);
});
