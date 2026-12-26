import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { addCurledCat } from "./sleeping-cat-model.ts";
import { addIndoorAc } from "./indoor-ac.ts";
import { printSurface } from "./interior-finishes.ts";
import { furniture } from "./furniture.ts";
import { finishBox } from "./surface-materials.ts";
import type { ModelTools } from "../three-floor-model.ts";

type Point = [x: number, y: number, z: number];
const walnut = "#855337";
const honey = "#b48452";
const cream = "#e3d9c6";
const charcoal = "#393936";
const silver = "#b9b9b3";

export function addStudioFurniture(parent: THREE.Group, tools: ModelTools) {
  const { mesh, lamp } = tools;
  const { leg, cushion } = furniture(mesh);
  function group(parent: THREE.Group, name: string, position: Point) {
    const result = new THREE.Group();
    result.name = name;
    result.position.set(...position);
    parent.add(result);
    return result;
  }
  function block(parent: THREE.Group, position: Point, [w, h, d]: Point, color: string, round = 0) {
    const geometry = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
    const part = mesh(parent, geometry, color);
    part.position.set(...position);
    if (color === walnut || color === honey) finishBox(part, "wood", color);
    if (color === charcoal || color === silver) finishBox(part, "metal", color);
    return part;
  }
  function cylinder(parent: THREE.Group, [x, y, z]: Point, radius: number, height: number, color: string, bottom = radius) {
    return tools.cylinder(parent, x, z, radius, height, color, y - height / 2, bottom);
  }

  const office = group(parent, "Right office furniture", [0, 0.15, 0]);
  // The window is at the far end of the photograph (low plan Z).
  const rug = group(office, "Woven runner", [237, 0, 158]);
  const runner = mesh(rug, new THREE.CylinderGeometry(1, 1, 0.42, 80), "#a58b64");
  runner.position.y = 0.21;
  runner.scale.set(33, 1, 69.5);
  finishBox(runner, "fabric", "#a58b64");
  const threads: number[] = [];
  for (let z = -68; z <= 68; z += 1.35) {
    const x = 32.8 * Math.sqrt(1 - (z / 69) ** 2);
    threads.push(-x, 0.43, z, -x, 0.43, z + 0.27, x, 0.43, z,
      x, 0.43, z, -x, 0.43, z + 0.27, x, 0.43, z + 0.27);
  }
  const weave = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(threads, 3));
  weave.computeVertexNormals();
  mesh(rug, weave, "#b8a079").castShadow = false;

  const desk = group(office, "Studio workstation", [271, 0, 149]);
  block(desk, [0, 15.8, 0], [29, 2.2, 102], walnut, 0.45);
  for (const z of [-45, 45]) {
    for (const x of [-11.6, 11.6]) leg(desk, [x, 7.7, z], [2, 15.4, 2], charcoal, "metal");
    block(desk, [0, 2.1, z], [24, 1.6, 1.6], charcoal, 0.36);
  }

  const computer = group(desk, "Silver all-in-one computer", [3, 17, -1.5]);
  computer.rotation.y = -0.12;
  block(computer, [0, 0.44, 0], [9, 0.85, 10.5], silver, 0.4);
  block(computer, [1.5, 6, 0], [1.8, 11.8, 5.2], silver, 0.7).rotation.z = 0.18;
  block(computer, [0.8, 13.3, 0], [2.4, 17.4, 29], "#d9d7cd", 0.9);
  block(computer, [-0.48, 14.5, 0], [0.18, 13.4, 27], "#333941", 0.09);
  cylinder(computer, [2.03, 14.5, 0], 1.15, 0.11, "#6a6865").rotation.z = Math.PI / 2;
  block(desk, [-8.7, 17.3, -1.5], [6.8, 0.55, 16], "#d8d6cd", 0.24);
  for (let x = -11; x <= -6; x += 1.25) {
    block(desk, [x, 17.61, -1.5], [0.65, 0.18, 13.9], "#f2efe7").castShadow = false;
  }
  block(desk, [-7.4, 17.44, 11.6], [3.7, 0.85, 2.7], "#eae6de", 0.38);
  for (const [z, y, angle] of [[27, 17.13, 0.3], [34, 17.35, -0.25], [32, 17.58, 0.07]]) {
    block(desk, [-1, y, z], [15, 0.23, 18], "#f1e7d5").rotation.y = angle;
  }
  cylinder(desk, [10, 23.8, 20], 3.2, 13.5, "#e1dac6");
  cylinder(desk, [10, 30.57, 20], 1.6, 0.2, "#c2b9a2");
  cylinder(desk, [2, 18.5, 46], 1.9, 3.0, "#dbd4c2", 1.45);
  cylinder(desk, [2, 20.05, 46], 1.6, 0.12, "#564234");

  const chair = group(office, "Mesh studio chair", [235, 0, 148]);
  chair.rotation.y = Math.PI * 0.46;
  cylinder(chair, [0, 4.7, 0], 1.45, 7, silver);
  for (let i = 0; i < 5; i++) {
    const leg = group(chair, "", [0, 0, 0]);
    leg.rotation.y = i * Math.PI * 2 / 5;
    block(leg, [0, 2.15, 4.8], [1.6, 1.3, 9.6], silver, 0.23);
    cylinder(leg, [0, 1.22, 9.3], 1.22, 2, charcoal).rotation.z = Math.PI / 2;
  }
  cushion(chair, [0, 9.1, 0], [15, 3.1, 15], "#454641", 1.45);
  const back = group(chair, "", [0, 17.6, -6.8]);
  back.rotation.x = -0.19;
  block(back, [0, 1, 0], [15.2, 18.1, 3], charcoal, 1.45);
  cushion(back, [0, 1.5, 1.28], [12.4, 15.6, 0.75], "#585852", 0.36);
  for (const x of [-7.9, 7.9]) {
    block(chair, [x, 11.7, -1], [1.5, 5.7, 1.8], charcoal);
    block(chair, [x, 14.5, 0.2], [2.9, 1.6, 8.2], "#51504a", 0.6);
  }

  const worktable = group(office, "Window worktable", [232, 0, 56]);
  for (const x of [-23, 23]) {
    for (const z of [-6.4, 6.4]) leg(worktable, [x, 7.6, z], [2.5, 15.2, 2.5], honey);
  }
  block(worktable, [0, 16, 0], [50, 1.9, 19.5], honey, 0.3);
  const catBed = group(worktable, "Under-desk cat bed", [13, 0.1, 2.2]);
  const rim = mesh(catBed, new THREE.TorusGeometry(6.5, 1.35, 10, 28), "#6f7a61");
  rim.position.y = 1.55;
  rim.rotation.x = -Math.PI / 2;
  rim.scale.y = 1.15;
  const catPad = mesh(catBed, new THREE.SphereGeometry(1, 20, 10), "#c1c6a9");
  catPad.position.y = 0.95;
  catPad.scale.set(6, 0.85, 7.1);
  addCurledCat(catBed, mesh, 1.75, "cream");

  const cart = group(office, "Art supply cart", [200, 0, 80]);
  for (const x of [-7, 7]) for (const z of [-8, 8]) {
    block(cart, [x, 8, z], [1.25, 16, 1.25], walnut);
    cylinder(cart, [x, 0.9, z], 0.9, 1.2, charcoal).rotation.z = Math.PI / 2;
  }
  for (const y of [2.6, 8.5, 15.9]) {
    block(cart, [0, y, 0], [15.6, 1.7, 18], honey, 0.25);
    block(cart, [0, y + 0.93, 0], [11.8, 0.25, 14], "#e9dbc3").rotation.y = (y % 3 - 1) * 0.07;
  }
  for (let i = 0; i < 6; i++) {
    const book = block(i < 3 ? worktable : cart, [i < 3 ? 15 : -1, 17.1 + (i % 3) * 0.62, 1],
      [10, 0.6, 7.1], ["#e6dcc8", "#5a6660", "#ac6758"][i % 3]);
    book.rotation.y = (i % 3 - 1) * 0.17;
  }

  const cabinet = group(office, "Tall white cabinet", [278, 0, 53]);
  block(cabinet, [8.3, 18, 0], [1, 36, 22], cream);
  for (const z of [-10.5, 10.5]) block(cabinet, [0, 18, z], [17.6, 36, 1], cream);
  const bindings = ["#845340", "#394f57", "#ab8248", "#577263", "#ded0b5", "#862f32", "#454355"];
  for (let row = 0; row < 4; row++) {
    const y = 0.6 + row * 8.8;
    block(cabinet, [0, y, 0], [17.6, 1.2, 20], cream);
    for (let i = 0; i < 10; i++) {
      const height = 5 + ((i * 3 + row) % 5) * 0.52;
      block(cabinet, [-4, y + 0.6 + height / 2, i * 1.95 - 8.8], [6.8, height, 1.84],
        bindings[(row * 3 + i) % bindings.length], 0.09);
    }
  }
  const glass = new THREE.MeshStandardMaterial({ color: "#c5e0ed", transparent: true, opacity: 0.22, depthWrite: false });
  block(cabinet, [0, 36.2, 0], [19, 0.8, 23.4], honey, 0.22);
  for (const z of [-5.2, 5.2]) {
    block(cabinet, [-9, 18, z], [0.4, 33, 10], cream).material = glass;
    for (const y of [1, 35]) block(cabinet, [-9, y, z], [0.85, 2, 10], cream);
    for (const offset of [-4.7, 4.7]) block(cabinet, [-9, 18, z + offset], [0.85, 32, 0.78], cream);
    block(cabinet, [-9.55, 17.2, z * 0.2], [0.8, 3.8, 0.6], charcoal);
  }
  const ac = group(office, "Air conditioner above the cabinet", [287.9, 40, cabinet.position.z]);
  ac.rotation.y = Math.PI;
  addIndoorAc(ac, block, "right-office");

  const shade = group(office, "Linen Roman shade", [234, 0, 37.35]);
  // The lifted shade gathers in overlapping folds just below its headrail.
  block(shade, [0, 37.5, 0], [75, 1.4, 2.2], "#ece4d4", 0.35);
  for (const [y, z, width, color] of [
    [35.5, -0.3, 73.6, "#e9deca"],
    [34.1, 0.08, 73.3, "#e3d6c1"],
    [32.7, 0.4, 73, "#e7dac4"],
    [31.3, 0.7, 72.8, "#dfd0b8"],
  ] as const) {
    block(shade, [0, y, z], [width, 2.1, 1.7], color, 0.7).name = "Gathered linen fold";
  }

  const gallery = group(office, "Gallery wall and art shelves", [182.6, 0, 99]);
  const prints = [
    [4, 26, 13, 9, "tulips"], [17, 27, 15, 14, "bouquet"], [31, 27, 15, 11, "mountain"],
    [4, 10, 15, 11, "tree"], [18, 12, 11, 14, "village"], [31, 14, 7, 7, "mill"],
  ] as const;
  for (const [z, y, h, w, file] of prints) {
    block(gallery, [0.2, y, z], [0.65, h, w], "#473729");
    block(gallery, [0.57, y, z], [0.14, h - 0.75, w - 0.75], "#efe1c9");
    printSurface(gallery, `paintings/${file}`, w - 2, h - 2, [0.7, y, z]);
  }
  for (const y of [11, 18]) {
    block(gallery, [2.4, y, -16.3], [5.7, 0.75, 12], walnut);
    for (let i = 0; i < 3; i++) cylinder(gallery, [3, y + 1.3, -20 + i * 3.2], 0.8, 1.85, i % 2 ? "#b6a48a" : charcoal);
  }

  const supplies = group(office, "Watercolor shelves", [182, 0, 66]);
  const rod = cylinder(supplies, [3, 21, 0], 0.18, 19.6, silver);
  rod.rotation.x = Math.PI / 2;
  rod.name = "Metal paint rail";
  const pigments = ["#96354c", "#e76732", "#e8b533", "#559468", "#178e94", "#325696", "#735487", "#633e30"];
  pigments.forEach((color, i) => {
    const tube = group(supplies, "Hanging watercolor tube", [3, 21, (i - 3.5) * 2.1]);
    tube.rotation.x = Math.sin(i * 5) * 0.08;
    block(tube, [0, -0.28, 0], [0.48, 1, 0.32], charcoal, 0.1);
    block(tube, [0, -0.8, 0], [0.28, 0.32, 1.55], silver, 0.08);
    block(tube, [0, -2.35, 0], [0.94, 3, 1.48], "#faf5eb", 0.38);
    block(tube, [0, -2.74, 0], [0.99, 1.12, 1.52], color, 0.18);
    cylinder(tube, [0, -3.96, 0], 0.47, 0.54, silver, 0.29);
    cylinder(tube, [0, -4.4, 0], 0.35, 0.5, charcoal);
  });
  for (const y of [23, 32]) {
    block(supplies, [3, y, 0], [6, 0.8, 24], honey, 0.16);
    for (const z of [-9, 9]) block(supplies, [1.6, y - 1.6, z], [3, 2.4, 0.7], walnut);
    cylinder(supplies, [3, y + 2, 8], 1.65, 3.2, cream, 1.3);
    for (let i = -2; i <= 2; i++) {
      const brush = group(supplies, "Brush", [3, y + 2, 8 + i * 0.35]);
      brush.rotation.x = i * 0.17;
      cylinder(brush, [0, 2.3, 0], 0.13, 4.6, walnut);
      cylinder(brush, [0, 4.6, 0], 0.22, 0.9, "#bcbab2");
      cylinder(brush, [0, 5.6, 0], 0.03, 1.1, charcoal, 0.22);
    }
    block(supplies, [3, y + 0.8, -3], [4.8, 0.8, 14], cream, 0.2);
    bindings.forEach((pigment, i) => {
      block(supplies, [3, y + 1.25, i * 1.9 - 8.7], [3.7, 0.25, 1.6], pigment, 0.12);
    });
  }
  for (const [file, x, z, w, h, tilt] of [
    ["mountain", 279, 236.13, 15, 21, 0.21],
    ["field", 261, 236.38, 17, 14, 0.3],
    ["bouquet", 275, 219, 12, 14, Math.PI / 2],
  ] as const) {
    const frame = group(office, `Floor painting: ${file}`, [x, 0.5 * Math.sin(tilt), z]);
    frame.rotation.set(tilt, Math.PI, 0);
    block(frame, [0, h / 2, 0], [w, h, 1], walnut, 0.12);
    block(frame, [0, h / 2, 0.5], [w - 1, h - 1, 0.15], "#fff7e6");
    printSurface(frame, `paintings/${file}`, w - 2, h - 2, [0, h / 2, 0.59], 0);
  }
  addPalm(office, [201, 0, 201], 1);
  addPalm(office, [277, 0, 82], 0.62);
  lamp(office, 249, 57, 34);
  lamp(office, 256, 150, 34);

  function addPalm(parent: THREE.Group, position: Point, scale: number) {
    const palm = group(parent, "Potted palm", position);
    palm.scale.setScalar(scale);
    cylinder(palm, [0, 5, 0], 6.2, 10, "#d9d1c1", 4.9);
    cylinder(palm, [0, 10, 0], 6.35, 0.8, "#e9e0cf");
    cylinder(palm, [0, 10.45, 0], 5.45, 0.25, "#584938");
    for (let i = 0; i < 7; i++) {
      const frond = group(palm, "", [0, 0, 0]);
      frond.rotation.y = i * 2.4;
      const reach = 13 + i % 3 * 1.3;
      const rise = 24 + i % 4 * 3;
      const path = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 10.4, 0), new THREE.Vector3(0, rise + 14, reach * 0.4),
        new THREE.Vector3(0, rise - 2, reach),
      );
      mesh(frond, new THREE.TubeGeometry(path, 10, 0.28, 5, false), "#68704a");
      const greens = ["#4c6938", "#6a8145", "#839355"];
      const leaflets: number[] = [];
      for (let n = 0; n < 8; n++) {
        const t = 0.34 + n * 0.078;
        const { y, z } = path.getPoint(t);
        const width = (4 + Math.sin(n / 7 * Math.PI) * 3) * (1 - n * 0.07);
        for (const sign of [-1, 1]) {
          const a = [0, y, z];
          const b = [sign * width * 0.55, y + 0.8, z + 0.8];
          const c = [sign * width, y - 2.1, z + 2.4];
          const d = [sign * width * 0.43, y - 0.44, z + 1.95];
          // Both sides are visible in the cutaway and cast a leaf-shaped shadow.
          leaflets.push(...a, ...b, ...d, ...b, ...c, ...d, ...a, ...d, ...b, ...b, ...d, ...c);
        }
      }
      const leaves = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(leaflets, 3));
      leaves.computeVertexNormals();
      mesh(frond, leaves, greens[i % greens.length]);
    }
  }
}
