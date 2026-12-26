import R from '@dimforge/rapier3d-compat';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { FollowCamera } from '../src/camera/follow.ts';
import { game, rise } from '../src/config/game.ts';
import { createMouse } from '../src/player/mouse.ts';
import { cheese, feast, mattressLanding } from '../src/world/cheese.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { outlets } from '../src/world/pipes.ts';

test('only ground contact on the mattress under the bedroom outlet qualifies', () => {
  const outlet = new Vector3(87, rise + 29, game.goal[2]);
  const landing = outlet.clone().setY(game.mattressTop + game.radius);
  expect(mattressLanding(false, true, landing, outlet)).toBe(false);
  expect(mattressLanding(true, false, landing, outlet)).toBe(false);
  expect(mattressLanding(true, true, landing, outlet)).toBe(true);
  expect(mattressLanding(true, true, landing.clone().setX(170), outlet)).toBe(false);
  expect(mattressLanding(true, true, landing.setY(rise + game.radius), outlet)).toBe(false);
});

test('the automatic walk climbs the blanket, bites once, rests and fades on play ticks', async () => {
  await R.init();
  const { root, levels, overview } = house();
  const outlet = outlets(levels).destinations.bedroom;
  const body = physics(root, outlet);
  try {
    let position = outlet.clone();
    for (let i = 0; i < 60 && !body.motion.grounded; i++) {
      position = body.move(new Vector3(), false, false);
    }
    expect(mattressLanding(true, body.motion.grounded, position, outlet)).toBe(true);
    const camera = new FollowCamera();
    const view = new PerspectiveCamera(58, 16 / 9);
    const { root: mouse, animate } = createMouse();
    mouse.rotation.y = -Math.PI / 2;
    const head = mouse.getObjectByName('head')!;
    const wedge = cheese();
    const ending = feast(body, camera, wedge);
    let bites = 0;
    let rested = false;
    let fading = false;
    let pulling = false;
    let asleepAtNight = false;
    let sleepingSeconds = 0;
    for (let i = 0; i < 10 / game.step && ending.opacity > 0; i++) {
      const pose = ending.step(position);
      const turn = pose.facing - mouse.rotation.y;
      expect(Math.abs(turn)).toBeLessThan(0.12);
      mouse.rotation.y = pose.facing;
      animate(game.step, body.motion, turn, false, pose);
      if (pose.tucked > 0 && pose.tucked < 1) {
        expect(wedge.visible).toBe(false);
        expect(ending.opacity).toBe(1);
        expect(ending.night).toBeGreaterThan(0);
        expect(ending.night).toBeLessThan(1);
        pulling = true;
      }
      if (ending.night === 1 && ending.opacity === 1) {
        expect(pulling).toBe(true);
        expect(pose.tucked).toBe(1);
        expect(pose.settled).toBe(1);
        asleepAtNight = true;
      }
      mouse.position.copy(position);
      camera.follow(view, mouse, body.clearance, game.step);
      view.lookAt(ending.focus(position));
      if (pose.bite) {
        bites++;
        expect(head.getWorldPosition(new Vector3()).x).toBeGreaterThan(position.x);
        expect(position.distanceTo(wedge.position)).toBeLessThan(2.2);
        expect(body.motion.grounded).toBe(true);
        wedge.updateMatrixWorld();
        const eye = position.clone().add(new Vector3(0.81, 0.29, 0.31));
        const ray = eye.sub(view.position);
        const distance = ray.length();
        expect(
          new Raycaster(view.position, ray.normalize(), 0, distance).intersectObject(wedge),
        ).toHaveLength(0);
      }
      if (pose.settled === 1 && ending.opacity === 1) {
        if (!rested) {
          mouse.updateMatrixWorld();
          view.updateMatrixWorld();
          const muzzle = mouse.getObjectByName('muzzle')!.getWorldPosition(new Vector3());
          const screen = muzzle.clone().project(view);
          expect(Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z))).toBeLessThan(1);
          const ray = new Raycaster(view.position, muzzle.clone().sub(view.position).normalize());
          ray.far = view.position.distanceTo(muzzle);
          expect(ray.intersectObject(mouse.getObjectByName('quilt')!)).toHaveLength(0);
        }
        rested = true;
        sleepingSeconds += game.step;
        const face = head.getWorldPosition(new Vector3());
        expect(face.x).toBeLessThan(position.x - 0.3);
        expect(view.position.x).toBeLessThan(face.x);
        expect(wedge.visible).toBe(false);
        expect(body.motion.speed).toBeLessThan(0.01);
      }
      if (!fading && ending.opacity < 1) {
        expect(asleepAtNight).toBe(true);
        expect(rested).toBe(true);
        const opacity = ending.opacity;
        overview(true);
        overview(false);
        expect(ending.opacity).toBe(opacity);
        expect(wedge.visible).toBe(false);
        fading = true;
      }
    }
    expect(bites).toBe(1);
    expect(sleepingSeconds).toBeGreaterThanOrEqual(3);
    expect(fading).toBe(true);
    expect(ending.opacity).toBe(0);
    expect(camera.distance).toBeLessThan(game.cameraDistance);
  } finally {
    body.world.free();
  }
});
