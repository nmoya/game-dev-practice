import R from '@dimforge/rapier3d-compat';
import * as T from 'three';
import { game, rise } from '../config/game.ts';

export function physics(root: T.Group, spawn = new T.Vector3(...game.spawn)) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  world.timestep = game.step;
  const size = new T.Vector3(),
    center = new T.Vector3();
  root.traverse((part) => {
    if (!(part instanceof T.Mesh) || part instanceof T.InstancedMesh || part.userData.decorative) return;
    if (part.userData.winder) {
      const vertices = part.geometry.attributes.position.clone().applyMatrix4(part.matrixWorld);
      world.createCollider(R.ColliderDesc.convexHull(vertices.array)!);
      return;
    }
    const bounds = new T.Box3().setFromObject(part);
    // The oak finish sits slightly above the structural slab.
    if (
      part.parent?.parent === root &&
      part.position.y < 0 &&
      Math.abs(bounds.max.y - part.parent.position.y) < 0.001
    )
      bounds.max.y += 0.15;
    bounds.getSize(size);
    // Skip decorative trim and the paper-thin floor finishes.
    if (Math.min(size.x, size.y, size.z) < 0.15) return;
    bounds.getCenter(center);
    world.createCollider(
      R.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setTranslation(
        center.x,
        center.y,
        center.z,
      ),
    );
  });
  const mouse = world.createCollider(
    R.ColliderDesc.ball(game.radius).setTranslation(spawn.x, spawn.y, spawn.z),
  );
  const controller = world.createCharacterController(0.025);
  // Clear a 1.56-unit riser, but require enough tread depth to support the mouse.
  controller.enableAutostep(game.stepHeight, game.treadDepth, false);
  controller.enableSnapToGround(game.stepHeight);
  const velocity = new T.Vector3();
  let grounded = false;
  let buffered = 0;
  let vertical = 0;
  let fell = false;
  let motion = { speed: 0, vertical, grounded, placed: false };
  world.step();
  function move(direction: T.Vector3, fast: boolean, jump: boolean) {
    fell = false;
    if (jump) buffered = game.jumpBuffer;
    if (grounded && buffered > 0) {
      vertical = game.jump;
      buffered = 0;
    }
    buffered = Math.max(0, buffered - game.step);
    vertical -= game.gravity * game.step;
    const target = direction
      .clone()
      .clampLength(0, 1)
      .multiplyScalar(fast ? game.sprint : game.speed);
    const change = target.sub(velocity);
    const rate = !direction.lengthSq()
      ? game.braking
      : change.dot(velocity) < 0
        ? game.turning
        : game.acceleration;
    velocity.add(change.clampLength(0, rate * game.step));
    const delta = velocity.clone();
    delta.y = vertical;
    controller.computeColliderMovement(mouse, delta.multiplyScalar(game.step));
    const movement = controller.computedMovement();
    grounded = controller.computedGrounded();
    if (grounded || (vertical > 0 && movement.y < delta.y - 0.01)) vertical = 0;
    motion = {
      speed: Math.hypot(movement.x, movement.z) / game.step,
      vertical,
      grounded,
      placed: false,
    };
    const position = new T.Vector3().copy(mouse.translation()).add(movement);
    if (position.y < -rise - 8) {
      place(spawn);
      fell = true;
      return spawn.clone();
    }
    mouse.setTranslation(position);
    world.step();
    return position;
  }
  function rayDistance(origin: T.Vector3, direction: T.Vector3, distance: number) {
    const hit = world.castRay(new R.Ray(origin, direction), distance, true, undefined, undefined, mouse);
    return hit?.timeOfImpact ?? distance;
  }
  const probe = new R.Ball(game.cameraRadius);
  const rotation = R.RotationOps.identity();
  function clearance(origin: T.Vector3, direction: T.Vector3, distance: number, margin = 0.2) {
    const hit = world.castShape(
      origin,
      rotation,
      direction,
      probe,
      0,
      distance,
      true,
      undefined,
      undefined,
      mouse,
    );
    if (!hit || !margin) return hit?.time_of_impact ?? distance;
    return Math.max(
      0,
      Math.min(hit.time_of_impact, rayDistance(origin, direction, distance + margin) - margin),
    );
  }
  function place(position: T.Vector3, upwardSpeed = 0) {
    fell = false;
    velocity.setScalar(0);
    grounded = false;
    buffered = 0;
    vertical = upwardSpeed;
    motion = { speed: 0, vertical, grounded, placed: true };
    mouse.setTranslation(position);
    world.step();
  }
  return {
    move,
    clearance,
    rayDistance,
    world,
    place,
    get fell() {
      return fell;
    },
    get motion() {
      return motion;
    },
  };
}
