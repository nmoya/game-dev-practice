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
  sprint: 39,
  acceleration: 600,
  braking: 720,
  turning: 840,
  turnRate: 28,
  gravity: 196,
  jump: 43,
  jumpBuffer: 0.08,
  stepHeight: 1.75,
  treadDepth: 0.65,
  radius: 0.48,
  cameraDistance: 8,
  cameraRadius: 0.14,
  cameraRecovery: 7,
  cameraLift: 0.68,
  cameraClose: 2.5,
  cameraTracking: 16,
  sensitivity: 0.0025,
};
