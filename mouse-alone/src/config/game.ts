export const rise = 50;
export const shaft = [256, 362, 288, 436] as const;
// Domus floor 3 plan coordinates. One unit represents approximately 5 cm.
export const game = {
  step: 1 / 60,
  floor: 1,
  spawn: [144, 0.9, 397] as const,
  goal: [125, rise + 14.54, 479.5 + 52] as const,
  reach: 5,
  speed: 23,
  sprint: 41,
  gravity: 196,
  jump: 42,
  bedJump: 83,
  radius: 0.48,
  cameraDistance: 8,
  sensitivity: 0.0025,
};

export function atBedFoot({ x, y, z }: { x: number; y: number; z: number }) {
  return x >= 162 && x <= 171 && y >= rise && y < rise + 2 && Math.abs(z - game.goal[2]) < 28;
}
