import R from '@dimforge/rapier3d-compat';
import * as T from 'three';
import { game } from '../config/game.ts';

export function physics(level: T.Group) {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  world.timestep = game.step;
  const size = new T.Vector3(),
    center = new T.Vector3();
  level.traverse((part) => {
    if (!(part instanceof T.Mesh) || part instanceof T.InstancedMesh) return;
    const bounds = new T.Box3().setFromObject(part);
    // The oak finish sits slightly above the structural slab.
    if (part.parent === level && bounds.max.y === 0) bounds.max.y = 0.15;
    bounds.getSize(size);
    // Skip decorative trim, hanging details and the paper-thin floor finishes.
    if (bounds.min.y > 32 || Math.min(size.x, size.y, size.z) < 0.15) return;
    bounds.getCenter(center);
    world.createCollider(
      R.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setTranslation(
        center.x,
        center.y,
        center.z,
      ),
    );
  });
  const mouse = world.createCollider(R.ColliderDesc.ball(game.radius).setTranslation(...game.spawn));
  const controller = world.createCharacterController(0.025);
  controller.enableAutostep(0.42, 0.3, false);
  controller.enableSnapToGround(0.2);
  let vertical = 0;
  world.step();
  function move(direction: T.Vector3, fast: boolean, jump: boolean) {
    if (jump && controller.computedGrounded()) vertical = game.jump;
    vertical -= game.gravity * game.step;
    const delta = direction.clone().multiplyScalar(fast ? game.sprint : game.speed);
    delta.y = vertical;
    controller.computeColliderMovement(mouse, delta.multiplyScalar(game.step));
    const movement = controller.computedMovement();
    if (controller.computedGrounded() || (vertical > 0 && movement.y < delta.y - 0.01)) vertical = 0;
    const position = new T.Vector3().copy(mouse.translation()).add(movement);
    if (position.y < -8) {
      position.set(...game.spawn);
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
  return { move, clearance, world };
}
