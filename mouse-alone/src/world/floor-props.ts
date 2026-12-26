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
  remote.place(level, 'TV remote', [144, 0.57, 449], -1.32);

  for (const issue of [
    { name: 'Sunrise', x: 117, z: 401, yaw: 0.32, cover: teal, sun: lemon },
    { name: 'Sunset', x: 123, z: 405, yaw: -0.21, cover: coral, sun: ivory },
  ]) {
    const magazine = vignette();
    magazine.block(ivory, [0, 0.06, 0], [4, 0.12, 5.2]);
    magazine.block(issue.cover, [0, 0.14, 0], [4, 0.04, 5.2]);
    magazine.block(ivory, [-0.4, 0.17, -1.95], [2.6, 0.02, 0.5]);
    magazine.oval(issue.sun, [0.55, 0.16, 0.15], [1.12, 0.03, 1.12]);
    magazine.oval(ink, [-0.55, 0.16, 1.28], [1.25, 0.05, 0.92]);
    magazine.place(level, `${issue.name} art magazine`, [issue.x, 0.15, issue.z], issue.yaw);
  }
}

function bedroom(level: T.Group) {
  const box = vignette();
  box.block(0xc89158, [0, 1.25, 0], [5.2, 2.5, 4]);
  box.block(0xe4b879, [0, 2.14, 0], [5.24, 0.8, 0.75]);
  box.block(ivory, [1.15, 2.52, 1.15], [1.8, 0.05, 1]);
  for (const x of [0.6, 0.75, 1, 1.3, 1.45, 1.65]) {
    box.block(ink, [x, 2.55, 1.15], [0.07, 0.02, 0.6]);
  }
  box.place(level, 'Cardboard parcel', [173, 0.15, 491], 1.36);

  const fish = vignette();
  fish.oval(teal, [0, 0.48, 0], [1.65, 0.48, 0.85]);
  for (const side of [-1, 1]) {
    fish.oval(teal, [-1.7, 0.3, side * 0.34], [0.55, 0.3, 0.45]);
  }
  fish.oval(ivory, [0.96, 0.84, 0], [0.26, 0.1, 0.26]);
  fish.oval(ink, [1, 0.93, 0], [0.13, 0.06, 0.13]);
  fish.place(level, 'Catnip fish', [228, 0.15, 425], -0.9);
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
