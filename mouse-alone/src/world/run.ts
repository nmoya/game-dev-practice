import type { Group } from 'three';
import { FollowCamera } from '../camera/follow.ts';
import { game } from '../config/game.ts';
import type { physics } from './physics.ts';
import { pipePassage, type outlets, type pipeMaze } from './pipes.ts';

export function startRun(
  home: ReturnType<typeof physics>,
  pipes: ReturnType<typeof pipeMaze>,
  openings: ReturnType<typeof outlets>,
  mouse: Group,
  target: Group,
) {
  mouse.position.set(...game.spawn);
  mouse.rotation.y = 0;
  home.place(mouse.position);
  pipes.body.place(pipes.spawn);
  target.position.set(...game.goal);
  target.scale.setScalar(1);
  target.visible = true;
  const follow = new FollowCamera();
  return { follow, passage: pipePassage(home, pipes, openings, mouse, follow) };
}
