import { rise } from '../config/game.ts';

export function explorationHint(height: number, inPipes: boolean, canTakeCheese: boolean) {
  if (inPipes) return 'That warm glow looks familiar.';
  if (canTakeCheese) return 'E · Take cheese';
  if (height >= 1.7 * rise) return 'A warm glow spills through a crack.';
  if (height >= rise) return 'A cool draft carries the scent of cheese.';
  return 'The scent is stronger higher up.';
}
