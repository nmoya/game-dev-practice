import * as T from 'three';
import { createDemoModel } from './domus/example-home/furnished-home-model.ts';
import { connect } from './structure.ts';
import { game, rise } from '../config/game.ts';

export function house() {
  const { root, levels, lamps } = createDemoModel();
  // Rebase the active floor so physics and designer coordinates agree.
  const origin = levels[game.floor].position.clone();
  levels.forEach((level, i) => {
    level.position.sub(origin);
    level.position.y = (i - game.floor) * rise;
  });
  connect(levels);
  for (const lamp of lamps) {
    if (lamp.parent === levels[1]) lamp.position.y = Math.min(lamp.position.y, rise - 6);
    lamp.intensity = 440;
    lamp.distance = 115;
  }
  root.updateMatrixWorld(true);
  const sensor = root.getObjectByName('Oval motion sensor lamp')!;
  const light = sensor.children.find((part) => part instanceof T.PointLight)!;
  const button = root.getObjectByName('Tap nose to buy')!;
  const sensorPosition = sensor.getWorldPosition(new T.Vector3());
  const buttonPosition = button.getWorldPosition(new T.Vector3());
  function updateFixtures(position: T.Vector3) {
    light.intensity = position.distanceToSquared(sensorPosition) < 35 ** 2 ? 180 : 0;
    button.position.z = position.distanceToSquared(buttonPosition) < 2 ** 2 ? -0.22 : 0;
  }
  const sun = new T.DirectionalLight(0xffe6bf, 2.15);
  sun.position.set(-80, 135, 80);
  root.add(sun, new T.HemisphereLight(0xfff4e3, 0xffc7a2, 1.65));
  function overview(enabled: boolean) {
    levels.forEach((level, i) => {
      level.position.y = (i - game.floor) * (enabled ? 245 : rise);
      const lid = level.getObjectByName('Ceiling');
      if (lid) lid.visible = !enabled;
    });
  }
  return { root, levels, overview, updateFixtures };
}
