import * as T from 'three';
import { game } from '../config/game.ts';
import type { physics } from '../world/physics.ts';

export class FollowCamera {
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
  ) {
    const pivot = mouse.position.clone();
    pivot.y += 0.68;
    const direction = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - this.pitch, this.yaw);
    const distance = clearance(pivot, direction, this.distance);
    mouse.visible = distance > 1.3;
    camera.position.copy(pivot).addScaledVector(direction, distance);
    camera.lookAt(pivot);
  }
}
