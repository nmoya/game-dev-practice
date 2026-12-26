import * as T from 'three';
import { inStairs } from '../world/route.ts';
import { game } from '../config/game.ts';
import type { physics } from '../world/physics.ts';

export function setGameplayProjection(camera: T.PerspectiveCamera, aspect: number) {
  camera.aspect = aspect;
  camera.fov = 58;
  const halfHeight = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
  camera.near = game.cameraRadius / Math.hypot(1, halfHeight, halfHeight * aspect);
  camera.far = 3000;
  camera.updateProjectionMatrix();
}

export class FollowCamera {
  private slope = 0;
  private last = new T.Vector3(Infinity, 0, 0);
  private height = 0;
  private arm = game.cameraDistance;
  yaw = 0;
  pitch = 0.28;
  distance = game.cameraDistance;
  rotate(dx: number, dy: number) {
    this.yaw -= dx * game.sensitivity;
    this.pitch = T.MathUtils.clamp(this.pitch + dy * game.sensitivity, -0.08, 1.35);
  }
  zoom(delta: number) {
    this.distance = T.MathUtils.clamp(this.distance + delta * 0.012, 3, 24);
  }
  follow(
    camera: T.PerspectiveCamera,
    mouse: T.Group,
    clearance: ReturnType<typeof physics>['clearance'],
    elapsed: number,
  ) {
    const pos = mouse.position;
    const reset = this.last.distanceTo(pos) > game.sprint * 0.1 + game.stepHeight;
    this.last.copy(pos);
    const slope = inStairs(pos) ? Math.cos(this.yaw) : 0;
    this.slope = reset ? slope : T.MathUtils.damp(this.slope, slope, 12, elapsed);
    const height = pos.y + game.cameraLift;
    this.height = reset ? height : T.MathUtils.damp(this.height, height, game.cameraTracking, elapsed);
    const pivot = pos.clone();
    const lift = T.MathUtils.clamp(this.height - pos.y, 0, 1.4);
    pivot.y += clearance(pos, new T.Vector3(0, 1, 0), lift);
    const pitch = T.MathUtils.clamp(this.pitch - 0.58 * this.slope, -0.43, 1.4);
    const direction = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - pitch, this.yaw);
    const limit = clearance(pivot, direction, this.distance);
    this.arm = reset
      ? limit
      : Math.min(limit, T.MathUtils.damp(this.arm, limit, game.cameraRecovery, elapsed));
    const target = pivot.clone().sub(pos).addScaledVector(direction, this.arm);
    const constrain = (offset: T.Vector3) => {
      const length = offset.length();
      offset.normalize();
      return offset.multiplyScalar(clearance(pos, offset, length, 0));
    };
    constrain(target);
    if (target.length() < game.cameraClose) {
      const raised = target.clone();
      raised.y = Math.sqrt(game.cameraClose ** 2 - target.x ** 2 - target.z ** 2);
      if (constrain(raised).length() > target.length()) target.copy(raised);
    }
    if (target.length() < 1.8) {
      for (const angle of [0, -Math.PI / 2, Math.PI / 2, Math.PI]) {
        const option = new T.Vector3().setFromSphericalCoords(
          game.cameraClose,
          Math.PI / 2,
          this.yaw + angle,
        );
        if (constrain(option).length() > target.length()) target.copy(option);
        if (target.length() >= 1.8) break;
      }
    }
    camera.position.copy(pos).add(target);
    pivot.y = Math.min(pivot.y, pos.y + target.length() * 0.2);
    camera.lookAt(pivot);
  }
}
