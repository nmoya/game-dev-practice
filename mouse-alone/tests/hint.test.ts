import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { game, rise } from '../src/config/game.ts';
import { explorationHint } from '../src/ui/hint.ts';
import { cheesePickup } from '../src/world/cheese.ts';

test('the briefing, objective and clues leave the route for the player to discover', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const briefing = page.match(/<div id="briefing">([\s\S]*?)<\/p>/)?.[1];
  const objective = page.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  expect(briefing).toMatch(/cheese/i);
  expect(objective).toMatch(/explore.*house.*cheese.*bed/i);
  const clues = [game.spawn[1], 0, rise, 2 * rise].map((y) => explorationHint(y, false, false));
  clues.push(explorationHint(0, true, false));
  for (const clue of ['crumbs', 'scent', 'cold', 'draft', 'cheese', 'debris'] as const) {
    clues.push(explorationHint(0, false, false, clue));
  }
  for (const copy of [briefing, objective, ...clues]) {
    expect(copy).not.toMatch(/↑|→|stairs|roof|pipe|\bAC\b|outlet|\d+(\.\d+)? m\b/i);
  }
});

test('local impressions change on the same floor and yield to scene and interaction cues', () => {
  expect(explorationHint(rise, false, false, 'cold')).toMatch(/faded/i);
  expect(explorationHint(rise, false, false, 'scent')).toMatch(/upward/i);
  expect(explorationHint(0, true, false, 'cold')).toMatch(/glow/i);
  expect(explorationHint(game.goal[1], false, true, 'cheese')).toBe('E · Take cheese');
});

test('the roof clue connects to the maze even at the same height as a lower floor', () => {
  expect(explorationHint(2 * rise, false, false)).toMatch(/glow/i);
  expect(explorationHint(game.radius, true, false)).toMatch(/glow/i);
  expect(explorationHint(game.radius, false, false)).toMatch(/scent/i);
});

test('the pickup prompt replaces the clue only when the cheese is available', () => {
  const hint = (unlocked: boolean, distance: number) =>
    explorationHint(game.goal[1], false, cheesePickup(unlocked, distance, false) === 'ready');
  expect(hint(false, 0)).not.toContain('Take cheese');
  expect(hint(true, 0)).toContain('E · Take cheese');
  expect(hint(true, game.reach)).not.toContain('Take cheese');
});
