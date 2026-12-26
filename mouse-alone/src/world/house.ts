import * as T from 'three';
import { createDemoModel } from './domus/example-home/furnished-home-model.ts';
import { connect } from './structure.ts';
import { addFloorProps } from './floor-props.ts';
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
  addFloorProps(levels);
  root.updateMatrixWorld(true);
  const sensor = root.getObjectByName('Oval motion sensor lamp')!;
  const light = sensor.children.find((part) => part instanceof T.PointLight)!;
  light.distance = 25;
  const button = root.getObjectByName('Tap nose to buy')!;
  const sensorPosition = sensor.getWorldPosition(new T.Vector3());
  const buttonPosition = button.getWorldPosition(new T.Vector3());
  function updateFixtures(position: T.Vector3) {
    light.intensity = position.distanceToSquared(sensorPosition) < 35 ** 2 ? 180 : 0;
    button.position.z = position.distanceToSquared(buttonPosition) < 2 ** 2 ? -0.22 : 0;
  }
  function overview(enabled: boolean) {
    levels.forEach((level, i) => {
      level.position.y = (i - game.floor) * (enabled ? 245 : rise);
      const lid = level.getObjectByName('Ceiling');
      if (lid) lid.visible = !enabled;
    });
  }
  return { root, levels, lamps, overview, updateFixtures };
}
