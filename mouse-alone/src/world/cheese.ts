import * as T from 'three';
import { game } from '../config/game.ts';
import type { FollowCamera } from '../camera/follow.ts';
import type { physics } from './physics.ts';

export function mattressLanding(
  bedroom: boolean,
  grounded: boolean,
  position: T.Vector3,
  outlet: T.Vector3,
) {
  return (
    bedroom &&
    grounded &&
    Math.abs(position.y - game.radius - game.mattressTop) < 0.1 &&
    Math.hypot(position.x - outlet.x, position.z - outlet.z) < game.radius
  );
}

export function feast(body: ReturnType<typeof physics>, follow: FollowCamera, target: T.Group) {
  const { speed, biteDistance, chew, turn, tuck, rest, fade } = game.ending;
  const tuckStart = chew + turn;
  const bedtime = tuckStart + tuck;
  const fadeStart = bedtime + rest;
  const zoom = follow.distance;
  const goal = target.position.clone();
  let elapsed = 0;
  let eating = 0;
  let approach = 0;
  let turned = 0;
  const direction = new T.Vector3();
  function step(position: T.Vector3) {
    elapsed += game.step;
    const bite = !eating && goal.x - position.x <= biteDistance;
    if (bite || eating) eating += game.step;
    direction.x = eating ? 0 : speed / game.speed;
    position.copy(body.move(direction, false, false));

    approach = T.MathUtils.smootherstep(elapsed, 0.7, 2.2);
    const close = T.MathUtils.smootherstep(eating, 0, bedtime);
    turned = T.MathUtils.smootherstep(eating, chew, tuckStart);
    follow.yaw = T.MathUtils.lerp(-Math.PI / 2, 0.22, approach) - 0.9 * turned;
    follow.pitch = T.MathUtils.lerp(0.18, 0.26, approach);
    follow.distance = T.MathUtils.lerp(zoom, 5, approach) - 1.8 * close;
    const eaten = T.MathUtils.smoothstep(eating, 0, chew);
    target.scale.setScalar(1 - eaten);
    target.position.x = goal.x - 0.9 * eaten;
    target.position.y = goal.y + 0.5 * eaten;
    target.visible = eaten < 1;
    return {
      bite,
      chewing: Math.sin(Math.PI * eaten) * (0.5 + 0.5 * Math.cos(6 * Math.PI * eaten)),
      facing: -Math.PI / 2 - Math.PI * turned,
      tucked: T.MathUtils.smootherstep(eating, tuckStart, bedtime),
      settled: T.MathUtils.smoothstep(eating, tuckStart + tuck * 0.6, bedtime + 0.25),
    };
  }
  return {
    step,
    get opacity() {
      return 1 - T.MathUtils.smoothstep(eating, fadeStart, fadeStart + fade);
    },
    get night() {
      return T.MathUtils.smoothstep(eating, chew, bedtime + rest * 0.5);
    },
    focus(position: T.Vector3) {
      return new T.Vector3(
        0.75 * approach - 0.85 * turned,
        T.MathUtils.lerp(game.cameraLift, 0.2, approach),
        0,
      ).add(position);
    },
  };
}

export function cheese() {
  const root = new T.Group();
  root.position.set(...game.goal);
  root.rotation.y = Math.PI;
  const wedge = new T.Shape();
  wedge.moveTo(0, 1.6);
  wedge.lineTo(-1.3, -1);
  wedge.quadraticCurveTo(0, -1.5, 1.3, -1);
  wedge.closePath();
  const body = new T.Mesh(
    new T.ExtrudeGeometry(wedge, { depth: 1.35, bevelThickness: 0.06, bevelSize: 0.06 }),
    new T.MeshStandardMaterial({ color: 0xffbe28, emissive: 0xffa51e, emissiveIntensity: 0.45 }),
  );
  body.rotation.x = -Math.PI / 2;
  root.add(body);
  for (const [x, z, r] of [
    [0, -0.62, 0.18],
    [-0.55, 0.6, 0.31],
    [0.48, 0.32, 0.21],
  ]) {
    const hole = new T.Mesh(new T.CircleGeometry(r, 20), new T.MeshBasicMaterial({ color: 0xdd731a }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(x, 1.42, z);
    root.add(hole);
  }
  const glow = new T.PointLight(0xffbb29, 22, 10);
  glow.position.y = 2.7;
  root.add(glow);
  return root;
}
