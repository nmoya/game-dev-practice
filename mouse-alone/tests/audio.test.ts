import { Group, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { footfall, movementCues, spatial, surfaces } from '../src/audio/cues.ts';
import { sound } from '../src/audio/sound.ts';
import { game } from '../src/config/game.ts';
import { house } from '../src/world/house.ts';
import { exits } from '../src/world/pipes.ts';

const walk = { grounded: true, speed: game.speed, vertical: 0, placed: false };

test('paw sounds vary without masking surface differences or the next sprint stride', () => {
  let previousBand = 0;
  for (const surface of ['fabric', 'wood', 'tile', 'metal'] as const) {
    const soft = footfall(surface, false, 0);
    const firm = footfall(surface, false, 1);
    const landing = footfall(surface, true, 0);
    expect(soft.hz).toBeGreaterThan(previousBand);
    expect(firm.hz).toBeGreaterThan(soft.hz);
    expect(soft.gain).toBeGreaterThan(0);
    expect(firm.gain).toBeGreaterThan(soft.gain);
    expect(firm.gain).toBeLessThan(landing.gain);
    expect(firm.duration).toBeLessThan(game.audio.stride / game.sprint);
    expect(landing.duration).toBeGreaterThan(firm.duration);
    previousBand = firm.hz;
  }
});

test('footfalls follow the actual house finishes and switch worlds in the ducts', () => {
  const { root, levels } = house();
  const surface = surfaces(root);
  expect(surface(new Vector3(...game.spawn), false)).toBe('tile');
  expect(surface(new Vector3(272, -20, 407), false)).toBe('wood');
  expect(surface(new Vector3(245, 0.65, 300), false)).toBe('tile');
  expect(surface(levels[2].localToWorld(new Vector3(101, 0.65, 330)), false)).toBe('tile');
  const goal = new Vector3(...game.goal);
  expect(surface(goal, false)).toBe('fabric');
  expect(surface(goal, true)).toBe('metal');
  expect(surface(goal.setY(50.65), false)).toBe('wood');
});

test('outlet signals pan with the view and cannot reach another outlet', () => {
  const points = exits.map(({ x, z }) => new Vector3(x, 1, z));
  for (const point of points) {
    const listener = point.clone().sub(new Vector3(12, 0, 0));
    const near = spatial(point, listener, 0, game.audio.outletRange);
    expect(near.pan).toBeGreaterThan(0);
    expect(spatial(point, listener, Math.PI, game.audio.outletRange).pan).toBeCloseTo(-near.pan);
    expect(near.level).toBeGreaterThan(0);
    expect(near.level).toBeLessThan(spatial(point, point, 0, game.audio.outletRange).level);
    for (const other of points) {
      if (point !== other) expect(spatial(point, other, 0, game.audio.outletRange).level).toBe(0);
    }
  }
});

test('stride and occasional vocal cues depend on elapsed travel, not update frequency', () => {
  function run(rate: number) {
    const next = movementCues();
    const cues = Array.from({ length: 20 * rate }, () => next(walk, false, 1 / rate));
    return [cues.filter((c) => c.step).length, cues.filter((c) => c.squeak).length];
  }
  expect(run(30)).toEqual(run(120));
  expect(run(60)).toEqual([Math.floor((20 * game.speed) / game.audio.stride), 1]);
});

test('airborne travel is silent, landing fires once and placement cancels an old fall', () => {
  const next = movementCues();
  const falling = { ...walk, grounded: false, vertical: -32 };
  for (let i = 0; i < 30; i++) expect(next(falling, false, game.step).step).toBe(false);
  expect(next(walk, true, game.step)).toMatchObject({ land: true, step: false, sniff: true });
  expect(next(walk, true, game.step)).toMatchObject({ land: false, sniff: false });
  next(falling, false, game.step);
  next({ ...falling, placed: true }, false, game.step);
  expect(next(walk, false, game.step).land).toBe(false);
});

test('blocked Web Audio leaves play and ending usable and remembers the chosen level', () => {
  let attempts = 0;
  const audio = sound(new Group(), () => {
    attempts++;
    throw new Error('unavailable');
  });
  audio.setVolume(2);
  audio.setMuted(true);
  expect(attempts).toBe(0);
  audio.resume();
  audio.tick(new Vector3(), 0, false, walk, true);
  audio.pause();
  audio.resume();
  audio.setMuted(false);
  expect(audio.volume).toBe(1);
  expect(attempts).toBe(2);
  audio.munch();
  audio.dispose();
});
