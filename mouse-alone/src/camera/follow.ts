import * as T from 'three';
import { inStairs } from '../world/route.ts';
import { game } from '../config/game.ts';
import type { physics } from '../world/physics.ts';

export class FollowCamera {
  private slope = 0;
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
    const pivot = mouse.position.clone();
    pivot.y += 0.68;
    // Look up the run when ascending, and over the treads behind the mouse when descending.
    const slope = inStairs(mouse.position) ? Math.cos(this.yaw) : 0;
    this.slope = T.MathUtils.damp(this.slope, slope, 12, elapsed);
    const pitch = T.MathUtils.clamp(this.pitch - 0.58 * this.slope, -0.43, 1.4);
    const direction = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - pitch, this.yaw);
    const distance = clearance(pivot, direction, this.distance);
    mouse.visible = distance > 1.3;
    camera.position.copy(pivot).addScaledVector(direction, distance);
    camera.lookAt(pivot);
  }
}
