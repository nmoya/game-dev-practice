import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { addCurledCat } from "./sleeping-cat-model.ts";
import { addIndoorAc } from "./indoor-ac.ts";
import { printSurface, trainMatrix } from "./interior-finishes.ts";
import { finishBox } from "./surface-materials.ts";
import { furniture } from "./furniture.ts";

type MeshFactory = (group: THREE.Group, geometry: THREE.BufferGeometry, color: string) => THREE.Mesh;
type Point = [x: number, y: number, z: number];
const walnut = "#8c5130";
const edge = "#aa6538";
const darkWood = "#563725";
const steel = "#303238";
const leather = "#e3bc88";
const piping = "#fadba9";

export function addOfficeFurniture(parent: THREE.Group, mesh: MeshFactory) {
  const office = new THREE.Group();
  office.name = "Left office furniture";
  office.position.y = 0.15;
  parent.add(office);

  function group(parent: THREE.Group, name: string, position: Point, angle = 0) {
    const part = new THREE.Group();
    part.name = name;
    part.position.set(...position);
    part.rotation.y = angle;
    parent.add(part);
    return part;
  }

  function part(parent: THREE.Group, geometry: THREE.BufferGeometry, color: string, position: Point) {
    const result = mesh(parent, geometry, color);
    result.position.set(...position);
    return result;
  }

  function box(parent: THREE.Group, position: Point, [w, h, d]: Point, color: string, round = 0) {
    const item = part(parent, round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d), color, position);
    if (color === walnut || color === darkWood) finishBox(item, "wood", color);
    if (color === steel) finishBox(item, "metal", color);
    return item;
  }

  function cylinder(parent: THREE.Group, position: Point, radius: number, height: number, color: string, bottom = radius) {
    return part(parent, new THREE.CylinderGeometry(radius, bottom, height, 16), color, position);
  }

  function ellipsoid(parent: THREE.Group, position: Point, scale: Point, color: string) {
    const result = part(parent, new THREE.SphereGeometry(1, 10, 6), color, position);
    result.scale.set(...scale);
    return result;
  }

  function plant(parent: THREE.Group, position: Point, scale = 1) {
    const pot = group(parent, "Potted plant", position);
    pot.scale.setScalar(scale);
    cylinder(pot, [0, 2.4, 0], 4.5, 4.8, "#a26340", 3.2);
    cylinder(pot, [0, 4.6, 0], 4.7, 0.7, "#b47d54");
    cylinder(pot, [0, 5, 0], 3.9, 0.25, "#493825");
    const greens = ["#889345", "#667a31", "#a9a947", "#52723e"];
    for (let i = 0; i < 13; i++) {
      const angle = i * 2.4;
      const stem = group(pot, "", [0, 6 + (i % 3) * 1.5, 0], angle);
      ellipsoid(stem, [0, 2, 4], [1.35, 0.4, 4.6], greens[i % greens.length]).rotation.x = -0.4;
      ellipsoid(stem, [0, 2.65, 7], [0.85, 0.28, 2.8], greens[(i + 1) % greens.length]).rotation.x = 0.3;
    }
  }

  const curtains = group(office, "Open linen window curtains", [0, 0, 39.7]);
  const rod = cylinder(curtains, [122.8, 38.6, 0], 0.55, 85.6, darkWood);
  rod.rotation.z = Math.PI / 2;
  for (const x of [81.5, 164]) box(curtains, [x, 38.6, -1.8], [0.95, 1, 3.6], darkWood, 0.22);
  for (const [center, side] of [[89.1, -1], [156.7, 1]]) {
    const across = 32;
    const down = 14;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= down; row++) {
      const fall = row / down;
      const width = 12.1 + 4.6 * fall ** 1.6;
      for (let col = 0; col <= across; col++) {
        const u = col / across;
        const phase = 2 * Math.PI * (u * 3.25 + 0.12 * fall + 0.1 * Math.sin(u * Math.PI));
        const fold = Math.sin(phase);
        positions.push(
          center + (u - 0.5) * width + side * 0.7 * Math.sin(Math.PI * fall),
          37.4 - 36.2 * fall + 0.4 * fall ** 4 * (1 + fold),
          (0.55 + 1.12 * fall) * fold + 0.42 * Math.sin(Math.PI * fall),
        );
        if (row < down && col < across) {
          const a = row * (across + 1) + col;
          const b = a + across + 1;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    const fabric = new THREE.BufferGeometry();
    fabric.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    fabric.setIndex(indices);
    fabric.computeVertexNormals();
    const panel = part(curtains, fabric, "#e1cbb0", [0, 0, 0]);
    panel.name = "Pleated linen curtain panel";
    panel.material = (panel.material as THREE.Material).clone();
    panel.material.side = THREE.DoubleSide;
    for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) {
      const ring = part(curtains, new THREE.TorusGeometry(0.7, 0.13, 6, 12), "#786653", [center + x, 38.18, 0]);
      ring.rotation.y = Math.PI / 2;
    }
  }

  const bookcase = group(office, "Walnut bookcase", [78.5, 0, 214]);
  box(bookcase, [-5.2, 22.8, 0], [1.7, 45.6, 38], darkWood);
  for (const z of [-18.5, 18.5]) box(bookcase, [0, 22.8, z], [12, 45.6, 1.5], walnut);
  const spines = ["#c49765", "#9d432e", "#d0b38b", "#384e68", "#78764a", "#ba8135", "#684756"];
  for (let shelf = 0; shelf < 6; shelf++) {
    const y = 1.7 + shelf * 8.6;
    box(bookcase, [0, y, 0], [12, 1.5, 37], shelf === 5 ? walnut : darkWood);
    box(bookcase, [6, y, 0], [0.6, 1.2, 36], edge);
    if (shelf === 5) continue;
    for (let z = -15, i = 0; z < 16; i++) {
      const thickness = 1.6 + ((i + shelf) % 4) * 0.42;
      const height = 4.3 + ((2 * i + shelf) % 5) * 0.37;
      const x = 0.7 + ((i + shelf) % 3) * 0.6;
      box(bookcase, [x, y + 0.75 + height / 2, z], [5.4, height, thickness], spines[(i * 3 + shelf) % spines.length]);
      box(bookcase, [x + 2.75, y + height - 0.75, z], [0.12, 0.35, thickness * 0.75], "#d6bb84").castShadow = false;
      z += thickness + 0.38;
    }
  }

  const sideboard = group(office, "Walnut sideboard", [82, 0, 152]);
  box(sideboard, [0, 1.8, 0], [17, 3.6, 63], darkWood);
  box(sideboard, [0, 12.6, 0], [18, 19, 65], walnut);
  box(sideboard, [0, 22.8, 0], [21, 1.6, 67], edge, 0.25);
  for (const z of [-24, -8, 8, 24]) {
    box(sideboard, [9.4, 12.5, z], [0.8, 17.7, 15.6], walnut, 0.18);
    box(sideboard, [9.9, 19.5, z - 5.2], [0.5, 1, 2.4], darkWood);
  }
  plant(sideboard, [0, 23.6, 17]);
  const frame = group(sideboard, "Framed landscape", [1.5, 23.7, -16]);
  frame.rotation.z = 0.2;
  box(frame, [0, 5.4, 0], [1.5, 11, 16], darkWood, 0.18);
  box(frame, [0.85, 5.4, 0], [0.2, 9.5, 14.5], "#dab581");
  printSurface(frame, "paintings/storm", 13, 9.1, [1, 5.4, 0]);

  const skiPainting = group(office, "Framed skiers painting above the sideboard", [70.52, 33.12, sideboard.position.z], Math.PI / 2);
  box(skiPainting, [0, 0, 0.1], [13.9, 18.85, 0.48], "#eee7da", 0.08);
  for (const x of [-7.05, 7.05]) box(skiPainting, [x, 0, 0.12], [0.35, 19.35, 0.68], "#252422", 0.06);
  for (const y of [-9.5, 9.5]) box(skiPainting, [0, y, 0.12], [14.4, 0.35, 0.68], "#252422", 0.06);

  const pigmentPositions: number[] = [];
  const pigmentColors: number[] = [];
  function brush(ax: number, ay: number, bx: number, by: number, weight: number, pigment: string) {
    const length = Math.hypot(bx - ax, by - ay);
    const dx = (ay - by) * weight / (2 * length);
    const dy = (bx - ax) * weight / (2 * length);
    const corners = [
      [ax - dx, ay - dy], [bx - dx, by - dy], [bx + dx, by + dy], [ax + dx, ay + dy],
    ];
    const color = new THREE.Color(pigment);
    const depth = 0.365 + pigmentPositions.length * 0.000003;
    for (const index of [0, 1, 2, 0, 2, 3]) {
      pigmentPositions.push(...corners[index], depth);
      pigmentColors.push(color.r, color.g, color.b);
    }
  }
  const coats = ["#ae4249", "#356684", "#b48736", "#4b6f73", "#3f4759"];
  for (const [i, [x, y]] of [
    [-4.6, 6.4], [1.8, 7.8], [4.6, 6.1], [-1.4, 5.2], [0.1, 5.8], [5.1, 3.6],
    [-4.2, 3.35], [-3.35, 2.85], [-2.4, 2.35], [0.9, 3.05], [3.7, 2.15],
    [-0.9, 0.8], [4.2, -0.5], [2.4, -1.6], [-3.6, -1.2], [-5.1, -3.2],
    [-2.6, -4.25], [0, -3.3], [3.75, -4.55], [1.2, -5.8], [-4.0, -6.8], [0.6, -7.6], [4.8, -7.1],
  ].entries()) {
    const lean = i % 2 ? -0.17 : 0.16;
    const height = 0.73 + (i % 3) * 0.1;
    const coat = coats[i % coats.length];
    brush(x + 0.12, y - 0.33, x + 0.61, y - 0.42, 0.08, "#aaa197");
    brush(x - 0.23, y - 0.38, x + 0.04, y - 0.44, 0.043, "#524d45");
    brush(x + 0.02, y - 0.32, x + 0.28, y - 0.38, 0.043, "#524d45");
    brush(x, y, x - 0.14, y - 0.39, 0.085, "#37424a");
    brush(x, y, x + 0.15, y - 0.33, 0.085, i % 4 === 0 ? "#b4934c" : "#37424a");
    brush(x, y, x + lean, y + height * 0.46, 0.19, coat);
    brush(x + lean, y + height * 0.34, x - 0.25, y + height * 0.17, 0.065, coat);
    brush(x + lean, y + height * 0.34, x + 0.27, y + height * 0.25, 0.065, coat);
    brush(x - 0.24, y + height * 0.15, x - 0.39, y - 0.35, 0.028, "#6a6258");
    brush(x + lean, y + height * 0.55, x + lean, y + height * 0.69, 0.105, i % 3 ? "#423d36" : "#b28b4d");
  }
  const pigment = new THREE.BufferGeometry();
  pigment.setAttribute("position", new THREE.Float32BufferAttribute(pigmentPositions, 3));
  pigment.setAttribute("color", new THREE.Float32BufferAttribute(pigmentColors, 3));
  pigment.computeVertexNormals();
  const skiers = new THREE.Mesh(pigment, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  skiers.name = "Tiny painted skiers on snow";
  skiers.receiveShadow = true;
  skiPainting.add(skiers);

  const media = group(office, "TV on walnut console", [169, 0, 61.5]);
  const lounge = group(office, "Cream swivel lounge chair", [104, 0, 76]);
  lounge.lookAt(media.position);
  const chair = group(office, "Task chair", [128, 0, 142], Math.PI / 2 + 0.13);
  function swivelBase(seat: THREE.Group, radius: number, casters: boolean) {
    cylinder(seat, [0, 4, 0], 1.65, 6.2, casters ? "#77787a" : darkWood);
    for (let i = 0; i < 5; i++) {
      const leg = group(seat, "", [0, 0, 0], i * Math.PI * 2 / 5);
      box(leg, [0, casters ? 2 : 1, radius / 2], [1.7, 1.3, radius], casters ? "#68696a" : darkWood, 0.25);
      if (casters) cylinder(leg, [0, 1, radius], 1.2, 1.8, steel).rotation.z = Math.PI / 2;
    }
  }
  swivelBase(lounge, 10, false);
  const { cushion, leg } = furniture(mesh);
  box(lounge, [0, 7.6, 0], [19.5, 3.4, 18.7], walnut, 1.5);
  cushion(lounge, [0, 10.1, 0.7], [18.1, 4.2, 18.5], leather, 1.9);
  const back = group(lounge, "", [0, 15.9, -7.3]);
  back.rotation.x = -0.29;
  box(back, [0, 1.5, 0], [18.8, 16, 5.5], walnut, 2.5);
  cushion(back, [0, 2.2, 1.8], [17, 15.2, 4.6], leather, 2.2);
  cushion(back, [0, 10.4, 1.2], [14.5, 4.3, 5.5], piping, 1.9);
  for (const x of [-9.3, 9.3]) {
    box(lounge, [x, 11.6, -1], [2.8, 7, 16.3], walnut, 1);
    box(lounge, [x, 15.3, -0.9], [3.4, 1.6, 16.2], piping, 0.7);
  }

  const board = group(office, "Train departures", [155, 0, 43], -0.32);
  board.scale.setScalar(0.5);
  box(board, [0, 7.5, 0], [15, 15, 1.5], "#101010", 0.35);
  box(board, [0, 0.4, 0], [13, 0.8, 4], steel, 0.25);
  part(board, new THREE.PlaneGeometry(13.6, 13.6), steel, [0, 7.5, 0.77]).material = trainMatrix();
  const ac = group(office, "Air conditioner above the TV", [173.9, 37.5, media.position.z], Math.PI);
  addIndoorAc(ac, box, "left-office");
  box(media, [0, 1, 0], [10, 2, 32], darkWood);
  box(media, [0, 6, 0], [12, 8, 35], walnut, 0.35);
  box(media, [0, 10.6, 0], [13, 1.2, 36], edge, 0.25);
  for (const z of [-8.5, 8.5]) {
    box(media, [-6.25, 6, z], [0.6, 7, 16.4], darkWood, 0.2);
    box(media, [-6.7, 7.5, z], [0.4, 0.5, 4], "#bda586", 0.1);
  }
  box(media, [0, 11.6, 0], [6, 0.8, 12], steel, 0.25);
  box(media, [0, 13, 0], [1.5, 2, 4], steel);
  box(media, [0, 23, 0], [1.8, 18, 32], steel, 0.45);
  box(media, [-0.95, 23, 0], [0.2, 16.6, 30.6], "#414b50", 0.08);

  const floorLamp = group(office, "Floor lamp", [84, 0, 57]);
  cylinder(floorLamp, [0, 0.75, 0], 4.7, 1.5, steel);
  cylinder(floorLamp, [0, 13, 0], 0.66, 24, "#967341");
  cylinder(floorLamp, [0, 26.4, 0], 3.2, 7.6, "#f5d795", 5.9);
  cylinder(floorLamp, [0, 22.55, 0], 6, 0.25, "#cfaa65");
  cylinder(floorLamp, [0, 30.25, 0], 3.3, 0.25, "#f3e3b2");
  const radiator = group(office, "White window radiator", [123, 0, 42]);
  for (const y of [2, 9]) box(radiator, [0, y, 0], [50, 1.4, 2], "#ece8df", 0.4);
  for (let i = -12; i <= 12; i++)
    box(radiator, [i * 2, 5.5, 0], [1.6, 9.8, 4], "#ffffff", 0.55);

  swivelBase(chair, 9.5, true);
  cushion(chair, [0, 8.6, 0], [16, 3.8, 15.2], "#474345", 1.7);
  const taskBack = group(chair, "", [0, 17.4, -6.8]);
  taskBack.rotation.x = -0.15;
  box(taskBack, [0, 0.5, 0], [14.3, 19.1, 4.3], steel, 1.8);
  cushion(taskBack, [0, 0.3, 2], [11.2, 16, 1.4], "#49454a", 0.6);
  for (const x of [-8.8, 8.8]) {
    box(chair, [x, 11.5, -1.6], [1.5, 5, 1.8], steel);
    box(chair, [x, 14.4, 0], [2.7, 1.1, 9], "#565054", 0.5);
  }

  const desk = group(office, "Walnut workstation", [158, 0, 145]);
  for (const z of [-51, 51]) {
    for (const x of [-14.7, 14.7]) leg(desk, [x, 8, z], [2, 16, 2], steel, "metal");
    box(desk, [0, 2, z], [29.5, 1.9, 1.9], steel, 0.35);
  }
  box(desk, [0, 16, 0], [34, 2.2, 113], walnut, 0.45);
  box(desk, [-16.95, 16.7, 0], [0.15, 0.45, 111.8], edge);
  const rack = group(desk, "Clamp-on metal shelves", [10, 17.1, 38]);
  for (const z of [-11, 11]) {
    box(rack, [6, 7, z], [0.85, 16, 0.85], steel);
    box(rack, [6, 0.25, z], [3, 0.5, 2], steel);
  }
  for (const y of [7, 15]) {
    box(rack, [0, y, 0], [13, 0.6, 25], "#787f83", 0.18);
    box(rack, [6, y + 0.7, 0], [0.6, 1.2, 25], steel);
  }
  plant(rack, [-1, 15.3, 3], 0.82);

  const pc = group(desk, "Desktop computer", [-7, 0, -42]);
  box(pc, [0, 6.6, 0], [14, 13.2, 7.2], "#222429", 0.45);
  box(pc, [0, 6.6, 3.62], [12.4, 11.6, 0.15], "#414650", 0.06);
  for (const y of [3.5, 8.6]) {
    cylinder(pc, [-7.1, y, 0], 2.3, 0.35, steel).rotation.z = Math.PI / 2;
    part(pc, new THREE.TorusGeometry(2, 0.16, 6, 24), "#76bbb9", [-7.32, y, 0]).rotation.y = Math.PI / 2;
  }
  box(pc, [-7.1, 12, 0], [0.35, 0.4, 1.7], "#96e1de");

  const post = group(office, "Tiered sisal scratching post", [167, 0, 83]);
  box(post, [0, 0.6, 0], [16, 1.2, 10], "#997656", 0.5);
  cylinder(post, [0, 15, 0], 1.65, 28, "#c19a67");
  for (let i = 0; i < 38; i++)
    cylinder(post, [0, 1.5 + i * 0.72, 0], 1.78, 0.48, "#dab885");
  // Spiral around the post to the desktop, then jump back to the upper perches.
  for (const [x, y, z] of [
    [-6, 4, 2], [-5, 7.2, -3], [1, 10.4, -3], [5.5, 13.6, 1],
    [2, 20.5, 3], [-4, 23.7, 3], [-5, 26.9, -3], [2, 30.1, -1],
  ]) {
    box(post, [x, y - 0.5, z], [y > 30 ? 9 : 6, 1, y > 30 ? 9 : 5], "#dbbea0", 0.4);
    if (y < 30) box(post, [x / 2, y - 0.75, z / 2], [Math.abs(x), 0.5, 1], walnut);
  }

  const screen = group(desk, "Code monitor", [8, 17.1, 3], 0.11);
  const screenWidth = 28;
  box(screen, [-1.4, 0.6, 0], [6.7, 1.2, 9], "#555456", 0.45);
  box(screen, [1.1, 7, 0], [1.6, 12.2, 2.6], steel, 0.4);
  box(screen, [0, 12.3, 0], [1.7, 14, screenWidth], steel, 0.55);
  box(screen, [-0.9, 12.3, 0], [0.14, 12.5, screenWidth - 1.6], "#253249");
  const colors = ["#93bed0", "#f0aa76", "#ae99d7", "#9fc79c"];
  for (let i = 0; i < 9; i++) {
    const length = 4 + ((i * 11) % 13);
    box(screen, [-1, 16.8 - i * 1.03, -screenWidth / 2 + 2 + length / 2 + (i % 3)], [0.1, 0.25, length], colors[i % 4]).castShadow = false;
  }
  box(desk, [-8.5, 17.45, 1.5], [8, 0.7, 19], steel, 0.3);
  for (const x of [-11.2, -9.8, -8.4, -7, -5.6]) {
    box(desk, [x, 17.88, 1.5], [0.65, 0.2, 16], "#799051").castShadow = false;
  }
  box(desk, [-8.8, 17.22, 19.5], [10.5, 0.24, 11], "#423e40", 0.1);
  ellipsoid(desk, [-8, 17.85, 19.5], [2.75, 0.95, 2], steel);
  const headphones = group(desk, "Wireless over-ear headphones", [-6, 18.3, 28], 0.2);
  part(headphones, new THREE.TorusGeometry(2.85, 0.5, 10, 32, Math.PI), steel, [0, 0, 0]).rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    box(headphones, [side * 2.85, 0, 0.85], [0.55, 0.64, 2], "#939496", 0.2);
    const cup = group(headphones, "Padded earcup", [side * 2.6, 0, 2]);
    cylinder(cup, [0, 0, 0], 1.2, 1.2, steel).scale.z = 1.25;
    const pad = part(cup, new THREE.TorusGeometry(0.91, 0.35, 10, 24), "#141418", [0, -0.85, 0]);
    pad.rotation.x = Math.PI / 2;
    pad.scale.y = 1.3;
    ellipsoid(cup, [0, 0.55, 0], [1.17, 0.32, 1.47], "#535459");
  }
  box(headphones, [2.6, 0.87, 2], [0.4, 0.08, 0.14], "#64e8dc");

  const catBed = group(desk, "Oval cat bed", [-3, 17.1, -41]);
  ellipsoid(catBed, [0, 1.8, 0], [7, 1.8, 8.8], "#9e6843");
  const rim = part(catBed, new THREE.TorusGeometry(6.6, 1.35, 8, 24), "#c18a57", [0, 2.15, 0]);
  rim.rotation.x = -Math.PI / 2;
  rim.scale.y = 1.22;
  ellipsoid(catBed, [0, 2.1, 0], [5.9, 1.6, 7.1], "#e9c69a");

  addCurledCat(catBed, mesh, 3.65, "black");

  cylinder(desk, [-10.8, 20.1, 34], 1.3, 6, "#a89a87");
  cylinder(desk, [-10.8, 23.2, 34], 1.05, 0.65, steel);
  box(desk, [-7.3, 17.55, 47.8], [7, 0.9, 8], "#e4d7b8", 0.18).rotation.y = 0.2;
}
