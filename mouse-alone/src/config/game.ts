export const rise = 50;
export const shaft = [256, 362, 288, 436] as const;
// Domus floor 3 plan coordinates. One unit represents approximately 5 cm.
export const game = {
  step: 1 / 60,
  floor: 1,
  spawn: [272, -rise + 0.65, 473] as const,
  goal: [125, rise + 14.54, 479.5 + 52] as const,
  reach: 5,
  speed: 23,
  sprint: 41,
  gravity: 196,
  jump: 42,
  radius: 0.48,
  cameraDistance: 8,
  sensitivity: 0.0025,
};
