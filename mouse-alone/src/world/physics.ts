import R from '@dimforge/rapier3d-compat';
import * as T from 'three';
import { atBedFoot, game, rise } from '../config/game.ts';

export function physics(root: T.Group, spawn = new T.Vector3(...game.spawn)) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  world.timestep = game.step;
  const size = new T.Vector3(),
    center = new T.Vector3();
  root.traverse((part) => {
    if (!(part instanceof T.Mesh) || part instanceof T.InstancedMesh) return;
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
  controller.enableAutostep(1.85, 0.6, false);
  controller.enableSnapToGround(1.7);
  let vertical = 0;
  world.step();
  function move(direction: T.Vector3, fast: boolean, jump: boolean) {
    if (jump && controller.computedGrounded())
      vertical = atBedFoot(mouse.translation()) ? game.bedJump : game.jump;
    vertical -= game.gravity * game.step;
    const delta = direction.clone().multiplyScalar(fast ? game.sprint : game.speed);
    delta.y = vertical;
    controller.computeColliderMovement(mouse, delta.multiplyScalar(game.step));
    const movement = controller.computedMovement();
    if (controller.computedGrounded() || (vertical > 0 && movement.y < delta.y - 0.01)) vertical = 0;
    const position = new T.Vector3().copy(mouse.translation()).add(movement);
    if (position.y < -rise - 8) {
      position.copy(spawn);
      vertical = 0;
    }
    mouse.setTranslation(position);
    world.step();
    return position;
  }
  function clearance(origin: T.Vector3, direction: T.Vector3, distance: number) {
    const hit = world.castRay(new R.Ray(origin, direction), distance, true, undefined, undefined, mouse);
    return hit ? Math.max(0.1, hit.timeOfImpact - 0.2) : distance;
  }
  function place(position: T.Vector3, upwardSpeed = 0) {
    vertical = upwardSpeed;
    mouse.setTranslation(position);
    world.step();
  }
  return { move, clearance, world, place };
}
