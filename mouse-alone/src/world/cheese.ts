import * as T from 'three';
import { game } from '../config/game.ts';

export function cheesePickup(reachedBedroom: boolean, distance: number, taking: boolean) {
  if (!reachedBedroom || distance >= game.reach) return 'unavailable';
  return taking ? 'won' : 'ready';
}

export function cheese() {
  const root = new T.Group();
  root.position.set(...game.goal);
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
