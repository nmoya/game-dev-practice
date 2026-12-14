import * as THREE from "three";
import { addIndoorAc } from "./indoor-ac.ts";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ModelTools } from "../three-floor-model.ts";

type Point = [x: number, y: number, z: number];
const porcelain = "#f3eee4";
const chrome = "#888e8b";
const oak = "#a87143";
const walnut = "#77513a";
const graphite = "#353735";

function group(parent: THREE.Group, name: string, position: Point) {
  const result = new THREE.Group();
  result.name = name;
  result.position.set(...position);
  parent.add(result);
  return result;
}

function details({ mesh, box, cylinder }: ModelTools) {
  function block(parent: THREE.Group, position: Point, size: Point, color: string, round = 0) {
    const geometry = round ? new RoundedBoxGeometry(...size, 2, round) : new THREE.BoxGeometry(...size);
    const result = mesh(parent, geometry, color);
    result.position.set(...position);
    return result;
  }

  function oval(parent: THREE.Group, position: Point, scale: Point, color: string) {
    const result = mesh(parent, new THREE.SphereGeometry(1, 20, 12), color);
    result.position.set(...position);
    result.scale.set(...scale);
    return result;
  }

  function floorAccent(part: THREE.Mesh) {
    // Grout and mats don't block picking their underlying room surface.
    part.raycast = () => {};
    part.castShadow = false;
  }

  function tileGrout(parent: THREE.Group, x: number, z: number, w: number, d: number) {
    for (let dx = 13; dx < w; dx += 13) {
      floorAccent(box(parent, [x + dx, z, x + dx + 0.28, z + d], 0.06, "#8c8275", 0.18));
    }
    for (let dz = 15; dz < d; dz += 15) {
      floorAccent(box(parent, [x, z + dz, x + w, z + dz + 0.28], 0.06, "#8c8275", 0.18));
    }
  }

  // Give sinks and tub a recessed bottom and an open, rounded porcelain rim.
  function basin(parent: THREE.Group, x: number, z: number, w: number, d: number, rim: number, y: number, h: number, radius: number) {
    function roundedRect<T extends THREE.Path>(path: T, width: number, depth: number, r: number) {
      const a = width / 2;
      const b = depth / 2;
      path.moveTo(-a + r, -b);
      path.lineTo(a - r, -b);
      path.quadraticCurveTo(a, -b, a, -b + r);
      path.lineTo(a, b - r);
      path.quadraticCurveTo(a, b, a - r, b);
      path.lineTo(-a + r, b);
      path.quadraticCurveTo(-a, b, -a, b - r);
      path.lineTo(-a, -b + r);
      path.quadraticCurveTo(-a, -b, -a + r, -b);
      return path;
    }
    const outline = roundedRect(new THREE.Shape(), w, d, radius);
    outline.holes.push(roundedRect(new THREE.Path(), w - 2 * rim, d - 2 * rim, Math.max(radius - rim, 0.5)));
    const shell = mesh(parent, new THREE.ExtrudeGeometry(outline, { depth: h, bevelEnabled: false, curveSegments: 6 }), porcelain);
    shell.rotation.x = -Math.PI / 2;
    shell.position.set(x, y, z);
    block(parent, [x, y + 0.4, z], [w - rim, 0.8, d - rim], "#dedbd4", 0.3);
    cylinder(parent, x - w / 4, z, 0.85, 0.2, chrome, y + 0.8);
  }

  return { block, oval, tileGrout, floorAccent, basin };
}

export function addEntranceFurnishings(parent: THREE.Group, tools: ModelTools) {
  const { block } = details(tools);
  const entrance = group(parent, "Entrance furnishings", [0, 0, 0]);
  // The wardrobe faces into the room from the short wall on the left in the 3D view.
  const cabinet = group(entrance, "Olive shoe wardrobe", [80, 0.15, 311.75]);
  cabinet.rotation.y = Math.PI;
  const olive = "#4d5244";
  for (const x of [-15.5, 15.5]) block(cabinet, [x, 14.5, 6.4], [2, 29, 12.8], olive, 0.22);
  block(cabinet, [0, 15.8, 1], [29, 25.8, 2], "#3f453a");
  block(cabinet, [0, 29.5, 6.65], [34, 1.8, 13.3], olive, 0.32);
  for (const y of [8.4, 17.45]) {
    block(cabinet, [0, y, 11.6], [28.8, 8.6, 2.2], "#646858", 0.28);
    block(cabinet, [0, y + 3.2, 13], [7, 0.7, 0.65], "#a69c80", 0.2);
  }
  block(cabinet, [0, 24.9, 11.65], [29, 2.2, 2.3], olive, 0.2);

  const gallery = group(entrance, "Entrance gallery wall", [cabinet.position.x, 0, 310.5]);
  // Only the backing boards and hardware are visible from the cutaway side.
  for (const [x, y, w, h, color] of [
    [-15, 58, 12, 8, walnut], [-1, 59, 10, 10, "#34302a"], [12, 57, 12, 8, "#92734f"],
    [-17, 47, 8, 10, "#34302a"], [-5, 47, 12, 9, "#92734f"], [11, 45.5, 14, 11, walnut],
    [-13, 36.5, 10, 7, "#92734f"], [1, 36, 12, 8, "#34302a"], [15, 35, 8, 6, walnut],
  ] as const) {
    const frame = group(gallery, "Small picture frame", [x, y, 0]);
    block(frame, [0, 0, 0], [w, h, 1.25], color, 0.18);
    const backing = block(frame, [0, 0, 0.65], [w - 1.4, h - 1.4, 0.2], "#b09c7f");
    backing.name = "Picture frame backing";
    block(frame, [0, h * 0.23, 0.81], [1.7, 0.4, 0.2], graphite);
  }

  const rack = group(entrance, "Wall-mounted coat hanger", [56.2, 31, 235]);
  rack.rotation.y = Math.PI / 2;
  block(rack, [0, 0, 1], [26, 4.5, 2], walnut, 0.4);
  for (const x of [-9, -3, 3, 9]) {
    block(rack, [x, -0.5, 3.3], [0.85, 0.85, 3.3], graphite, 0.28);
    block(rack, [x, 0.25, 4.65], [1.05, 2.35, 0.95], graphite, 0.35);
  }
}

export function addUpperFloorFurnishings(parent: THREE.Group, tools: ModelTools) {
  const { mesh, box, cylinder, lamp } = tools;
  const { block, oval, tileGrout, floorAccent, basin } = details(tools);

  const doorFrames = group(parent, "Open white door frames", [0, 0.15, 0]);
  for (const [room, x, z, width, angle] of [
    ["Left office", 157.5, 249.5, 31, 0],
    ["Right office", 206, 249.5, 32, 0],
    ["Toilet", 131, 270.5, 23, Math.PI / 2],
    ["Bathroom", 202, 341, 24, Math.PI / 2],
    ["Bedroom", 229.5, 404, 27, 0],
    ["Boiler Room", 247, 273.5, 23, Math.PI / 2],
  ] as const) {
    const frame = group(doorFrames, `${room} door frame`, [x, 0, z]);
    frame.rotation.y = angle;
    for (const side of [-1, 1]) {
      block(frame, [side * (width / 2 - 0.65), 17.1, 0], [1.3, 34.2, 6.4], "#fbf8f2", 0.15);
    }
    block(frame, [0, 34.65, 0], [width, 1.4, 6.4], "#fbf8f2", 0.15);
  }

  // 1 · Small WC. The bowl faces the door, with no sink in this room.
  const toilet = group(parent, "Small WC fixtures", [0, 0, 0]);
  tileGrout(toilet, 70.7, 252.5, 57.8, 35);
  const wc = group(toilet, "Wall-hung toilet", [80.5, 0, 270]);
  block(wc, [-7.1, 8.2, 0], [5.4, 7.3, 10.8], porcelain, 0.55);
  oval(wc, [2.4, 8.6, 0], [10.5, 5.3, 6.7], porcelain);
  oval(wc, [3, 12, 0], [10.1, 1.45, 6.85], "#fcf6ed");
  block(wc, [-10.05, 19.9, 0], [0.8, 4.7, 8.4], "#dfd9cf", 0.35);
  for (const z of [-1.6, 1.1]) cylinder(wc, -9.56, z, 1.22, 0.22, chrome, 19.9).rotation.z = Math.PI / 2;
  block(wc, [-8.0, 25.7, 0], [5, 0.9, 17], porcelain, 0.18);
  for (const z of [-5, 0, 5]) {
    cylinder(wc, -7.4, z, 1.9, 3.8, "#f5ebd9", 26.15);
    cylinder(wc, -7.4, z, 0.48, 0.09, "#b2a898", 29.95);
  }

  // 2 · Viewed from the landing: tub to the right, double vanity to the left.
  const bathroom = group(parent, "Main bathroom fixtures", [0, 0, 0]);
  tileGrout(bathroom, 70.7, 294.6, 127.5, 91.8);
  const tub = group(bathroom, "Recessed bathtub", [0, 0, 0]);
  basin(tub, 152.5, 312.5, 85, 28, 2.2, 0.18, 12, 5.6);
  cylinder(tub, 181, 301.4, 0.72, 4.6, chrome, 12.18);
  block(tub, [181, 16.8, 304.1], [1.65, 1.3, 5.8], chrome, 0.55);
  const vanity = group(bathroom, "Double vanity", [0, 0, 0]);
  block(vanity, [155.3, 5.9, 373], [73, 11.6, 23], "#c8c0b2", 0.55);
  for (const x of [137, 173.6]) {
    basin(vanity, x, 373, 36.6, 23.2, 2.4, 11.7, 3.8, 2.8);
    block(vanity, [x, 7, 361.25], [35, 7.3, 0.58], "#e1dace", 0.26);
    block(vanity, [x, 9.0, 360.86], [9, 0.6, 0.45], chrome);
    const tap = group(vanity, "Chrome basin tap", [x, 15.5, 383.1]);
    cylinder(tap, 0, 0, 1.05, 0.45, chrome);
    const spout = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.35, 0), new THREE.Vector3(0, 3.75, 0),
      new THREE.Vector3(0, 5.2, -1.65), new THREE.Vector3(0, 4.65, -4.5),
      new THREE.Vector3(0, 3.9, -5.3),
    ]);
    mesh(tap, new THREE.TubeGeometry(spout, 14, 0.53, 10, false), chrome);
    cylinder(tap, 0, -5.3, 0.65, 0.55, graphite, 3.6);
    block(tap, [0.85, 1.45, 0.12], [1.8, 0.38, 0.67], chrome, 0.17);
  }
  block(vanity, [155, 18.4, 386.68], [64.5, 12.8, 0.6], "#dfd8cc");
  const mirror = block(vanity, [155, 20.3, 385.9], [63.5, 8.4, 0.9], "#b9c5c0", 0.25);
  mirror.castShadow = false;
  const shower = group(bathroom, "Shower and linen curtain", [0, 0, 0]);
  const showerX = 88.8;
  const showerWidth = 32;
  const showerDepth = 31.5;
  const showerStart = 301.2;
  const tray = group(shower, "Half-length shower tray", [showerX, 0, showerStart + showerDepth / 2]);
  basin(tray, 0, 0, showerWidth, showerDepth, 1.5, 0.12, 1.6, 2.9);
  cylinder(shower, 78.1, 308.2, 0.65, 18, chrome, 2.2);
  block(shower, [80.4, 20.5, 308.2], [4.6, 0.9, 1.2], chrome, 0.32);
  // Hang the gathered curtain across the short edge of the tray, not along the room.
  const curtain = group(shower, "Shower curtain across tray", [showerX, 0, showerStart + showerDepth]);
  curtain.rotation.y = Math.PI / 2;
  block(curtain, [0, 23, 0], [0.8, 0.8, showerWidth], chrome, 0.36).name = "Shower curtain rod";
  for (let i = 0; i < 10; i++) {
    block(curtain, [i % 2 * 0.55, 12.9, -15.1 + i * 1.45], [1, 19.5, 1.65], i % 2 ? "#c8b7a0" : "#e1d1b8", 0.42);
  }

  // The cutaway looks over the left wall at the rear; the loading door faces into the bathroom.
  const washer = group(bathroom, "Front-loading washing machine", [82, 0.15, 377.95]);
  washer.rotation.y = Math.PI / 2;
  block(washer, [0, 7.7, 0], [17.6, 15.4, 18], "#eae6de", 0.55);
  block(washer, [8.8, 8.15, 0], [0.55, 13.9, 17.1], "#f5f2eb", 0.25);
  const washerDoor = cylinder(washer, 9.16, 0, 5, 0.9, "#a9aeaa", 7.25);
  washerDoor.rotation.z = -Math.PI / 2;
  washerDoor.name = "Washer door trim";
  cylinder(washer, 9.65, 0, 3.93, 0.42, "#495a60", 7.49).rotation.z = -Math.PI / 2;
  oval(washer, [9.88, 7.7, 0], [0.27, 3.1, 3.1], "#68797b");
  block(washer, [9.18, 12.85, 3.95], [0.3, 1.65, 5.2], "#d9d5cb", 0.22);
  block(washer, [9.28, 12.85, -3.4], [0.24, 1.15, 2.95], "#414c4b", 0.17);
  cylinder(washer, 9.22, -6.3, 0.85, 0.55, chrome, 12.57).rotation.z = -Math.PI / 2;
  block(washer, [-8.81, 7.6, 0], [0.26, 13.25, 16.3], "#d1d1c9", 0.12).name = "Washer back panel";
  for (const y of [10.5, 11.35, 12.2]) {
    block(washer, [-8.96, y, -3.7], [0.14, 0.26, 5.1], "#9a9d94", 0.06);
  }

  block(bathroom, [113.5, 4.75, 374.8], [8, 9.2, 13], "#8d6b49", 0.85);
  block(bathroom, [113.5, 9.55, 374.8], [8.6, 0.85, 13.3], "#bd976b", 0.36);
  floorAccent(block(bathroom, [154, 0.36, 342], [51, 0.39, 19], "#e7ded0", 0.17));
  floorAccent(block(bathroom, [116, 0.36, 335], [18, 0.39, 18], "#e7ded0", 0.17));

  // 3 · This is the enclosed boiler room, not the stair run immediately below it.
  const storage = group(parent, "Storage room fittings", [0, 0, 0]);
  const rack = group(storage, "Back-wall storage shelf", [270, 0.2, 254]);
  rack.rotation.y = Math.PI / 2;
  for (const x of [-4.6, 4.6]) for (const z of [-15.5, 15.5]) {
    block(rack, [x, 10, z], [0.9, 20, 1.05], graphite);
  }
  for (const y of [2.9, 10.4, 18.4]) {
    block(rack, [0, y, 0], [10, 0.85, 32], "#a38060", 0.25);
    block(rack, [0, y + 2.3, y < 11 ? -7 : 7], [8, 3.8, 8.8], y < 11 ? "#ad997e" : "#65776b", 0.5);
  }
  const boiler = group(storage, "Wall-mounted CV boiler", [285.7, 0, 272.5]);
  boiler.rotation.y = -Math.PI / 2;
  block(boiler, [0, 13.4, -3.2], [16, 26.7, 1.8], "#d5c3aa");
  block(boiler, [0, 20.8, 0.1], [12.4, 14.8, 5.8], porcelain, 0.72);
  block(boiler, [0, 16.8, 3.09], [5.2, 2.5, 0.28], "#717871", 0.13);
  for (const x of [-3.6, 0, 3.6]) cylinder(boiler, x, 0.9, 0.46, 8, "#a78360", 5.4);
  cylinder(boiler, 0, -0.5, 1.65, 5, "#a8aba4", 28.1);

  const paintings = group(parent, "Landing paintings", [0, 0, 0]);
  // The frames sit on the landing side of the existing office walls.
  for (const [x, y, w, h, shade] of [[181.5, 10.9, 10.5, 7.4, "#819486"], [227.5, 10.4, 8.6, 8.2, "#c2a472"],
    [238.2, 11.6, 9.3, 6.4, "#7d99a4"]] as const) {
    block(paintings, [x, y, 252.39], [w, h, 0.77], walnut, 0.21);
    block(paintings, [x, y, 252.79], [w - 1.4, h - 1.3, 0.18], "#ebdebf");
    block(paintings, [x, y, 252.91], [w - 2.7, h - 2.4, 0.13], shade);
    for (const i of [-1, 1]) {
      block(paintings, [x + i * 1.4, y - 0.44, 253.01], [2.3, 1.05, 0.06], i < 0 ? "#d9ba84" : "#59675f").rotation.z = i * 0.28;
    }
  }

  // 4 · Headboard centered on the left wall, white wardrobe directly opposite.
  const bedroom = group(parent, "Bedroom furnishings", [0, 0, 0]);
  const bed = group(bedroom, "Left-wall double bed", [0, 0, 479.5]);
  block(bed, [116.5, 3.8, 0], [91, 7.3, 63], oak, 1.9);
  block(bed, [117.5, 9.9, 0], [86.4, 5.9, 59], "#f3e7d5", 2.7);
  block(bed, [74, 9.3, 0], [5.6, 18.3, 65], walnut, 1.2);
  block(bed, [133, 13.1, 0], [56, 2.75, 60], "#b78674", 1.25);
  block(bed, [146, 14.7, 0], [12, 0.55, 59], "#cca194", 0.22);
  for (const z of [-14.35, 14.35]) block(bed, [90, 14.1, z], [14, 3.6, 24.8], "#f4eadb", 1.7);
  for (const offset of [-44, 44]) {
    const table = group(bedroom, "Bedside table", [83, 0.2, bed.position.z + offset]);
    block(table, [0, 1, 0], [15.3, 2, 15.6], walnut, 0.45);
    block(table, [0, 5.2, 0], [17.5, 6.8, 17.7], oak, 0.58);
    block(table, [0, 8.9, 0], [18.8, 1.4, 18.9], "#bc885b", 0.37);
    block(table, [9.05, 6.2, 0], [0.7, 3.2, 15.5], "#b27a4d", 0.32);
    block(table, [9.53, 6.2, 0], [0.48, 0.63, 3.8], walnut, 0.22);

    const sconce = group(bedroom, "Bedside wall lamp", [70.56, 24.5, table.position.z]);
    const brass = "#a18559";
    cylinder(sconce, 0, 0, 2.45, 1.1, brass, -0.55).rotation.z = Math.PI / 2;
    block(sconce, [2.4, 0, 0], [4.9, 0.85, 0.85], brass, 0.36);
    cylinder(sconce, 4.65, 0, 0.92, 1.35, brass, -1.05);
    oval(sconce, [4.65, -2.95, 0], [2.45, 2.8, 2.45], "#f8edd6");
    lamp(sconce, 5.2, 0, -3.1);
  }
  addIndoorAc(group(bedroom, "Air conditioner above the bed", [72.05, 30.8, 479.5]), block, "bedroom");
  // The cabinet back meets the inside face of the cutaway wall at X = 291.
  const wardrobe = group(bedroom, "White wardrobe opposite bed", [279, 0, 479.5]);
  wardrobe.rotation.y = Math.PI;
  block(wardrobe, [0, 18.3, 0], [24, 36.3, 75], "#eeebe3", 0.68);
  for (const z of [-24.8, 0, 24.8]) {
    block(wardrobe, [12.1, 18.2, z], [0.85, 34.8, 24.3], "#f8f6ef", 0.26);
    block(wardrobe, [12.76, 17.4, z + 8.9], [0.74, 5.2, 0.72], chrome, 0.22);
  }
}

export function addRoofFurnishings(parent: THREE.Group, tools: ModelTools) {
  const { mesh, cylinder } = tools;
  const { block, oval } = details(tools);
  const dining = group(parent, "Wooden terrace dining set", [131, 0.2, 119]);
  for (const x of [-24, 24]) for (const z of [-14.5, 14.5]) {
    block(dining, [x, 8, z], [3.7, 16, 3.7], walnut, 0.55);
  }
  for (let i = 0; i < 6; i++) {
    block(dining, [0, 16.9, (i - 2.5) * 7.1], [65, 2.4, 6.85], i % 2 ? "#b67d4e" : "#c18955", 0.38);
  }
  for (const [x, z, angle] of [[0, -41, 0], [0, 41, Math.PI], [-51, 0, Math.PI / 2], [51, 0, -Math.PI / 2]]) {
    const chair = group(dining, "Terrace chair", [x, 0, z]);
    chair.rotation.y = angle;
    for (const dx of [-8, 8]) for (const dz of [-7.4, 7.4]) {
      block(chair, [dx, dz < 0 ? 8.9 : 4.25, dz], [2, dz < 0 ? 17.8 : 8.5, 2], walnut, 0.28);
    }
    block(chair, [0, 8.2, 0], [18.7, 1.9, 17.9], "#ac8058", 0.48);
    for (const y of [12, 15.9]) block(chair, [0, y, -7.4], [15.3, 2.9, 1.8], "#af7851", 0.3);
  }

  const trunk = group(parent, "Plastic storage trunk", [67, 0.2, 358]);
  block(trunk, [0, 8.3, 0], [26, 16.5, 53], "#535a57", 1.5);
  block(trunk, [0, 16.9, 0], [27.5, 2.5, 54.3], "#727a73", 1.02);
  for (const z of [-19, -9.5, 0, 9.5, 19]) {
    block(trunk, [13.1, 8.2, z], [0.7, 12, 1.25], "#616862", 0.25);
    block(trunk, [0, 18.25, z], [23.5, 0.35, 0.85], "#697269", 0.13);
  }
  block(trunk, [13.65, 14.1, 0], [1.3, 3.3, 8.4], graphite, 0.42);

  // Center the grill along the front-left railing, inset onto the terrace deck.
  const grill = group(parent, "Kettle barbecue grill", [170, 0.2, 426]);
  for (let i = 0; i < 3; i++) {
    const leg = group(grill, "", [0, 0, 0]);
    leg.rotation.y = i * Math.PI * 2 / 3;
    block(leg, [0, 7.35, 6.5], [1.3, 14, 1.3], chrome, 0.26).rotation.x = -0.29;
    if (i) cylinder(leg, 0, 8.1, 2.15, 1.5, graphite, 1.0).rotation.z = Math.PI / 2;
  }
  const bowl = mesh(grill, new THREE.SphereGeometry(11, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), "#333432");
  bowl.position.y = 18;
  bowl.scale.y = 0.60;
  const lid = mesh(grill, new THREE.SphereGeometry(11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), "#484944");
  lid.position.y = 18.45;
  lid.scale.y = 0.47;
  cylinder(grill, 0, 0, 11.1, 0.55, graphite, 17.95);
  block(grill, [0, 24, 0], [4.7, 1.65, 1.75], "#202322", 0.5);
  oval(grill, [5.5, 22.55, -1.7], [1.7, 0.37, 1.7], chrome);
}
