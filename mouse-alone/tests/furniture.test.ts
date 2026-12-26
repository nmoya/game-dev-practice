import R from '@dimforge/rapier3d-compat';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { beforeAll, expect, test } from 'vitest';
import { FollowCamera } from '../src/camera/follow.ts';
import { game } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';

beforeAll(async () => {
  await R.init();
});

test('the mouse can cross under the sofa, side table, dining table and bed', () => {
  const { root, levels } = house();
  const { move, place, world } = physics(root);
  try {
    for (const [floor, x, z, dx, dz] of [
      [1, 150, 477, 49, 0],
      [1, 161, 424.5, 22, 0],
      [1, 98, 284, 69, 0],
      [2, 120, 443, 0, 73],
    ]) {
      const start = levels[floor].localToWorld(new Vector3(x, 1.1, z));
      const end = levels[floor].localToWorld(new Vector3(x + dx, 0.65, z + dz));
      const direction = new Vector3(dx, 0, dz).normalize();
      place(start);
      let position = start;
      const steps = Math.round(start.distanceTo(end) / (game.speed * game.step));
      for (let i = 0; i < steps; i++) position = move(direction, false, false);
      expect(position.distanceTo(end), `from ${x}, ${z} to ${position.toArray()}`).toBeLessThan(0.6);
    }
  } finally {
    world.free();
  }
});

test('camera retracts at the frame, ignores underside trim and extends in the aisle', () => {
  const { root, levels } = house();
  const { clearance, world } = physics(root);
  const camera = new PerspectiveCamera();
  const mouse = new Group();
  const arm = new FollowCamera();
  arm.pitch = 1.2;
  try {
    for (const [floor, x, z, underside] of [
      [1, 175, 477, 3.55],
      [2, 120, 479.5, 5.05],
    ]) {
      const level = levels[floor];
      mouse.position.copy(level.localToWorld(new Vector3(x, 0.65, z)));
      arm.follow(camera, mouse, clearance, game.step);
      const frame = level.localToWorld(new Vector3(x, underside, z));
      expect(frame.y - camera.position.y).toBeCloseTo(0.2 * Math.sin(arm.pitch), 3);
      expect(mouse.visible).toBe(true);
    }
    mouse.position.set(144, 0.65, 397);
    arm.follow(camera, mouse, clearance, game.step);
    expect(camera.position.y).toBeCloseTo(0.65 + 0.68 + game.cameraDistance * Math.sin(arm.pitch));
  } finally {
    world.free();
  }
});
