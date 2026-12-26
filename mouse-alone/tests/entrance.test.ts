import { expect, test } from 'vitest';
import { Group, PerspectiveCamera, PointLight, Vector3 } from 'three';
import { Entrance } from '../src/camera/entrance.ts';
import { FollowCamera } from '../src/camera/follow.ts';
import { game } from '../src/config/game.ts';

function setup() {
  const entrance = new Entrance();
  const mouse = new Group();
  mouse.position.set(...game.spawn);
  const light = new PointLight();
  const camera = new PerspectiveCamera(58, 16 / 9, 0.04, 3000);
  const follow = new FollowCamera();
  function frame(seconds: number) {
    entrance.advance(seconds);
    camera.clearViewOffset();
    follow.follow(camera, mouse, (_, __, distance) => distance, 0);
    entrance.frame(camera, mouse, light);
    camera.updateMatrixWorld();
    return mouse.position.clone().project(camera);
  }
  return { entrance, frame, mouse, camera, light };
}

test('waiting and returning from an overview restore the same mouse-height portrait', () => {
  const { entrance, frame, camera, mouse } = setup();
  const portrait = frame(0);
  expect(portrait.x).toBeGreaterThan(0.3);
  expect(portrait.x).toBeLessThan(0.8);
  expect(camera.position.y - mouse.position.y).toBeLessThan(1);
  camera.position.set(800, 600, 900);
  camera.lookAt(177, 130, 320);
  for (let i = 0; i < 120; i++) expect(frame(0)).toEqual(portrait);
  expect(mouse.position.toArray()).toEqual(game.spawn);
  expect(entrance.settled).toBe(false);
});

test('the turn and camera settle by elapsed time and hand off to the follow pose without a cut', () => {
  const { entrance, frame, mouse, camera, light } = setup();
  const portrait = frame(0);
  const halfway = frame(game.introDuration / 2);
  const fast = setup();
  for (let i = 0; i < 60; i++) fast.frame(game.introDuration / 120);
  expect(fast.frame(0).distanceTo(halfway)).toBeLessThan(1e-10);
  expect(halfway.x).toBeGreaterThan(0);
  expect(halfway.x).toBeLessThan(portrait.x);
  expect(mouse.rotation.y).toBeGreaterThan(0);
  expect(entrance.settled).toBe(false);
  frame(game.introDuration / 2);
  expect(entrance.settled).toBe(true);
  expect(mouse.rotation.y).toBe(0);
  expect(light.intensity).toBe(0);
  const follow = new PerspectiveCamera(58, 16 / 9, 0.04, 3000);
  new FollowCamera().follow(follow, mouse, (_, __, distance) => distance, game.step);
  expect(camera.position).toEqual(follow.position);
  expect(camera.quaternion.angleTo(follow.quaternion)).toBeLessThan(1e-7);
  expect(camera.projectionMatrix).toEqual(follow.projectionMatrix);
  expect(mouse.position).toEqual(new Vector3(...game.spawn));
});
