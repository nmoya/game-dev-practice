export const rise = 50;
export const shaft = [256, 362, 288, 436] as const;
export const entranceFoot = 463.85;
export const skirtWidth = 2.4;
export const skirtX = shaft[2] - skirtWidth / 2;
// Domus floor 3 plan coordinates. One unit represents approximately 5 cm.
export const game = {
  step: 1 / 60,
  audio: { volume: 0.65, stride: 3.8, sniffInterval: 3, squeakInterval: 17, outletRange: 24 },
  floor: 1,
  spawn: [skirtX, -rise + 0.65, 473] as const,
  goal: [125, rise + 14.54, 479.5 + 52] as const,
  mattressTop: rise + 12.85,
  ending: { speed: 17, biteDistance: 2.14, chew: 0.65, turn: 0.95, tuck: 1, rest: 3.5, fade: 0.8 },
  reach: 5,
  sniffRange: 10,
  speed: 23,
  sprint: 39,
  acceleration: 600,
  braking: 720,
  turning: 840,
  turnRate: 28,
  gravity: 196,
  jump: 43,
  jumpBuffer: 0.08,
  pipeFade: 0.25,
  waterLaunch: 32,
  stepHeight: 1.75,
  treadDepth: 0.65,
  radius: 0.48,
  cameraDistance: 8,
  introDuration: 1.1,
  cameraRadius: 0.14,
  cameraRecovery: 7,
  cameraLift: 0.68,
  cameraClose: 2.5,
  cameraTracking: 16,
  sensitivity: 0.0025,
};
