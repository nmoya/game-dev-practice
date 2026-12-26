import { Box3, Vector3, type Group } from 'three';
import { game, rise } from '../config/game.ts';
import type { physics } from '../world/physics.ts';

export type Motion = ReturnType<typeof physics>['motion'];
export type Surface = 'wood' | 'tile' | 'fabric' | 'metal';

const paws = {
  fabric: { hz: 420, gain: 0.05 },
  wood: { hz: 680, gain: 0.072 },
  tile: { hz: 1080, gain: 0.065 },
  metal: { hz: 1480, gain: 0.06 },
};

export function footfall(surface: Surface, landing: boolean, variation: number) {
  const { hz, gain } = paws[surface];
  return {
    hz: hz * (0.9 + variation * 0.2),
    gain: gain * (0.85 + variation * 0.3) * (landing ? 2 : 1),
    duration: landing ? 0.15 : 0.09,
  };
}

export function surfaces(root: Group) {
  const bounds = (name: string) => new Box3().setFromObject(root.getObjectByName(name)!);
  const tiles = ['Japanese Bathroom', 'Bathroom', 'Toilet'].map(bounds);
  const bed = bounds('Left-wall double bed').expandByScalar(1);
  return (position: Vector3, duct: boolean): Surface => {
    if (duct) return 'metal';
    const { x, y, z } = position;
    if (y > rise + 10 && bed.containsPoint(position)) return 'fabric';
    if (
      y < 1 - rise ||
      tiles.some(
        ({ min, max }) =>
          Math.abs(max.y - y) < 2 && x >= min.x && x <= max.x && z >= min.z && z <= max.z,
      )
    )
      return 'tile';
    return 'wood';
  };
}

export function spatial(source: Vector3, listener: Vector3, yaw: number, range: number) {
  const distance = source.distanceTo(listener);
  const right = (source.x - listener.x) * Math.cos(yaw) - (source.z - listener.z) * Math.sin(yaw);
  return {
    level: Math.max(0, 1 - distance / range) ** 2,
    pan: (0.85 * right) / Math.max(distance, 3),
  };
}

export function movementCues() {
  let travel = 0;
  let falling = false;
  let sniffDelay = 0;
  let squeakDelay = game.audio.squeakInterval;
  return (motion: Motion, sniffing: boolean, dt: number) => {
    const land = falling && motion.grounded && !motion.placed;
    falling = !motion.placed && !motion.grounded && motion.vertical < -10;
    travel = motion.grounded && !motion.placed && !land ? travel + motion.speed * dt : 0;
    const step = travel >= game.audio.stride;
    if (step) travel %= game.audio.stride;
    sniffDelay -= dt;
    squeakDelay -= dt;
    const sniff = sniffing && sniffDelay <= 0;
    if (sniff) sniffDelay = game.audio.sniffInterval;
    const squeak = step && !sniffing && squeakDelay <= 0;
    if (squeak) squeakDelay = game.audio.squeakInterval;
    return { land, step, sniff, squeak };
  };
}
