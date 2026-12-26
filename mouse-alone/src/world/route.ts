import { Vector3, type Group } from 'three';
import { entranceFoot, game, rise, shaft, skirtX } from '../config/game.ts';

export function inStairs({ x, y, z }: Vector3) {
  const foot = y < 0 ? entranceFoot : shaft[3];
  return x >= shaft[0] && x <= shaft[2] && z >= shaft[1] && z <= foot;
}

export function roofWaypoint(pos: Vector3, roof: Group) {
  const { x, y, z } = pos;
  const guide = (name: string, x: number, z: number) => ({ name, point: new Vector3(x, y, z) });
  const climb = () => guide('Climb the skirt board', skirtX, shaft[1] - 7);
  if (inStairs(pos)) return climb();
  if (y > rise * 1.7) {
    const local = roof.worldToLocal(pos.clone());
    const deck = (x: number, z: number, name = 'Broken AC pipe') => ({
      name,
      point: roof.localToWorld(new Vector3(x, local.y, z)),
    });
    if (Math.abs(local.y) < 1.5 && Math.hypot(local.x - 307, local.z - 12) < 9) {
      const aligned = Math.abs(local.z - 12) < 1.45;
      return deck(aligned ? (local.x > 307 ? 315 : 298) : 307, 12, 'Crawl into either end');
    }
    if (local.z > 280 && local.x > 250) return deck(245, 301);
    if (local.z > 160) return deck(250, 148);
    if (Math.abs(local.x - 307) > 1 && local.z > 14) return deck(307, 28);
    if (local.z > 12.5) return deck(307, 12);
    return deck(298, 12);
  }
  if (z > 282 && z < 316 && x > 210 && x < 291 && y < rise) {
    if (x > 230) return guide('Bathroom door', 224, 302);
    return guide('Hallway', 224, 336);
  }
  if (y < -rise / 2) {
    if (Math.abs(x - skirtX) > 1) return guide('Stair landing', skirtX, game.spawn[2]);
    return climb();
  }
  if (y < rise / 2) {
    if (x > 248 && z < 385) return guide('Hallway', 232, 355);
    if (x < 212) return guide('Hallway', 216, 374);
    if (x < 255 && z < 439) return guide('Stair landing', 243, 443);
    if (x < skirtX - 1) return guide('Stairs', skirtX, 443);
    return climb();
  }
  if (z < 341 && x < 206) return guide('WC door', 220, 322);
  if (z < 345) return guide('Landing', 230, 355);
  if (z > 455) {
    if (x < 222 && z > 465) return guide('Bedroom door', 229.5, 470);
    if (z > 459) return guide('Mouse door', 229.5, 458);
    return guide('Landing', 229.5, 444);
  }
  if (x > 248 && z < 436) return guide('Landing', 230, 355);
  if (x < 255 && z < 439) return guide('Roof stairs', 230, 444);
  if (x < skirtX - 1) return guide('Roof stairs', skirtX, 444);
  return climb();
}

export function waypoint(pos: Vector3, roof: Group, reachedBedroom: boolean) {
  const { x, y, z } = pos;
  if (reachedBedroom && z > 459 && x < 190 && y > rise + 5 && y < rise * 1.7) {
    return { name: 'Cheese', point: new Vector3(...game.goal) };
  }
  return roofWaypoint(pos, roof);
}
