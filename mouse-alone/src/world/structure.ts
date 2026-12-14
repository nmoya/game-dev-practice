import * as T from 'three';
import type { Box } from './domus/floorplan-data.ts';
import { rise, shaft } from '../config/game.ts';

const plaster = 0xe3c9aa;
const ceiling = rise - 2;
function block(parent: T.Group, [x, z, r, b]: Box, bottom: number, top: number, color: number) {
  const mesh = new T.Mesh(
    new T.BoxGeometry(r - x, top - bottom, b - z),
    new T.MeshStandardMaterial({ color }),
  );
  mesh.position.set((x + r) / 2, (top + bottom) / 2, (z + b) / 2);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Convert the shared world-space stairwell into each plan's own drawing units.
function opening(level: T.Group): Box {
  const { x, z } = level.position;
  const s = level.scale.x;
  return [(shaft[0] - x) / s, (shaft[1] - z) / s, (shaft[2] - x) / s, (shaft[3] - z) / s];
}
function surround(
  parent: T.Group,
  [x, z, r, b]: Box,
  [left, front, right, back]: Box,
  bottom: number,
  top: number,
  color: number,
) {
  block(parent, [x, z, left, b], bottom, top, color);
  block(parent, [right, z, r, b], bottom, top, color);
  block(parent, [left, z, right, front], bottom, top, color);
  block(parent, [left, back, right, b], bottom, top, color);
}

function cutFloor(level: T.Group, index: number) {
  const hole = opening(level);
  const [x, z, r, b] = hole;
  for (const part of [...level.children]) {
    if (!(part instanceof T.Mesh)) continue;
    if (part.geometry instanceof T.BoxGeometry && part.position.y < 0) {
      const { width, depth } = part.geometry.parameters;
      const left = part.position.x - width / 2,
        front = part.position.z - depth / 2;
      if (left > x || front > z || left + width < r || front + depth < b) continue;
      level.remove(part);
      // Domus uses two superimposed slabs. Only retain the finished one.
      if (part.position.y === -1)
        surround(
          level,
          [left, front, left + width, front + depth],
          hole,
          -1 / level.scale.y,
          0,
          part.material.color.getHex(),
        );
    }
    if (
      !['Hallway', 'Continuous parquet beneath room thresholds', 'Landing', 'Roof stairs'].includes(
        part.name,
      )
    )
      continue;
    const shape = part.geometry.parameters.shapes as T.Shape;
    const path = new T.Path();
    path.moveTo(x, -z);
    path.lineTo(x, -b);
    path.lineTo(r, -b);
    path.lineTo(r, -z);
    path.closePath();
    shape.holes.push(path);
    part.geometry = new T.ShapeGeometry(shape);
    if (index === 3) part.material = (level.getObjectByName('Roof') as T.Mesh).material;
  }
}

// Lintels close the space above doors and glazed openings without filling them.
const infill: [Box, number][][] = [
  [
    [[103, 19, 109, 113], 0],
    [[52, 171, 103, 178], 0],
  ],
  [
    [[66, 81, 294, 87], 35.9],
    [[146, 568, 189, 574], 36],
    [[204, 342, 210, 406], 36],
    [[212, 316, 236, 322], 35],
    [[227, 457, 252, 462], 35],
  ],
  [
    [[142, 247, 173, 252], 35],
    [[190, 247, 222, 252], 35],
    [[129, 259, 133, 282], 35],
    [[244, 262, 250, 285], 35],
    [[199, 329, 205, 353], 35],
    [[216, 401, 243, 407], 35],
    [[245, 241, 291, 248], 0], // Marilia's office / boiler room
    [[199, 393, 205, 401], 0],
    [[158, 550, 163, 581], 0],
    [[196, 550, 201, 581], 0],
    [[163, 576, 196, 581], 0],
  ],
];
function enclose(level: T.Group, index: number) {
  const fixtures = level.getObjectByName('Walls and fixtures') as T.Group;
  const height = ceiling / level.scale.y;
  for (const part of [...fixtures.children]) {
    if (part.name === 'Entrance staircase') {
      fixtures.remove(part);
      continue;
    }
    if (!(part instanceof T.Mesh) || !(part.geometry instanceof T.BoxGeometry)) continue;
    const { width, depth, height: h } = part.geometry.parameters;
    const { x, y, z } = part.position;
    // Replace both short decorative stair runs, leaving floor accents intact.
    if ((index === 1 && width === 34 && depth === 12) || (index === 2 && width === 41 && depth === 12)) {
      fixtures.remove(part);
      continue;
    }
    if (h <= 2 || (index === 2 && x === 123 && z === 42)) continue;
    const base = y - h / 2;
    part.scale.y = (height - base) / h;
    part.position.y = (height + base) / 2;
    part.material = new T.MeshStandardMaterial({ color: plaster });
  }
  for (const [bounds, base] of infill[index]) {
    block(level, bounds, base, height, plaster);
  }
  if (index === 2) block(level, [86, 29, 159, 35], 0, 7, plaster); // Office window sill
  const lid = new T.Group();
  lid.name = 'Ceiling';
  level.add(lid);
  const footprint: Box[] = [
    [103, 13, 187, 318],
    [64, 81, 296, 574],
    [64, 29, 296, 581],
  ];
  surround(lid, footprint[index], opening(level), height, (rise - 1) / level.scale.y, 0xfff3de);
  if (index === 0) block(lid, [49, 171, 103, 318], height, (rise - 1) / level.scale.y, 0xfff3de);
}

function flight(level: T.Group) {
  const [x, z, r, b] = opening(level);
  const count = 32,
    run = (b - z) / count,
    step = rise / count / level.scale.y;
  const stairs = new T.Group();
  stairs.name = 'Oak staircase';
  level.add(stairs);
  for (let i = 0; i < count; i++) {
    const end = b - i * run;
    const top = (i + 1) * step;
    block(stairs, [x, end - run, r, end], top - 2 * step, top, i % 2 ? 0xa56539 : 0xb67746);
    block(stairs, [x, end - 0.18, r, end], top - 0.09, top + 0.01, 0xe3b678);
  }
  // Guard the long edges while leaving both landings open.
  for (const side of [x, r])
    block(level, [side - 0.35, z, side + 0.35, b], 0, ceiling / level.scale.y, plaster);
}

export function connect(levels: T.Group[]) {
  const [entrance, living, upper, roof] = levels;
  entrance.position.set(199, -rise, 344);
  roof.position.set(55, 2 * rise, 134);
  // Slide the glazed doors apart so the hall is accessible from the lounge.
  const doors = living.getObjectByName('White glazed double doors to staircase')!;
  for (const leaf of doors.children) if (leaf.name === 'Glazed door leaf') leaf.position.x *= 2;
  levels.forEach((level, i) => {
    if (i > 0) cutFloor(level, i);
    if (i < 3) {
      enclose(level, i);
      flight(level);
    }
  });
  // Folded quilt at the foot of the double bed, in bedroom-local coordinates.
  for (let i = 0; i < 10; i++) {
    const x = 161 + i * 2.5;
    block(upper, [x, 473, x + 2.5, 486], 0, (10 - i) * 1.45, i % 2 ? 0xb78674 : 0xcca194);
  }
}
