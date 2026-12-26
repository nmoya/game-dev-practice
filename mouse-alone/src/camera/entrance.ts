import * as T from 'three';
import { game } from '../config/game.ts';

const portrait = new T.Vector3(-1.45, 0.45, 3.45);
const orientation = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().lookAt(portrait, new T.Vector3(), new T.Vector3(0, 1, 0)),
);

export class Entrance {
  private time = 0;

  get settled() {
    return this.time >= game.introDuration;
  }

  advance(seconds: number) {
    this.time += seconds;
  }

  frame(camera: T.PerspectiveCamera, mouse: T.Group, light: T.PointLight) {
    const weight = 1 - T.MathUtils.smoothstep(this.time, 0, game.introDuration);
    mouse.rotation.y = 2.05 * weight;
    light.intensity = 22 * weight;
    camera.position.lerp(portrait.clone().add(mouse.position), weight);
    camera.quaternion.slerp(orientation, weight);
    const width = camera.aspect;
    camera.setViewOffset(width, 1, -width * 0.235 * weight, -0.14 * weight, width, 1);
  }
}
