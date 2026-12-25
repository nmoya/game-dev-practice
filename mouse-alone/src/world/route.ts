import { Vector3, type Group } from 'three';
import { atBedFoot, game, rise, shaft } from '../config/game.ts';

export function inStairs({ x, z }: Vector3) {
  return x >= shaft[0] && x <= shaft[2] && z >= shaft[1] && z <= shaft[3];
}

export function roofWaypoint(pos: Vector3, roof: Group) {
  const { x, y, z } = pos;
  const guide = (name: string, x: number, z: number) => ({ name, point: new Vector3(x, y, z) });
  if (inStairs(pos)) {
    return guide('Climb the stairs', 272, 355);
  }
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
    if (local.z > 280 && local.x > 242) return deck(235, 325);
    if (local.z > 32) return deck(235, 28);
    if (Math.abs(local.x - 307) > 1 && local.z > 14) return deck(307, 28);
    if (local.z > 12.5) return deck(307, 12);
    return deck(298, 12);
  }
  if (z > 282 && z < 316 && x > 210 && x < 291 && y < rise) {
    if (x > 230) return guide('Bathroom door', 224, 302);
    return guide('Hallway', 224, 336);
  }
  if (y < rise / 2) return waypoint(pos);
  if (z < 341 && x < 206) return guide('WC door', 220, 322);
  if (z < 345) return guide('Landing', 230, 355);
  if (z > 455) {
    if (x < 222 && z > 465) return guide('Bedroom door', 229.5, 470);
    if (z > 459) return guide('Mouse door', 229.5, 458);
    return guide('Landing', 229.5, 444);
  }
  if (x > 248 && z < 436) return guide('Landing', 230, 355);
  if (x < 255 && z < 439) return guide('Roof stairs', 230, 444);
  if (x < 266) return guide('Roof stairs', 272, 444);
  return guide('Up to the roof', 272, 428);
}

// A stacked stairwell has two entrances per floor: south to go up, north to go down.
export function waypoint(pos: Vector3) {
  const { x, y, z } = pos;
  function guide(name: string, x: number, z: number) {
    return { name, point: new Vector3(x, y, z) };
  }
  if (inStairs(pos)) {
    const bottom = Math.round((y - (rise * (shaft[3] - z)) / (shaft[3] - shaft[1])) / rise);
    return bottom >= 1
      ? guide('Down to floor 4', 272, 443)
      : guide('Up to floor ' + (bottom + 4), 272, 355);
  }
  if (y < -rise / 2) return guide('Up to floor 3', 272, 432);
  if (y < rise / 2) {
    if (x > 254 && z < 362) return guide('Hallway', 232, 350);
    if (x < 212) return guide('Hallway', 216, 374);
    if (x < 255 && z < 439) return guide('Stair landing', 243, 443);
    if (x < 266) return guide('Stairs', 272, 443);
    return guide('Up to floor 4', 272, 428);
  }
  if (y > rise * 1.7) {
    if (x < 255 && z > 361) return guide('Roof stairs', 235, 355);
    if (x < 266) return guide('Roof stairs', 272, 355);
    return guide('Down to floor 4', 272, 369);
  }
  if (z < 459) {
    if (x > 248 && z >= 436) return guide('Bedroom', 229, 444);
    if (x > 248) return guide('Landing', 233, 355);
    if (z < 455) return guide('Mouse door', 229.5, 456);
    return guide('Bedroom', 229.5, 464);
  }
  if (x > 190 && Math.abs(z - game.goal[2]) > 5) return guide('Foot of bed', 192, game.goal[2]);
  if (atBedFoot(pos)) return guide('Space · Jump onto bed', game.goal[0], game.goal[2]);
  if (y < rise + 5) return guide('Foot of bed', 166, game.goal[2]);
  return { name: 'Cheese', point: new Vector3(...game.goal) };
}
