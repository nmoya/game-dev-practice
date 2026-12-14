import * as T from 'three';
import { createDemoModel } from './domus/example-home/furnished-home-model.ts';
import { game } from '../config/game.ts';

export function house() {
  const { root, levels, lamps } = createDemoModel();
  // Rebase the active floor so physics and designer coordinates agree.
  const origin = levels[game.floor].position.clone();
  levels.forEach((level, i) => {
    level.position.sub(origin);
    level.position.y = (i - game.floor) * 245;
    level.visible = i === game.floor;
  });
  root.updateMatrixWorld(true);
  for (const lamp of lamps) {
    lamp.intensity = 440;
    lamp.distance = 115;
  }
  const sun = new T.DirectionalLight(0xffe6bf, 2.15);
  sun.position.set(-80, 135, 80);
  root.add(sun, new T.HemisphereLight(0xfff4e3, 0xffc7a2, 1.65));
  return { root, levels, active: levels[game.floor] };
}
