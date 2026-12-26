import * as T from 'three';
import { expect, test, vi } from 'vitest';
import { house } from '../src/world/house.ts';
import { finishBox, surfaceMaterial } from '../src/world/domus/example-home/surface-materials.ts';
import { tiledPanel, wicker } from '../src/world/domus/example-home/interior-finishes.ts';

test('finishes share detail across tints without sharing their reflectance', () => {
  const oak = surfaceMaterial('wood', '#a87143');
  const walnut = surfaceMaterial('wood', '#77513a');
  const steel = surfaceMaterial('metal', '#a87143');
  expect(surfaceMaterial('wood', 0xa87143)).toBe(oak);
  expect(walnut.color).not.toEqual(oak.color);
  expect(walnut.map).toBe(oak.map);
  expect(walnut.bumpMap).toBe(oak.bumpMap);
  expect(steel.metalness).toBeGreaterThan(oak.metalness);
  expect(steel.roughness).toBeLessThan(surfaceMaterial('fabric', '#ffffff').roughness);
  expect(oak.map?.colorSpace).toBe(T.SRGBColorSpace);
  expect(oak.bumpMap?.colorSpace).toBe(T.NoColorSpace);
  expect(wicker().map).toBeNull();
  expect(wicker().color.getHex()).toBe(0x805633);
});

test('grain follows the long dimension on both shelf orientations at the same scale', () => {
  function top(width: number, depth: number) {
    const board = new T.Mesh(new T.BoxGeometry(width, 2, depth));
    finishBox(board, 'wood', '#a87143');
    const { normal, uv } = board.geometry.attributes;
    const bounds = new T.Box2();
    for (let i = 0; i < uv.count; i++) {
      if (normal.getY(i) === 1) bounds.expandByPoint(new T.Vector2(uv.getX(i), uv.getY(i)));
    }
    return bounds.getSize(new T.Vector2());
  }
  const shelf = top(48, 12);
  expect(top(12, 48)).toEqual(shelf);
  expect(shelf.x).toBeCloseTo(4 * shelf.y);
  expect(top(96, 12).x).toBeCloseTo(2 * shelf.x);
});

test('split tile panels preserve the grout grid above and beside a doorway', () => {
  const jamb = tiledPanel(35, 48);
  const lintel = tiledPanel(24, 13, 35, 35);
  expect(lintel.material).toBe(jamb.material);
  const left = lintel.geometry.attributes.uv;
  const right = jamb.geometry.attributes.uv;
  expect(left.getX(0)).toBe(right.getX(1));
  expect(left.getY(0)).toBe(right.getY(1));
  expect(left.getY(2) * lintel.material.map!.repeat.y).toBeCloseTo(35 / 8);
});

test('regenerating grain after other finishes gives identical color and relief', async () => {
  const first = surfaceMaterial('wood', '#a87143');
  vi.resetModules();
  const fresh = await import('../src/world/domus/example-home/surface-materials.ts');
  fresh.surfaceMaterial('plaster', '#ffffff');
  const second = fresh.surfaceMaterial('wood', '#a87143');
  for (const key of ['map', 'bumpMap'] as const) {
    const a = first[key] as T.DataTexture;
    const b = second[key] as T.DataTexture;
    expect(a).not.toBe(b);
    const pixels = a.image.data as Uint8Array;
    const regenerated = b.image.data as Uint8Array;
    expect(new Set(pixels).size).toBeGreaterThan(10);
    expect(pixels.length).toBe(regenerated.length);
    expect(pixels.every((value, i) => value === regenerated[i])).toBe(true);
  }
});

test('assembled rooms and flush thresholds sample one continuous parquet finish', () => {
  const { root } = house();
  const mesh = (name: string) =>
    root.getObjectByName(name) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const floor = mesh('Living room').material;
  for (const name of ['Kitchen', 'Storage', 'Hallway', 'Continuous parquet beneath room thresholds']) {
    const part = mesh(name);
    expect(part.material).toBe(floor);
    expect(part.position.y).toBe(mesh('Living room').position.y);
    const { position, uv } = part.geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBe(position.getX(i));
      expect(uv.getY(i)).toBe(position.getY(i));
    }
  }
  const map = floor.map!;
  const relief = floor.bumpMap!;
  expect(relief.repeat).toEqual(map.repeat);
  expect(relief.rotation).toBe(map.rotation);
  expect(relief.wrapS).toBe(T.RepeatWrapping);
  expect(relief.wrapT).toBe(T.RepeatWrapping);
  expect(mesh('Cream bench cushion').material.bumpMap).not.toBeNull();
  expect(mesh('Japanese Bathroom').material.roughness).toBeLessThan(floor.roughness);
});
