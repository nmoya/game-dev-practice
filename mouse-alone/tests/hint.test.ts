import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { game, rise } from '../src/config/game.ts';
import { explorationHint } from '../src/ui/hint.ts';

test('the shared start, pause and victory menu offers no house preview', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const menu = page.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
  expect(menu).toMatch(/<button\b[^>]*id="play"/);
  expect(menu).toMatch(/<button\b[^>]*id="restart"/);
  expect(page).not.toMatch(/\bview\s+house\b|id="(?:map|back)"/i);
});

test('the briefing, objective and clues leave the route for the player to discover', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const briefing = page.match(/<div id="briefing">([\s\S]*?)<\/p>/)?.[1];
  const objective = page.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  expect(briefing).toMatch(/cheese/i);
  expect(objective).toMatch(/explore.*house.*find the cheese/i);
  expect(objective).not.toMatch(/bed|mattress|fourth floor/i);
  const clues = [game.spawn[1], 0, rise, 2 * rise].map((y) => explorationHint(y, false));
  clues.push(explorationHint(0, true));
  for (const clue of ['crumbs', 'scent', 'cold', 'draft', 'cheese', 'debris'] as const) {
    clues.push(explorationHint(0, false, clue));
  }
  for (const copy of [briefing, objective, ...clues]) {
    expect(copy).not.toMatch(/↑|→|stairs|roof|pipe|\bAC\b|outlet|\d+(\.\d+)? m\b/i);
  }
});

test('local impressions change on the same floor and yield to duct cues', () => {
  expect(explorationHint(rise, false, 'cold')).toMatch(/faded/i);
  expect(explorationHint(rise, false, 'scent')).toMatch(/upward/i);
  expect(explorationHint(0, true, 'cold')).toMatch(/glow/i);
  expect(explorationHint(game.goal[1], false, 'cheese')).toMatch(/buttery/i);
});

test('the roof clue connects to the maze even at the same height as a lower floor', () => {
  expect(explorationHint(2 * rise, false)).toMatch(/glow/i);
  expect(explorationHint(game.radius, true)).toMatch(/glow/i);
  expect(explorationHint(game.radius, false)).toMatch(/scent/i);
});

test('neither the bed nor the scent below it asks for a pickup', () => {
  for (const height of [rise, game.goal[1]]) {
    expect(explorationHint(height, false)).not.toMatch(/take cheese|press E/i);
    expect(explorationHint(height, false, 'cheese')).not.toMatch(/take cheese|press E/i);
  }
});
