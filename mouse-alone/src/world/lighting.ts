import * as T from 'three';
import { rise } from '../config/game.ts';

// Keep the shadow sampler count fixed even when crossing a landing.
const budget = 8;
const staticLayer = 1;

type Profile = {
  color: number;
  intensity: number;
  range: number;
  angle: number;
  spill?: number;
};
const fixtures: Record<string, Profile> = {
  ceiling: { color: 0xffe1b4, intensity: 4200, range: 100, angle: 1.29 },
  'Track light': { color: 0xffebce, intensity: 2100, range: 83, angle: 0.65 },
  'Twin brass dining pendant': { color: 0xffcf91, intensity: 950, range: 66, angle: 1.08, spill: 360 },
  'Bedside wall lamp': { color: 0xffba77, intensity: 380, range: 44, angle: 1.35, spill: 125 },
  'Standing lamp beside the sofa': {
    color: 0xffc583,
    intensity: 900,
    range: 62,
    angle: 1.36,
    spill: 360,
  },
  'Ponytail palm and trunk lamp': {
    color: 0xffbc75,
    intensity: 350,
    range: 40,
    angle: 1.16,
    spill: 170,
  },
  'Tilting black shade': { color: 0xffdb9c, intensity: 1250, range: 66, angle: 0.98 },
};
const sky = { color: 0xb9d9ff, intensity: 12800, range: 145, angle: 1.15 };

export function createLighting(root: T.Group, lamps: T.PointLight[]) {
  const fill = new T.HemisphereLight(0xd7e7ff, 0xffd3aa);
  const sun = new T.DirectionalLight(0xffecd3);
  sun.target.position.set(175, 25, 320);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -245, right: 245, top: 265, bottom: -265, far: 900 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.09;
  sun.shadow.radius = 2.4;
  root.add(fill, sun, sun.target);

  const sources: { light: T.SpotLight; focus: T.Vector3; power: number; distance: number }[] = [];
  function beam(
    position: T.Vector3,
    direction: T.Vector3,
    { color, intensity: power, range, angle }: Profile,
  ) {
    const light = new T.SpotLight(color, power, range, angle, 0.68);
    light.position.copy(position);
    light.target.position.copy(position).add(direction);
    light.castShadow = true;
    // Cache only architecture and furniture, never an old pose of the moving mouse.
    light.shadow.camera.layers.set(staticLayer);
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    light.shadow.camera.near = 0.5;
    light.shadow.normalBias = 0.06;
    light.shadow.radius = range > 100 ? 4 : 3.2;
    root.add(light, light.target);
    const focus = position.clone().addScaledVector(direction, range * 0.35);
    sources.push({ light, focus, power, distance: 0 });
  }

  const windows = new Set([
    'Bedroom casement',
    'Living room casement',
    'Storage casement',
    'French doors',
    'Left office window',
    'Right office window',
  ]);
  const openings: T.Object3D[] = [];
  root.traverse((part) => {
    if (part instanceof T.Mesh && part.castShadow) {
      if (part.material.transparent) part.castShadow = false;
      else part.layers.enable(staticLayer);
    }
    if (windows.has(part.name) || part.name === 'Balcony glass pane') openings.push(part);
  });
  for (const opening of openings) {
    const center = new T.Box3().setFromObject(opening).getCenter(new T.Vector3());
    const inward = center.z < 320 ? 1 : -1;
    // Place the sky source outside so the frame, sill and curtains shape the light.
    center.z -= inward * 24;
    center.y += 10;
    beam(center, new T.Vector3(0, -0.5, inward).normalize(), sky);
  }

  for (const lamp of lamps) {
    const fixture = lamp.parent!;
    if (fixture.name === 'Oval motion sensor lamp') continue;
    const profile = fixtures[fixture.name.endsWith('ceiling light') ? 'ceiling' : fixture.name];
    if (!profile) {
      // Discard the imported plan's extra fill points without physical fixtures.
      lamp.removeFromParent();
      continue;
    }
    const position = lamp.getWorldPosition(new T.Vector3());
    const direction = new T.Vector3(0, -1, 0).transformDirection(fixture.matrixWorld);
    // Start just outside the glass globe or tilted diffuser to avoid self-shadowing.
    if (fixture.name === 'Bedside wall lamp') {
      position.x += 2.2;
      direction.set(1, -0.6, 0).normalize();
    } else if (fixture.name === 'Tilting black shade') position.addScaledVector(direction, 0.3);
    beam(position, direction, profile);

    // Let translucent shades spill a little warm light onto adjacent walls.
    if (profile.spill) {
      lamp.intensity = profile.spill;
      lamp.distance = profile.range * 0.55;
    } else lamp.removeFromParent();

    // Give the nearest diffuser its own material; Domus shares colors across rooms.
    const diffuser = fixture.children.find(
      (part) => part instanceof T.Mesh && part.position.distanceTo(lamp.position) < 1,
    );
    if (diffuser instanceof T.Mesh && diffuser.material instanceof T.MeshStandardMaterial) {
      diffuser.material = new T.MeshBasicMaterial({ color: 0xffe1ae });
    }
  }

  const furnishings = root.getObjectsByProperty('name', 'Furnishings').map((group) => {
    const floor = group.parent!.position.y;
    let active = true;
    return (height?: number) => {
      const nearby = height === undefined || Math.abs(height - floor) < rise * 0.8;
      if (active === nearby) return;
      active = nearby;
      group.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        if (active) part.layers.enable(0);
        else part.layers.disable(0);
      });
    };
  });

  function overview(enabled: boolean) {
    fill.intensity = enabled ? 1.45 : 0.55;
    sun.intensity = enabled ? 1.35 : 3.8;
    sun.position.set(-145, enabled ? 455 : 245, enabled ? 155 : 410).add(sun.target.position);
    if (enabled) {
      for (const { light } of sources) light.visible = false;
      for (const show of furnishings) show();
    }
  }
  overview(false);

  const forward = new T.Vector3();
  function update(position: T.Vector3, camera: T.Camera) {
    for (const show of furnishings) show(position.y);
    camera.getWorldDirection(forward);
    for (const source of sources) {
      const x = source.focus.x - position.x;
      const z = source.focus.z - position.z;
      // Prioritize the stretch of floor in view over fixtures behind us or upstairs.
      const ahead = T.MathUtils.clamp(x * forward.x + z * forward.z, 0, 160);
      source.distance = Math.hypot(
        x - ahead * forward.x,
        4 * (source.focus.y - position.y - 12),
        z - ahead * forward.z,
        ahead * 0.45,
      );
    }
    sources.sort((a, b) => a.distance - b.distance);
    // Ease the outgoing beam to zero before it swaps places with the next one.
    const edge = sources[budget]?.distance ?? Infinity;
    sources.forEach(({ light, distance, power }, i) => {
      light.visible = i < budget;
      light.intensity = power * T.MathUtils.smoothstep(edge - distance, 0, 18);
    });
  }
  return { overview, update };
}
