import * as T from 'three';
import type { Box } from './domus/floorplan-data.ts';
import { entranceFoot, rise, shaft, skirtWidth } from '../config/game.ts';
import { addTrim } from './trim.ts';
import { balconyLintel, entranceLanding } from './domus/example-home/room-layout.ts';
import { finishBox, surfaceMaterial } from './domus/example-home/surface-materials.ts';

const plaster = 0xe3c9aa;
const ceiling = rise - 2;
function block(
  parent: T.Group,
  [x, z, r, b]: Box,
  bottom: number,
  top: number,
  color: number,
  finish: 'wood' | 'plaster' = 'plaster',
) {
  const mesh = new T.Mesh(new T.BoxGeometry(r - x, top - bottom, b - z), surfaceMaterial(finish, color));
  mesh.position.set((x + r) / 2, (top + bottom) / 2, (z + b) / 2);
  finishBox(mesh, finish, color);
  mesh.castShadow = mesh.receiveShadow = true;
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
    if (!['Hallway', 'Landing', 'Roof stairs'].includes(part.name)) continue;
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
const infill: [Box, number, number?][][] = [
  [
    [[103, 19, 109, 113], 0],
    [[52, 171, 103, 178], 0],
  ],
  [
    [[81, 568, 129, 574], 36, 13],
    [[146, 568, 189, 574], 36],
    [[228, 568, 266, 574], 43, 13],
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
    [[163, 576, 196, 581], 43, 20],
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
    const fireplaceWall = index === 1 && x === 67;
    finishBox(part, 'plaster', fireplaceWall ? 0xeee1cb : plaster);
  }
  for (const [bounds, base, sill] of infill[index]) {
    block(level, bounds, base, height, plaster);
    if (sill) block(level, bounds, 0, sill, plaster);
  }
  if (index === 1) block(level, [66, 81, 294, 87], balconyLintel, height, plaster);
  if (index === 2) {
    block(level, [86, 29, 159, 35], 0, 7, plaster);
    // Pitched wall returns on either side of the window recess.
    const pitch = new T.Shape();
    pitch.moveTo(0, 12);
    pitch.lineTo(34, height);
    pitch.lineTo(0, height);
    pitch.closePath();
    for (const [left, right] of [
      [70, 158],
      [201, 275],
    ]) {
      const slope = new T.Mesh(
        new T.ExtrudeGeometry(pitch, { depth: right - left, bevelEnabled: false }),
        surfaceMaterial('plaster', plaster),
      );
      slope.rotation.y = Math.PI / 2;
      slope.position.set(left, 0, 550);
      finishBox(slope, 'plaster', plaster);
      slope.castShadow = slope.receiveShadow = true;
      slope.name = 'Sloped bedroom wall';
      level.add(slope);
    }
  }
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

function flight(level: T.Group, destination: T.Group, incomingPivot?: number) {
  const [x, z, r, back] = opening(level);
  const b = incomingPivot === undefined ? entranceLanding : back;
  const count = 32,
    winders = 7,
    straight = count - winders,
    run = (b - z) / count,
    step = rise / count / level.scale.y;
  const pivot = b - run * straight;
  const bend = x + (r - x) * 0.4;
  const stairs = new T.Group();
  stairs.name = 'Oak staircase';
  level.add(stairs);
  const inner = r - skirtWidth / level.scale.x;
  const height = rise / level.scale.y;
  const length = Math.hypot(height, b - z);
  const thickness = 2 * step;
  const board = block(stairs, [inner, -length / 2, r, length / 2], -thickness, 0, 0xffd68a, 'wood');
  board.name = 'Maple skirt board';
  board.userData.skirt = true;
  board.position.set((inner + r) / 2, height / 2 + 0.15 / level.scale.y, (b + z) / 2);
  board.rotation.x = Math.atan2(height, b - z);
  board.translateY(-thickness / 2);
  const elevation = (depth: number) => ((b - depth) * step) / run;
  function incline(mesh: T.Mesh) {
    mesh.geometry.applyMatrix4(new T.Matrix4().makeShear(0, 0, 0, 0, 0, -step / run));
    mesh.position.y += elevation(mesh.position.z);
    mesh.userData.convex = true;
  }
  const soffit = block(stairs, [x, z, r, b], -3 * step, -0.5 * step, plaster);
  soffit.name = 'Plaster stair soffit';
  incline(soffit);
  const edge = new T.InstancedMesh(
    new T.BoxGeometry(r - x, 0.1, 0.18),
    surfaceMaterial('wood', 0xe3b678),
    count + winders,
  );
  finishBox(edge, 'wood', 0xe3b678);
  edge.name = 'Oak tread edges';
  edge.userData.decorative = true;
  edge.receiveShadow = true;
  stairs.add(edge);
  function nosing(index: number, left: number, start: number, right: number, end: number, top: number) {
    const transform = new T.Matrix4().makeRotationY(Math.atan2(start - end, right - left));
    transform.scale(new T.Vector3(Math.hypot(right - left, start - end) / (r - x), 1, 1));
    transform.setPosition((left + right) / 2, top - 0.03, (start + end) / 2 - 0.07);
    edge.setMatrixAt(index, transform);
  }
  const finishHeight = (0.15 * destination.scale.y) / level.scale.y;
  for (let i = 0; i < count; i++) {
    const end = b - i * run;
    const top = (i + 1) * step + (i === count - 1 ? finishHeight : 0);
    const color = i % 2 ? 0xa56539 : 0xb67746;
    const left = i < straight ? x : bend;
    block(stairs, [left, end - run, inner, end], top - 2 * step, top, color, 'wood');
    nosing(i, left, end, inner, end, top);
    if (i < straight) continue;
    const outline = [
      new T.Vector2(x, -pivot),
      new T.Vector2(bend, -end),
      new T.Vector2(bend, run - end),
    ];
    if (i === count - 1) outline.push(new T.Vector2(x, -z));
    const geometry = new T.ExtrudeGeometry(new T.Shape(outline), {
      depth: 2 * step,
      bevelEnabled: false,
    }).rotateX(-Math.PI / 2);
    const tread = new T.Mesh(geometry);
    tread.position.y = top - 2 * step;
    finishBox(tread, 'wood', color);
    tread.castShadow = tread.receiveShadow = true;
    tread.userData.convex = true;
    stairs.add(tread);
    if (i > straight) {
      const support = new T.Mesh(geometry.clone());
      const positions = support.geometry.attributes.position;
      for (let j = 0; j < positions.count; j++) {
        const bottom = elevation(positions.getZ(j)) - 2.5 * step;
        positions.setY(j, positions.getY(j) < step ? bottom : tread.position.y);
      }
      support.geometry.computeVertexNormals();
      finishBox(support, 'plaster', plaster);
      support.castShadow = support.receiveShadow = true;
      support.userData.convex = true;
      stairs.add(support);
    }
    nosing(count + i - straight, x, pivot, bend, end, top);
  }
  block(level, [r - 0.35, z, r + 0.35, b], 0, ceiling / level.scale.y, plaster);
  if (incomingPivot === undefined) {
    block(level, [x - 0.35, z, x + 0.35, b], 0, ceiling / level.scale.y, plaster);
  } else {
    const fence = new T.Group();
    fence.name = 'White wooden stair fence';
    stairs.add(fence);
    const white = 0xfffaf0;
    const start = (incomingPivot - level.position.z) / level.scale.z;
    block(fence, [x - 1, start, x, b], 0, 2, white, 'wood');
    const side = x + 1;
    const railHeight = 17 + step;
    for (let i = 0; i < straight; i += 2) {
      const center = b - run * (i + 0.5);
      const half = i % 6 === 0 ? 0.9 : 0.55;
      const base = (i + 1) * step;
      block(
        fence,
        [side - half, center - half, side + half, center + half],
        base,
        base + 18,
        white,
        'wood',
      );
    }
    const rail = block(fence, [x, pivot, x + 2, b], railHeight, railHeight + 2, white, 'wood');
    rail.name = 'White stair handrail';
    incline(rail);
  }
  return level.position.z + pivot * level.scale.z;
}

export function connect(levels: T.Group[]) {
  const [entrance, living, , roof] = levels;
  entrance.position.set(199, -rise, entranceFoot - entranceLanding * entrance.scale.z);
  roof.position.set(55, 2 * rise, 134);
  // Slide the glazed doors apart so the hall is accessible from the lounge.
  const doors = living.getObjectByName('White glazed double doors to staircase')!;
  for (const leaf of doors.children) if (leaf.name === 'Glazed door leaf') leaf.position.x *= 2;
  let incomingPivot: number | undefined;
  levels.forEach((level, i) => {
    if (i > 0) cutFloor(level, i);
    if (i < 3) {
      enclose(level, i);
      incomingPivot = flight(level, levels[i + 1], incomingPivot);
    }
    addTrim(level, i, infill[i] ?? [], opening(level));
  });
}
