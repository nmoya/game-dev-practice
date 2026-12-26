import { expect, test } from 'vitest';
import * as T from 'three';
import { createMouse } from '../src/player/mouse.ts';
import { floorContacts } from '../src/world/floor-contacts.ts';
import { house } from '../src/world/house.ts';
import { createLighting } from '../src/world/lighting.ts';

test('floor contacts soften with distance and clearance without bleeding between floors', () => {
  const levels = [-50, 0, 50, 100].map((y) => {
    const level = new T.Group();
    level.position.set(45, y, 80);
    return level;
  });
  const leg = new T.Mesh(new T.BoxGeometry(2, 4, 2));
  leg.position.set(5, 2, 10);
  levels[1].add(leg);
  const bed = leg.clone();
  bed.position.y += 5;
  levels[2].add(bed);
  const { texture, region } = floorContacts(levels);
  const { data, width } = texture.image;
  const sample = (x: number, floor: number) =>
    data![(Math.floor((90 - region.y) * 2) * width + Math.floor((x - region.x) * 2)) * 4 + floor];
  expect(sample(50, 1)).toBeGreaterThan(sample(52, 1));
  expect(sample(52, 1)).toBeGreaterThan(0);
  expect(sample(54, 1)).toBe(0);
  expect(sample(50, 2)).toBeLessThan(sample(50, 1));
  expect(sample(54, 2)).toBeGreaterThan(0);
  expect(sample(50, 0)).toBe(0);
  expect(sample(50, 3)).toBe(0);
});

test('moving between floors and reviewing the house preserves static beams and mouse shadows', () => {
  const { root, lamps, overview } = house();
  const lighting = createLighting(root, lamps);
  const beams = root.children.filter((part) => part instanceof T.SpotLight);
  const sun = root.children.find((part) => part instanceof T.DirectionalLight)!;
  const mouse = createMouse().root;
  const camera = new T.PerspectiveCamera();
  const living = new T.Vector3(144, 0.9, 500);
  const active = () => beams.filter((beam) => beam.visible);
  lighting.update(living, camera);
  const selected = () => active().map((beam) => [beam.id, beam.intensity]);
  const original = selected();
  const sunlight = sun.position.clone();
  expect(original).toHaveLength(8);
  expect(active().some((beam) => beam.intensity > 0 && beam.color.b > beam.color.r)).toBe(true);
  expect(active().some((beam) => beam.intensity > 0 && beam.color.r > beam.color.b)).toBe(true);
  expect(sun.castShadow && sun.shadow.autoUpdate).toBe(true);
  expect(sun.shadow.camera.layers.test(mouse.layers)).toBe(true);
  for (const beam of beams) {
    expect(beam.shadow.camera.layers.test(mouse.layers)).toBe(false);
    expect(beam.shadow.autoUpdate).toBe(false);
    beam.shadow.needsUpdate = false;
  }
  for (let y = -49; y <= 101; y += 2) {
    lighting.update(new T.Vector3(272, y, 400), camera);
    expect(active()).toHaveLength(8);
  }
  overview(true);
  lighting.overview(true);
  expect(active()).toHaveLength(0);
  expect(sun.position.y).toBeGreaterThan(sunlight.y);
  overview(false);
  lighting.overview(false);
  lighting.update(living, camera);
  expect(sun.position).toEqual(sunlight);
  expect(selected()).toEqual(original);
  expect(beams.some((beam) => beam.shadow.needsUpdate)).toBe(false);
});

test('furnishings overlap on stairs, retain cached shadow casters and return for review', () => {
  const { root, levels, lamps } = house();
  const lighting = createLighting(root, lamps);
  const camera = new T.PerspectiveCamera();
  const beam = root.children.find((part) => part instanceof T.SpotLight)!;
  const furniture = levels.map((level) =>
    level.getObjectByName('Furnishings')!.getObjectsByProperty('castShadow', true),
  );
  const visible = () => furniture.map((parts) => parts.some((part) => camera.layers.test(part.layers)));
  lighting.update(new T.Vector3(272, -49, 473), camera);
  expect(visible()).toEqual([true, false, false, false]);
  expect(furniture.flat().every((part) => beam.shadow.camera.layers.test(part.layers))).toBe(true);
  lighting.update(new T.Vector3(272, 25, 400), camera);
  expect(visible()).toEqual([false, true, true, false]);
  lighting.overview(true);
  expect(visible()).toEqual([true, true, true, true]);
  lighting.overview(false);
  lighting.update(new T.Vector3(272, 101, 355), camera);
  expect(visible()).toEqual([false, false, false, true]);
});

test('the entrance sensor stays proximity controlled independently of the shadow budget', () => {
  const { root, lamps, updateFixtures } = house();
  const lighting = createLighting(root, lamps);
  const sensor = root.getObjectByName('Oval motion sensor lamp')!;
  const light = sensor.children.find((child) => child instanceof T.PointLight)!;
  const near = sensor.getWorldPosition(new T.Vector3());
  const far = near.clone().add(new T.Vector3(0, 50, 0));
  const camera = new T.PerspectiveCamera();
  updateFixtures(near);
  lighting.update(near, camera);
  expect(light.intensity).toBeGreaterThan(0);
  updateFixtures(far);
  lighting.update(far, camera);
  expect(light.intensity).toBe(0);
});
