import { rise } from '../config/game.ts';
import type { nearbyClue } from '../world/clues.ts';

const impressions = {
  crumbs: 'Tiny crumbs smell like cheese.',
  scent: 'The scent swirls upward here.',
  draft: 'A warm glow, a breeze… and cheese!',
  debris: 'Dry leaves tumble into the glow.',
  cheese: 'That rich, buttery smell!',
  cold: 'Cold air. The scent has faded.',
};

export function explorationHint(
  height: number,
  inPipes: boolean,
  canTakeCheese: boolean,
  nearby?: ReturnType<typeof nearbyClue>,
) {
  if (inPipes) return 'That warm glow looks familiar.';
  if (canTakeCheese) return 'E · Take cheese';
  if (nearby) return impressions[nearby];
  if (height >= 1.7 * rise) return 'A warm glow spills through a crack.';
  if (height >= rise) return 'A cool draft carries the scent of cheese.';
  return 'The scent is stronger higher up.';
}
