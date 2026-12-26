import R from '@dimforge/rapier3d-compat';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { beforeAll, expect, test } from 'vitest';
import { FollowCamera, setGameplayProjection } from '../src/camera/follow.ts';
import { entranceFoot, game, rise, shaft, skirtX } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';
import { physics } from '../src/world/physics.ts';
import { pipeMaze } from '../src/world/pipes.ts';

beforeAll(async () => {
  await R.init();
});

function box(x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new Mesh(new BoxGeometry(w, h, d));
  mesh.position.set(x, y, z);
  return mesh;
}

const start = new Vector3(0, 0.51, 0);
const still = new Vector3();

test.each([-rise, 0, rise])('both directions on the board at Y=%s keep a smooth, clear view', (base) => {
  const body = physics(house().root);
  const foot = base < 0 ? entranceFoot : shaft[3];
  const bottom = base < 0 ? game.spawn[2] : foot + 8;
  const top = shaft[1] - 7;
  const grade = rise / (foot - shaft[1]);
  try {
    for (const sign of [-1, 1]) {
      const forward = new Vector3(0, 0, sign);
      const up = sign < 0;
      const end = up ? top : bottom;
      const positions = [30, 60, 144].map((fps) => {
        const follow = new FollowCamera();
        follow.yaw = up ? 0 : Math.PI;
        const camera = new PerspectiveCamera();
        setGameplayProjection(camera, 16 / 9);
        const mouse = new Group();
        mouse.position.set(skirtX, base + (up ? 0 : rise) + 0.65, up ? bottom : top);
        body.place(mouse.position);
        let ticks = 0;
        let previousZ = mouse.position.z;
        let cameraY = 0;
        for (let frame = 1; frame <= 4 * fps; frame++) {
          while (ticks < Math.floor(frame / (fps * game.step))) {
            const moving = sign * (end - mouse.position.z) > 0;
            mouse.position.copy(body.move(moving ? forward : still, true, false));
            ticks++;
          }
          follow.follow(camera, mouse, body.clearance, 1 / fps);
          camera.updateMatrixWorld();
          const { z } = mouse.position;
          if (z > shaft[1] + 16 && z < foot - 16) {
            const expected = grade * (previousZ - z);
            expect(Math.abs(camera.position.y - cameraY - expected)).toBeLessThan(0.16);
          }
          previousZ = z;
          cameraY = camera.position.y;
          const view = camera.position.clone().sub(mouse.position);
          const distance = view.length();
          expect(distance).toBeGreaterThan(1.8);
          expect(body.rayDistance(mouse.position, view.normalize(), distance)).toBeCloseTo(distance, 3);
          expect(body.clearance(mouse.position, view, distance, 0)).toBeCloseTo(distance, 3);
          expect(camera.position.x).toBeLessThan(shaft[2] - game.cameraRadius);
          expect(Math.abs(mouse.position.clone().project(camera).y)).toBeLessThan(0.6);
        }
        expect(mouse.position.y).toBeCloseTo(base + (up ? rise : 0) + 0.65, 1);
        expect(sign * (mouse.position.z - end)).toBeGreaterThanOrEqual(0);
        return mouse.position;
      });
      expect(positions[0]).toEqual(positions[1]);
      expect(positions[0]).toEqual(positions[2]);
    }
  } finally {
    body.world.free();
  }
});

test('sprint builds speed, reverses within a body length and brakes to rest', () => {
  const body = physics(new Group().add(box(0, -1, 0, 100, 2, 100)), start);
  try {
    const right = new Vector3(1, 0, 0);
    const left = right.clone().negate();
    const run = (direction: Vector3) => body.move(direction, true, false).x;
    const first = run(right);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(game.speed * game.step);
    const approach = Array.from({ length: 8 }, () => run(right));
    const turn = approach.at(-1)!;
    expect(turn - approach.at(-2)!).toBeCloseTo(game.sprint * game.step, 2);
    const reversal = Array.from({ length: 8 }, () => run(left));
    expect(reversal[0]).toBeGreaterThan(turn);
    expect(Math.max(...reversal) - turn).toBeLessThan(1);
    expect(reversal.at(-1)).toBeLessThan(turn - 1);
    const stop = Array.from({ length: 6 }, () => run(still));
    expect(stop.at(-1)).toBeCloseTo(stop[3], 3);
    run(right);
    body.place(start);
    expect(run(still)).toBeCloseTo(0);
  } finally {
    body.world.free();
  }
});

test('a late jump waits for contact, an early midair press expires and landing settles', () => {
  const body = physics(new Group().add(box(0, -1, 0, 100, 2, 100)), start);
  try {
    const ground = body.move(still, false, false).y;
    const heights = Array.from(
      { length: 65 },
      (_, i) => body.move(still, false, i === 0 || i === 24 || i === 38).y - ground,
    );
    expect(Math.max(...heights.slice(0, 24))).toBeGreaterThan(4);
    expect(Math.min(...heights.slice(24, 29))).toBeCloseTo(0, 1);
    expect(Math.max(...heights.slice(29))).toBeGreaterThan(4);
    expect(Math.max(...heights)).toBeLessThan(5);
    expect(Math.max(...heights.slice(55))).toBeCloseTo(0, 1);
  } finally {
    body.world.free();
  }
});

test('a grazing corner retracts immediately; recovery respects zoom, pause and elapsed time', () => {
  const body = physics(new Group().add(box(2, 2, 3.5, 4, 6, 1)), start);
  try {
    const results = [30, 60, 144].map((fps) => {
      const follow = new FollowCamera();
      const camera = new PerspectiveCamera();
      const mouse = new Group();
      follow.pitch = 0;
      follow.zoom(250);
      mouse.position.set(-1, 0.5, 0);
      const frame = (dt = 1 / fps) => {
        follow.follow(camera, mouse, body.clearance, dt);
        return camera.position.z;
      };
      expect(frame()).toBeCloseTo(11);
      mouse.position.x = -0.08;
      const blocked = frame();
      expect(blocked).toBeLessThan(3);
      expect(blocked).toBeGreaterThan(2.5);
      mouse.position.x = -1;
      expect(frame(0)).toBeCloseTo(blocked);
      let midway = 0;
      for (let i = 0; i < fps / 6; i++) midway = frame();
      expect(midway).toBeGreaterThan(blocked);
      expect(midway).toBeLessThan(10);
      for (let i = 0; i < fps; i++) frame();
      expect(camera.position.z).toBeCloseTo(11, 2);
      return midway;
    });
    expect(Math.max(...results) - Math.min(...results)).toBeLessThan(0.001);
  } finally {
    body.world.free();
  }
});

test('a low ceiling and two walls leave a visible side view', () => {
  const room = new Group().add(
    box(0, 2, 0, 10, 1, 10),
    box(1.1, 0, 0, 1, 4, 10),
    box(0, 0, 1.1, 10, 4, 1),
  );
  const body = physics(room, start);
  try {
    const mouse = new Group();
    mouse.position.copy(start);
    const camera = new PerspectiveCamera();
    new FollowCamera().follow(camera, mouse, body.clearance, game.step);
    expect(camera.position.x).toBeLessThan(-1.8);
    expect(camera.position.y).toBeLessThan(1.5);
    expect(mouse.visible).toBe(true);
  } finally {
    body.world.free();
  }
});

test('looking into a duct corner keeps the mouse in frame and the camera inside the shell', () => {
  const { body } = pipeMaze();
  try {
    const follow = new FollowCamera();
    const mouse = new Group();
    const camera = new PerspectiveCamera();
    setGameplayProjection(camera, 16 / 9);
    mouse.position.set(4.4, 0.51, 4.4);
    body.place(mouse.position);
    for (let i = 0; i < 120; i++) {
      follow.rotate(22, 0);
      follow.follow(camera, mouse, body.clearance, game.step);
      camera.updateMatrixWorld();
      const screen = mouse.position.clone().project(camera);
      expect(Math.abs(screen.y)).toBeLessThan(0.6);
      expect(camera.position.distanceTo(mouse.position)).toBeGreaterThan(1.8);
      expect(Math.abs(camera.position.x)).toBeLessThan(4.9);
      expect(camera.position.z).toBeLessThan(4.9);
      expect(mouse.visible).toBe(true);
    }
  } finally {
    body.world.free();
  }
});
