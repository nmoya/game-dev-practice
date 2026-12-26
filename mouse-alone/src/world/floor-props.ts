import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { accent } from './domus/example-home/accents.ts';

type Point = [number, number, number];
const ink = 0x202338;
const ivory = 0xfff1cf;
const coral = 0xe94c49;
const teal = 0x309f9e;
const lemon = 0xffcc25;
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });

function vignette() {
  const parts: T.BufferGeometry[] = [];

  function paint(geometry: T.BufferGeometry, color: number, at: Point) {
    const tint = new T.Color(color);
    const colors = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, tint.r, tint.g, tint.b);
    geometry.setAttribute('color', colors);
    parts.push(geometry.translate(...at));
  }

  function oval(color: number, at: Point, radii: Point, tilt = 0) {
    const shape = new T.SphereGeometry(1, 12, 8).toNonIndexed();
    paint(shape.scale(...radii).rotateX(tilt), color, at);
  }

  function block(color: number, at: Point, size: Point, radius = 0.04) {
    paint(new RoundedBoxGeometry(...size, 1, radius), color, at);
  }

  function duck(x: number, y: number, z: number, scale = 1, shades = false) {
    const start = parts.length;
    oval(lemon, [0, 0.56, 0], [0.83, 0.56, 1]);
    oval(lemon, [0, 1.24, 0.47], [0.66, 0.66, 0.66]);
    oval(lemon, [0, 0.85, -0.78], [0.41, 0.28, 0.51], 0.6);
    oval(0xff7c21, [0, 1.12, 1.08], [0.43, 0.14, 0.35]);
    for (const side of [-1, 1]) {
      oval(0xffad17, [side * 0.71, 0.6, -0.07], [0.22, 0.32, 0.56], 0.25);
      if (shades) block(ink, [side * 0.34, 1.46, 1], [0.62, 0.38, 0.14], 0.07);
      else oval(ink, [side * 0.39, 1.44, 0.95], [0.095, 0.11, 0.095]);
    }
    if (shades) block(ink, [0, 1.5, 1.04], [1.48, 0.08, 0.08]);
    for (const part of parts.slice(start)) part.scale(scale, scale, scale).translate(x, y, z);
  }

  function place(level: T.Group, name: string, at: Point, yaw: number) {
    const mesh = accent(
      level.getObjectByName('Furnishings') as T.Group,
      mergeGeometries(parts),
      material,
      at,
    );
    mesh.name = name;
    mesh.rotation.y = yaw;
  }

  return { oval, block, duck, place };
}

function livingRoom(level: T.Group) {
  const remote = vignette();
  remote.block(ink, [0, 0.22, 0], [1.65, 0.44, 4.6], 0.18);
  remote.oval(coral, [0, 0.44, 1.69], [0.33, 0.1, 0.33]);
  for (let row = 0; row < 4; row++) {
    for (const x of [-0.46, 0, 0.46]) {
      remote.block(row ? ivory : teal, [x, 0.47, 0.77 - row * 0.48], [0.32, 0.11, 0.24]);
    }
  }
  remote.duck(0, 0.44, -1.53, 0.82);
  remote.place(level, 'Channel surfer', [144, 0.57, 449], -1.32);

  const dominoes = vignette();
  dominoes.duck(0, 0, -2);
  for (let i = 0; i < 6; i++) {
    const fallen = i < 3;
    const z = fallen ? i * 2.2 : 6 + (i - 3) * 1.3;
    dominoes.block(ink, [0, fallen ? 0.16 : 1, z], fallen ? [1, 0.32, 2] : [1, 2, 0.32]);
    for (const sign of [-1, 1]) {
      const pip: Point = fallen ? [0, 0.32, z + sign * 0.5] : [0, 1 + sign * 0.5, z - 0.16];
      dominoes.oval(ivory, pip, [0.12, 0.12, 0.12]);
    }
  }
  dominoes.place(level, 'Domino doubles', [117, 0.15, 401], 0.96);
}

function bedroom(level: T.Group) {
  const slippers = vignette();
  for (const x of [-1.52, 1.52]) {
    slippers.block(teal, [x, 0.2, 0], [2.4, 0.4, 5.3], 0.2);
    slippers.oval(ivory, [x, 0.73, 1.13], [1.2, 0.69, 1.54]);
    for (const side of [-1, 1]) {
      slippers.oval(ivory, [x + side * 0.47, 1.64, 1], [0.28, 0.83, 0.24], -0.34);
      slippers.oval(ink, [x + side * 0.42, 0.98, 2.45], [0.09, 0.1, 0.09]);
    }
    slippers.oval(coral, [x, 0.75, 2.65], [0.18, 0.12, 0.1]);
  }
  slippers.duck(-1.52, 0.4, -1.37);
  slippers.place(level, 'Bunny slipper stowaway', [173, 0.15, 491], 1.36);

  const yarn = vignette();
  yarn.oval(coral, [0, 1.25, 0], [1.23, 1.23, 1.23]);
  for (let i = 0; i < 8; i++) {
    yarn.oval(0xff8880, [0, 1.25, 0], [1.25, 1.25, 0.06], (i * Math.PI) / 8);
  }
  yarn.duck(0, 0, -2.72, 0.9);
  yarn.place(level, 'Yarn herder', [228, 0.15, 425], -0.9);
}

function terrace(level: T.Group) {
  const beach = vignette();
  beach.block(ivory, [0, 0.08, 0], [5, 0.16, 10]);
  for (let z = -4; z <= 4; z += 2) beach.block(teal, [0, 0.16, z], [5, 0.04, 1]);
  beach.duck(0, 0.18, -2, 1.5, true);
  beach.place(level, 'Off duty lifeguard', [92, 0.15, 345], 0.55);

  const picnic = vignette();
  for (const side of [-1, 1]) {
    picnic.oval(0xeaa354, [0, 0.52, side * 0.49], [2.36, 0.52, 0.55]);
  }
  picnic.oval(0xb64327, [0, 0.81, 0], [2.8, 0.44, 0.44]);
  picnic.oval(lemon, [0, 1.22, 0], [1.5, 0.09, 0.09]);
  for (let i = 0; i < 4; i++) picnic.duck(i % 2, 0, -3 - i * 2.7, 1.1 - i * 0.14);
  picnic.place(level, 'Hot dog queue', [155, 0.15, 412], 1.1);
}

export function addFloorProps(levels: T.Group[]) {
  livingRoom(levels[1]);
  bedroom(levels[2]);
  terrace(levels[3]);
}
