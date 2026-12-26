import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Box } from './domus/floorplan-data.ts';
import { finishBox, surfaceMaterial } from './domus/example-home/surface-materials.ts';
import { entranceLanding } from './domus/example-home/room-layout.ts';
import { rise } from '../config/game.ts';

export const ivory = 0xfff3dc;
const linen = 0xead8bb;
const oak = 0xb77b48;
const brass = 0xbd9054;

export function addTrim(level: T.Group, index: number, infill: [Box, number, number?][], shaft: Box) {
  const batches = new Map<T.Material, T.BoxGeometry[]>();
  const unit = 1 / level.scale.x;
  function board([x, z, r, b]: Box, bottom: number, top: number, tint: number) {
    const kind = tint === brass ? 'metal' : 'wood';
    const material = surfaceMaterial(kind, tint);
    const geometry = new T.BoxGeometry(r - x, top - bottom, b - z);
    geometry.translate((x + r) / 2, (bottom + top) / 2, (z + b) / 2);
    finishBox(new T.Mesh(geometry, material), kind, tint);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material)!.push(geometry);
    return geometry;
  }

  function skirt(bounds: Box, climb = 0) {
    const body = board(bounds, 0.06, 1.65 * unit, linen);
    const cap = board(bounds, 1.65 * unit, 1.95 * unit, ivory);
    if (climb) {
      const [, front, , back] = bounds;
      const slope = climb / (back - front);
      const incline = new T.Matrix4().makeShear(0, 0, 0, 0, 0, -slope).setPosition(0, back * slope, 0);
      body.applyMatrix4(incline);
      cap.applyMatrix4(incline);
    }
  }
  function threshold(bounds: Box) {
    const [x, z, r, b] = bounds;
    board(bounds, 0.08, 0.15 + 0.07 * unit, oak);
    const horizontal = r - x > b - z;
    const inset = 0.24 * unit;
    board(
      horizontal ? [x, b - 2 * inset, r, b - inset] : [r - 2 * inset, z, r - inset, b],
      0.15 + 0.07 * unit,
      0.15 + 0.085 * unit,
      brass,
    );
  }

  function casing([x, z, r, b]: Box, top: number, sill = 0) {
    const horizontal = r - x > b - z;
    const [start, end, front, back] = horizontal ? [x, r, z, b] : [z, b, x, r];
    function piece(a: number, c: number, low: number, high: number, depth: number, tint: number) {
      const near = front - depth;
      const far = back + depth;
      board(horizontal ? [a, near, c, far] : [near, a, far, c], low, high, tint);
    }
    const width = 1.3;
    piece(start - width, start + 0.24, sill || 0.06, top, 0.72, ivory);
    piece(end - 0.24, end + width, sill || 0.06, top, 0.72, ivory);
    piece(start - width, end + width, top, top + width, 0.72, ivory);
    piece(start - 1.6, end + 1.6, top + width, top + 1.6, 0.88, linen);
    if (sill) {
      piece(start - 1.6, end + 1.6, sill - 1.25, sill + 0.06, 1.55, oak);
    } else {
      threshold([x, z, r, b]);
    }
  }

  for (const [bounds, top, sill] of infill) {
    if (top) casing(bounds, top, sill);
  }
  const [, head, wall, foot] = shaft;
  const edge = wall - 0.5 * unit;
  if (index < 3) {
    const end = index === 0 ? entranceLanding : foot;
    skirt([edge, head, wall, end], rise * unit);
    if (index > 0) skirt([edge, end, 290.5, end + 0.5]);
  }
  if (index > 0) {
    skirt([edge, head - 0.5 * unit, index === 3 ? wall + unit : 290.5, head]);
  }
  if (index === 0) {
    skirt([56, 178, 57, 312]);
    skirt([57, 178, 59, 179]);
    skirt([100, 178, 103, 179]);
    skirt([102, 179, 103, entranceLanding]);
    skirt([102, entranceLanding, shaft[0], entranceLanding + 1]);
    skirt([edge, entranceLanding, 180, entranceLanding + 1]);
    skirt([179, entranceLanding + 1, 180, 312]);
    skirt([56, 312, 180, 313]);
    threshold([59, 180, 100, 183]);
    threshold([shaft[0], entranceLanding, edge, entranceLanding + 0.95]);
    board([58, 178, 101, 182], 78.15, 79.35, oak);
  }
  if (index === 1) {
    skirt([70, 87, 70.5, 567.5]);
    skirt([70, 567.5, 146, 568]);
    skirt([189, 567.5, 204, 568]);
    skirt([203.5, 256, 204, 342]);
    skirt([203.5, 406, 204, 567.5]);
    skirt([210, 276.5, 291, 277]);
    skirt([210, 282, 291, 282.5]);
    skirt([210, 282.5, 210.5, 315.5]);
    skirt([210, 315.5, 212, 316]);
    skirt([236, 315.5, 291, 316]);
    skirt([236, 322, 291, 322.5]);
    skirt([210, 322, 210.5, 342]);
    skirt([210.5, 322, 212, 322.5]);
    skirt([210, 406, 210.5, 456.5]);
    skirt([210, 456.5, 227, 457]);
    skirt([252, 456.5, 291, 457]);
    skirt([210, 462, 227, 462.5]);
    skirt([252, 462, 291, 462.5]);
    skirt([210, 462.5, 210.5, 567.5]);
    skirt([210, 567.5, 291, 568]);
    for (const [z, b] of [
      [87, 276.5],
      [282.5, 315.5],
      [322.5, 456.5],
      [462.5, 567.5],
    ]) {
      skirt([290.5, z, 291, b]);
      board([289.9, z, 290.5, b], 0.05, 0.24, oak);
    }
    for (const [x, r] of [
      [70, 146],
      [189, 204],
      [210, 291],
    ]) {
      board([x, 566.9, r, 567.5], 0.05, 0.23, oak);
    }
    board([70, 85.65, 291, 88.1], 0.05, 0.23, oak);
    board([210, 455.9, 291, 457], 0.05, 0.23, oak);
    board([210, 275.9, 291, 276.5], 0.05, 0.23, oak);
  }
  if (index === 2) {
    casing([86, 29, 159, 35], 37, 7);
    casing([197, 29, 271, 35], 36.75, 6.75);
    skirt([70, 35, 177, 35.5]);
    skirt([182, 35, 291, 35.5]);
    skirt([176.5, 35.5, 177, 246.5]);
    skirt([182, 35.5, 182.5, 246.5]);
    skirt([70, 35.5, 70.5, 246.5]);
    skirt([290.5, 35.5, 291, 240.5]);
    skirt([245, 240.5, 291, 241]);
    for (const [x, r] of [
      [70, 142],
      [173, 190],
      [222, 245],
    ]) {
      skirt([x, 246.5, r, 247]);
      skirt([x, 252, r, 252.5]);
    }
    for (const [z, b] of [
      [252.5, 288],
      [294, 387],
      [393, 550],
    ])
      skirt([70, z, 70.5, b]);
    for (const [z, b] of [
      [252.5, 259],
      [282, 287.5],
    ]) {
      skirt([128.5, z, 129, b]);
      skirt([133, z, 133.5, b]);
    }
    skirt([250, 248, 291, 248.5]);
    skirt([250, 290.5, 291, 291]);
    skirt([244, 297, 291, 297.5]);
    skirt([290.5, 248.5, 291, 290.5]);
    skirt([290.5, 297.5, 291, 400.5]);
    skirt([243.5, 252.5, 244, 262]);
    skirt([243.5, 285, 244, 297]);
    skirt([250, 248.5, 250.5, 262]);
    skirt([250, 285, 250.5, 290.5]);
    skirt([70.5, 287.5, 129, 288]);
    skirt([133, 287.5, 205, 288]);
    skirt([70.5, 294, 199, 294.5]);
    skirt([70.5, 386.5, 199, 387]);
    skirt([198.5, 294.5, 199, 329]);
    skirt([198.5, 353, 199, 386.5]);
    skirt([205, 288, 205.5, 329]);
    skirt([205, 353, 205.5, 400.5]);
    skirt([205, 400.5, 216, 401]);
    skirt([243, 400.5, 291, 401]);
    skirt([70.5, 393, 199, 393.5]);
    skirt([198.5, 393.5, 199, 407]);
    skirt([199, 407, 216, 407.5]);
    skirt([243, 407, 275, 407.5]);
    skirt([274.5, 407.5, 275, 549.5]);
    skirt([70.5, 549.5, 158, 550]);
    skirt([201, 549.5, 275, 550]);
    skirt([163, 550, 163.5, 575.5]);
    skirt([195.5, 550, 196, 575.5]);
    skirt([163, 575.5, 196, 576]);
    for (const [x, r] of [
      [70, 177],
      [182, 291],
    ])
      board([x, 35.5, r, 36.1], 0.05, 0.23, oak);
    board([176, 36.1, 176.5, 246.5], 0.05, 0.23, oak);
    board([289.9, 36.1, 290.5, 401], 0.05, 0.23, oak);
    board([70, 245.9, 245, 247], 0.05, 0.24, oak);
  }
  if (index === 3) {
    for (const bounds of [
      [14.95, 14.95, 325.05, 18],
      [14.95, 458, 325.05, 461.05],
      [14.95, 18, 18, 185],
      [14.95, 263, 18, 458],
      [322, 18, 325.05, 175],
      [322, 211, 325.05, 458],
      [257, 293, 322, 298],
      [257, 418, 322, 423],
      [257, 298, 262, 418],
    ] satisfies Box[])
      board(bounds, -0.5, 0.2, oak);
  }
  if (index > 0) {
    const lip = 0.035 * unit;
    const [left, front, right, back] = shaft;
    const x = left + lip,
      z = front + lip,
      r = right - lip,
      b = back - lip;
    board([x, z - unit, r, z], -unit + lip, 0.21, oak);
    board([x, b, r, b + unit], -unit + lip, 0.21, oak);
    for (const edge of [x - unit, r])
      board([edge, z - unit, edge + unit, b + unit], -unit + lip, 0.21, oak);
  }
  for (const [material, boards] of batches) {
    const mesh = new T.Mesh(mergeGeometries(boards), material);
    mesh.name = 'Architectural trim';
    mesh.userData.decorative = true;
    mesh.receiveShadow = true;
    level.add(mesh);
  }
}
