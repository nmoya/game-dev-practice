import * as T from 'three';
import { game, rise, skirtX } from '../config/game.ts';
import type { outlets } from './pipes.ts';

type Openings = ReturnType<typeof outlets>;
const crumbs = new T.Vector3(skirtX, -rise, 467);
const cheese = new T.Vector3(...game.goal);
const scent = [
  new T.Vector3(224, 1, 311),
  new T.Vector3(199, rise + 1, 322),
  ...[0, rise].flatMap((y) => [
    new T.Vector3(258, y + 1, 354),
    new T.Vector3(243, y + 1, 440),
    new T.Vector3(skirtX, y + 1, 438),
  ]),
];

export function nearbyClue(p: T.Vector3, { destinations, draft, mouths }: Openings) {
  const near = (point: T.Vector3) => p.distanceToSquared(point) < game.sniffRange ** 2;
  if (near(crumbs)) return 'crumbs';
  if (near(cheese)) return 'cheese';
  const { bedroom, water, vent } = destinations;
  if (
    near(draft) ||
    (p.y > rise + 10 &&
      p.y <= bedroom.y &&
      Math.hypot(p.x - bedroom.x, p.z - bedroom.z) < game.sniffRange)
  )
    return 'draft';
  if (mouths.some(near)) return 'debris';
  if (scent.some(near)) return 'scent';
  if (
    p.distanceTo(water) < 18 ||
    (p.y >= 0 && p.y <= vent.y && Math.hypot(p.x - vent.x, p.z - vent.z) < 14)
  )
    return 'cold';
}

export function createClues({ draft, mouths, destinations }: Openings) {
  const root = new T.Group();
  const pose = new T.Object3D();
  function flecks(count: number, color: number, opacity = 1) {
    const mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(1),
      new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }),
      count,
    );
    mesh.frustumCulled = false;
    root.add(mesh);
    return (i: number) => {
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    };
  }
  const crumb = flecks(12, 0xffbd38);
  for (let i = 0; i < 12; i++) {
    const size = 0.08 + (i % 3) * 0.05;
    pose.position.copy(crumbs);
    pose.position.x += Math.sin(i * 4) * 2.4;
    pose.position.z += i * 0.48 - 2.5;
    pose.position.y += size * 0.8;
    pose.scale.set(size, size * 0.8, size * 1.3);
    pose.rotation.y = i;
    crumb(i);
  }

  const mote = flecks(scent.length * 9, 0xffce68, 0.68);
  const air = flecks(12, 0xfff3cf, 0.32);
  const throwDistance = destinations.bedroom.x - draft.x;
  const leaf = flecks(10, 0xbd6727);
  function update(seconds: number) {
    scent.forEach((point, index) => {
      for (let i = 0; i < 9; i++) {
        const t = (seconds * 0.28 + i / 9 + index * 0.37) % 1;
        const angle = t * 5 + i * 2;
        pose.position.copy(point);
        pose.position.x += 2 * Math.sin(angle);
        pose.position.z += 1.6 * Math.cos(angle);
        pose.position.y += 3.8 * t - 0.5;
        pose.rotation.set(0, angle, Math.cos(angle));
        pose.scale.set(0.08, 0.18, 0.08).multiplyScalar(Math.sin(Math.PI * t));
        mote(index * 9 + i);
      }
    });
    for (let i = 0; i < 12; i++) {
      const t = (seconds * 0.54 + i / 12) % 1;
      pose.position.copy(draft);
      pose.position.x += throwDistance * t;
      pose.position.y -= 15 * t * t;
      pose.position.z += 3 * Math.sin(i * 4 + t);
      pose.rotation.set(0, 0, -Math.atan2(30 * t, throwDistance));
      pose.scale.set(1.25, 0.08, 0.08).multiplyScalar(Math.sin(Math.PI * t));
      air(i);
    }
    for (let i = 0; i < 10; i++) {
      const t = (seconds * 0.35 + i / 10) % 1;
      const side = i % 2;
      pose.position.copy(mouths[side]);
      pose.position.x += (1 - 2 * side) * (1 - t) * (3 + Math.sin(i));
      pose.position.z += 14 * (1 - t * t);
      pose.position.y += 0.35 + 0.38 * Math.sin(i + t * 9) ** 2;
      pose.rotation.set(i + t * 8, i, t * 6);
      pose.scale.set(0.18, 0.035, 0.36).multiplyScalar(Math.min(1, t * 8, (1 - t) * 16));
      leaf(i);
    }
  }
  update(0);
  return { root, update };
}
