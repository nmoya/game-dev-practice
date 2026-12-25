import { expect, test } from 'vitest';
import { game } from '../src/config/game.ts';
import { cheesePickup } from '../src/world/cheese.ts';

test('the bedroom route unlocks the pickup prompt, but only taking the cheese wins', () => {
  const nearby = game.reach - 0.1;
  expect(cheesePickup(false, nearby, true)).toBe('unavailable');
  expect(cheesePickup(true, game.reach, true)).toBe('unavailable');
  expect(cheesePickup(true, nearby, false)).toBe('ready');
  expect(cheesePickup(true, nearby, true)).toBe('won');
});
