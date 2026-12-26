import * as THREE from "three";
import { addIndoorAc } from "./indoor-ac.ts";
import { noseButton, printSurface, tiledPanel, wicker } from "./interior-finishes.ts";
import { finishBox, surfaceMaterial } from "./surface-materials.ts";
import { accent } from "./accents.ts";
import { detail, furniture } from "./furniture.ts";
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
    if (color === oak || color === walnut) finishBox(result, "wood", color);
    if (color === chrome) finishBox(result, "metal", color);
    if (color === porcelain) finishBox(result, "ceramic", color);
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
    shell.material = surfaceMaterial("ceramic", porcelain);
    shell.rotation.x = -Math.PI / 2;
    shell.position.set(x, y, z);
    block(parent, [x, y + 0.4, z], [w - rim, 0.8, d - rim], "#dedbd4", 0.3);
    cylinder(parent, x - w / 4, z, 0.85, 0.2, chrome, y + 0.8).material = surfaceMaterial("metal", chrome);
  }

  return { block, oval, tileGrout, floorAccent, basin };
}

export function addEntranceFurnishings(parent: THREE.Group, tools: ModelTools) {
  const { block, oval } = details(tools);
  const entrance = group(parent, "Entrance furnishings", [0, 0, 0]);
  const welt = new RoundedBoxGeometry(5.1, 0.24, 12.1, 2, 0.12);
  const lace = new THREE.TorusGeometry(1, 0.1, 5, 16, Math.PI);
  function shoe(x: number, z: number, color: string, boot = false) {
    const item = group(entrance, boot ? "Leather boot" : "Shoe", [x, 0.2, z]);
    block(item, [0, 0.6, 0], [5, 1.2, 12], "#35271f", 0.55);
    accent(item, welt, surfaceMaterial("wood", "#ba8256"), [0, 1.12, 0]);
    const upper = oval(item, [0, 2, -1], [2.5, 1.8, 5.2], color);
    if (!boot) {
      upper.material = surfaceMaterial("fabric", color);
      for (const z of [-2.4, -1.4, -0.4]) {
        const arc = accent(item, lace, surfaceMaterial("fabric", "#f0d9b8"), [0, 2, z]);
        const radius = Math.sqrt(1 - ((z + 1) / 5.2) ** 2);
        arc.scale.set(2.5 * radius, 1.8 * radius, 1);
      }
    }
    const height = boot ? 10 : 2.3;
    tools.cylinder(item, 0, 3, 2.6, height, color, 1, 2.35);
    tools.cylinder(item, 0, 3, 2.15, 0.15, "#281d18", height + 1);
    if (boot) {
      tools.cylinder(item, 0, 3, 2.69, 0.75, walnut, height + 0.3);
      block(item, [0, 11.6, 5.3], [1.4, 2.4, 0.5], walnut, 0.2);
    }
    return item;
  }
  shoe(171, 299, "#8b4627", true).rotation.y = -0.3;
  const fallen = shoe(163, 297, "#8b4627", true);
  fallen.rotation.z = Math.PI / 2;
  fallen.position.y = 2.9;
  for (const x of [83, 89, 104, 110]) shoe(x, 300, x < 100 ? "#b49376" : "#374253");
  // The wardrobe faces into the room from the short wall on the left in the 3D view.
  const cabinet = group(entrance, "Olive shoe wardrobe", [97, 0.15, 311.75]);
  cabinet.scale.x = 2;
  cabinet.rotation.y = Math.PI;
  const olive = "#4d5244";
  for (const x of [-15.5, 15.5]) block(cabinet, [x, 14.5, 6.4], [2, 29, 12.8], olive, 0.22);
  block(cabinet, [0, 15.8, 1], [29, 25.8, 2], "#3f453a");
  block(cabinet, [0, 29.5, 6.65], [34, 1.8, 13.3], olive, 0.32);
  for (const y of [8.4, 17.45]) {
    finishBox(block(cabinet, [0, y, 11.6], [28.8, 8.6, 2.2], "#646858", 0.48), "wood", "#646858");
    finishBox(block(cabinet, [0, y + 3.2, 13], [7, 0.7, 0.65], "#a69c80", 0.3), "metal", "#cfab74");
  }
  block(cabinet, [0, 24.9, 11.65], [29, 2.2, 2.3], olive, 0.2);

  const gallery = group(entrance, "Entrance gallery wall", [0, 0, 312.25]);
  for (const [x, y, w, h, file] of [
    [71, 58, 13, 19, "mountain"], [89, 61, 17, 13, "field"], [89, 45, 17, 13, "snow"],
    [108, 57, 15, 21, "tree"], [128, 48, 20, 15, "willows"], [128, 65, 20, 14, "storm"],
    [152, 55, 22, 16, "village"], [152, 36, 22, 15, "sunset"],
  ] as const) {
    const frame = group(gallery, "Small picture frame", [x, y, 0]);
    block(frame, [0, 0, 0], [w, h, 1.5], walnut, 0.18);
    block(frame, [0, 0, -0.8], [w - 1.4, h - 1.4, 0.2], porcelain);
    printSurface(frame, `paintings/${file}`, w - 3, h - 3, [0, 0, -1], Math.PI);
  }

  const door = group(entrance, "Oak entrance door", [79.5, 0.15, 179]);
  block(door, [0, 38, 0], [37, 76, 2], walnut);
  for (const x of [-19.5, 19.5]) block(door, [x, 39, 0.5], [2, 78, 3], oak);
  block(door, [0, 77, 0.5], [37, 2, 3], oak);
  for (const x of [-8, 8]) for (const y of [17, 54]) {
    block(door, [x, y, 1.1], [14, y === 17 ? 27 : 36, 0.8], "#563524", 0.35);
    block(door, [x, y, 1.5], [12, y === 17 ? 25 : 34, 1], oak, 0.46);
  }
  block(door, [15, 36, 2.4], [2, 6, 1.2], "#be9553", 0.4);
  block(door, [13, 37, 3.5], [6, 1, 1.6], "#c79d5a", 0.45);
  const rack = group(entrance, "Wall-mounted coat hanger", [56.2, 55, 267]);
  rack.rotation.y = Math.PI / 2;
  block(rack, [0, 0, 1], [26, 4.5, 2], walnut, 0.4);
  for (const [x, length, color] of [[-9, 33, "#a47245"], [0, 28, "#344553"], [9, 36, "#5c674d"]] as const) {
    const depth = x ? 5 : 10;
    block(rack, [x, -0.5, 1 + depth / 2], [0.85, 0.85, depth], graphite, 0.28);
    block(rack, [x, 0.25, depth], [1.05, 2.35, 0.95], graphite, 0.35);
    const coat = group(rack, "Hanging coat", [x, 0, depth]);
    block(coat, [0, -length / 2, 0], [10, length, 5], color, 2.4);
    block(coat, [0, -length / 2, 2.5], [0.35, length - 4, 0.24], graphite);
    for (const side of [-1, 1]) {
      block(coat, [side * 5, -12, 0.5], [3.7, 21, 4], color, 1.8).rotation.z = side * 0.09;
      block(coat, [side * 1.8, -4, 2.4], [2.4, 7, 1.2], color, 0.56).rotation.z = -side * 0.36;
    }
    for (const y of [-10, -15, -20]) block(coat, [0, y, 2.72], [0.85, 0.85, 0.32], "#c7a770", 0.16);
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

  function tiledWalls(room: THREE.Group, right: number, front: number, back: number,
    jambStart: number, jambEnd: number, height: number) {
    function panel(x: number, z: number, width: number, angle: number, bottom = 0) {
      const h = height - bottom;
      const wall = tiledPanel(width, h, angle === -Math.PI / 2 ? z - width / 2 - front : 0, bottom);
      wall.name = "White square wall tiles";
      wall.rotation.y = angle;
      wall.position.set(x, bottom + h / 2, z);
      room.add(wall);
    }
    panel((70 + right) / 2, front + 0.08, right - 70, 0);
    panel((70 + right) / 2, back - 0.08, right - 70, Math.PI);
    panel(70.08, (front + back) / 2, back - front, Math.PI / 2);
    panel(right - 0.08, (front + jambStart) / 2, jambStart - front, -Math.PI / 2);
    panel(right - 0.08, (jambEnd + back) / 2, back - jambEnd, -Math.PI / 2);
    if (height > 35) panel(right - 0.08, (jambStart + jambEnd) / 2, jambEnd - jambStart, -Math.PI / 2, 35);
  }

  // 1 · Small WC. The bowl faces the door, with no sink in this room.
  const toilet = group(parent, "Small WC fixtures", [0, 0, 0]);
  tiledWalls(toilet, 129, 252, 288, 259, 282, 24);
  tileGrout(toilet, 70.7, 252.5, 57.8, 35);
  const wc = group(toilet, "Wall-hung toilet", [80.5, 0, 270]);
  block(wc, [-7.1, 8.2, 0], [5.4, 7.3, 10.8], porcelain, 0.55);
  oval(wc, [2.4, 7.6, 0], [10.5, 4.3, 6.7], porcelain);
  cylinder(wc, 2.4, 0, 6.85, 0.75, "#fcf6ed", 11.6).scale.x = 1.55;
  block(wc, [-10.05, 19.9, 0], [0.8, 4.7, 8.4], "#dfd9cf", 0.35);
  for (const z of [-1.6, 1.1]) cylinder(wc, -9.56, z, 1.22, 0.22, chrome, 19.9).rotation.z = Math.PI / 2;
  block(wc, [-8.0, 25.7, 0], [5, 0.9, 17], porcelain, 0.18);
  for (const z of [-5, 0, 5]) {
    cylinder(wc, -7.4, z, 1.9, 3.8, "#f5ebd9", 26.15);
    cylinder(wc, -7.4, z, 0.48, 0.09, "#b2a898", 29.95);
  }

  // 2 · Viewed from the landing: tub to the right, double vanity to the left.
  const bathroom = group(parent, "Main bathroom fixtures", [0, 0, 0]);
  tiledWalls(bathroom, 199, 294, 387, 329, 353, 48);
  for (const [z, depth] of [[311, 34], [371, 32]]) {
    const x = 116;
    const partition = block(bathroom, [x, 19.2, z], [3, 38.4, depth], porcelain);
    partition.name = "Tiled bathroom divider";
    for (const side of [-1, 1]) {
      const surface = tiledPanel(depth, 38.4);
      surface.position.set(x + side * 1.53, 19.2, z);
      surface.rotation.y = side * Math.PI / 2;
      bathroom.add(surface);
    }
  }
  tileGrout(bathroom, 70.7, 294.6, 127.5, 91.8);
  const tub = group(bathroom, "Recessed bathtub", [0, 0, 0]);
  basin(tub, 157.5, 312.5, 75, 28, 2.2, 0.18, 12, 5.6);
  cylinder(tub, 181, 301.4, 0.72, 4.6, chrome, 12.18);
  block(tub, [181, 16.8, 304.1], [1.65, 1.3, 5.8], chrome, 0.55);
  const vanity = group(bathroom, "Double vanity", [0, 0, 0]);
  block(vanity, [150, 5.9, 373], [62, 11.6, 23], "#c8c0b2", 0.55);
  for (const x of [134.5, 165.5]) {
    basin(vanity, x, 373, 31, 23.2, 2.4, 11.7, 3.8, 2.8);
    block(vanity, [x, 7, 361.25], [30, 7.3, 0.58], "#e1dace", 0.26);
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
  const cupboard = group(bathroom, "Linen cupboard", [190, 0, 375]);
  block(cupboard, [0, 6, 10.5], [16, 12, 1], walnut);
  for (const x of [-7.5, 7.5]) block(cupboard, [x, 6, 0], [1, 12, 22], oak);
  for (const y of [0.6, 6, 11.6]) block(cupboard, [0, y, 0], [14, 1, 22], oak);
  const sensor = group(cupboard, "Oval motion sensor lamp", [0, 12.1, -6]);
  oval(sensor, [0, 0.6, 0], [4, 0.65, 2.3], chrome);
  oval(sensor, [0, 1.3, 0], [3.8, 1.2, 2.15], porcelain).material =
    new THREE.MeshBasicMaterial({ color: "#fff2ce" });
  oval(sensor, [0, 1.2, -2], [0.6, 0.6, 0.35], graphite);
  lamp(sensor, 0, -3, 2.3);
  block(vanity, [150, 30, 386.5], [63, 21, 0.75], chrome);
  const mirror = block(vanity, [150, 30, 386], [62, 20, 0.4], "#bbccd0", 0.18);
  mirror.material = new THREE.MeshStandardMaterial({ color: "#bcd2db", roughness: 0.12, metalness: 0.18 });
  mirror.castShadow = false;
  const shower = group(bathroom, "Shower and linen curtain", [0, 0, 0]);
  const showerX = 92.3;
  const showerWidth = 44.3;
  const showerDepth = 31.5;
  const showerStart = 294.15;
  const tray = group(shower, "Full-width shower tray", [showerX, 0, showerStart + showerDepth / 2]);
  basin(tray, 0, 0, showerWidth, showerDepth, 1.5, 0.12, 1.6, 2.9);
  const head = group(shower, "Rain shower head", [showerX, 37, 294.2]);
  block(head, [0, 0, 6], [1.25, 1.25, 12], chrome, 0.6);
  cylinder(head, 0, 12, 0.66, 2, chrome, -2);
  cylinder(head, 0, 12, 3.8, 1, chrome, -3, 4.5);
  cylinder(head, 0, 12, 4, 0.15, graphite, -3.1);
  for (let i = 0; i < 16; i++)
    cylinder(head, 3 * Math.cos(i * Math.PI / 8), 12 + 3 * Math.sin(i * Math.PI / 8), 0.16, 0.2, chrome, -3.25);
  // Hang the gathered curtain across the short edge of the tray, not along the room.
  const curtain = group(shower, "Shower curtain across tray", [showerX, 0, showerStart + showerDepth]);
  curtain.rotation.y = Math.PI / 2;
  block(curtain, [0, 38, 0], [0.8, 0.8, showerWidth], chrome, 0.36).name = "Shower curtain rod";
  const panel = new THREE.PlaneGeometry(15, 34, 64, 12);
  const { position, uv } = panel.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), fall = 1 - uv.getY(i);
    const wave = Math.sin(u * Math.PI * 8);
    position.setXYZ(i, wave * (0.65 + fall * 0.52), 37.2 - fall * (34 + wave * 0.22), -21.6 + u * (14 + fall * 1.5));
    uv.setXY(i, u * 2, fall * 4);
  }
  panel.computeVertexNormals();
  const linen = surfaceMaterial("fabric", "#dfcdb2").clone();
  linen.side = THREE.DoubleSide;
  accent(curtain, panel, linen, [0, 0, 0]).name = "Gathered linen";
  const ring = new THREE.TorusGeometry(0.82, 0.13, 6, 16);
  for (let i = 0; i <= 8; i++) accent(curtain, ring, surfaceMaterial("metal", chrome), [0, 37.9, -21.6 + i * 1.75]);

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

  const dryer = washer.clone();
  dryer.name = "Stacked tumble dryer";
  dryer.position.y += 15.5;
  bathroom.add(dryer);
  for (let i = 0; i < 4; i++) block(dryer, [8.9, 1 + i * 0.36, 0], [0.32, 0.18, 12], chrome);
  const weave = wicker();
  for (const z of [381, 370]) {
    const basket = group(bathroom, "Clothes basket", [101, 0.15, z]);
    basket.rotation.y = Math.PI / 2;
    block(basket, [0, 4.6, 0], [8, 9.2, 13], oak, 0.85).material = weave;
    block(basket, [0, 9.4, 0], [8.6, 0.85, 13.3], "#bd976b", 0.36);
    block(basket, [0, 10, 0], [0.8, 0.5, 3], walnut, 0.22);
  }
  for (const [x, z, w, d] of [[154, 342, 51, 19], [116, 335, 18, 18]]) {
    floorAccent(finishBox(block(bathroom, [x, 0.36, z], [w, 0.39, d], "#e7ded0", 0.17), "fabric", "#e7ded0"));
  }

  // 3 · This is the enclosed boiler room, not the stair run immediately below it.
  const storage = group(parent, "Storage room fittings", [0, 0, 0]);
  const rack = group(storage, "Tall utility shelving", [285, 0.2, 270]);
  for (const x of [-4.6, 4.6]) for (const z of [-15.5, 15.5]) {
    block(rack, [x, 21, z], [0.9, 42, 1.05], graphite);
  }
  function paintBucket(parent: THREE.Group, x: number, y: number, z: number, label: string) {
    const bottom = 2.85, top = 3.25, height = 6;
    const bandBase = 1.5, bandHeight = 3.5, clearance = 0.05;
    const bandRadius = (h: number) => THREE.MathUtils.lerp(bottom, top, h / height) + clearance;
    cylinder(parent, x, z, top, height, porcelain, y, bottom);
    cylinder(parent, x, z, bandRadius(bandBase + bandHeight), bandHeight, label, y + bandBase, bandRadius(bandBase));
    cylinder(parent, x, z, 3.38, 0.46, chrome, y + height);
    const handle = mesh(parent, new THREE.TorusGeometry(3.28, 0.12, 6, 20, Math.PI), graphite);
    handle.position.set(x, y + 4.9, z);
    handle.rotation.x = Math.PI * 0.69;
  }
  for (const y of [1, 9, 17, 25, 33, 41]) {
    block(rack, [0, y, 0], [10, 0.85, 32], "#a38060", 0.25);
    const side = y % 16 === 1 ? -1 : 1;
    block(rack, [0, y + 2.7, side * 8], [8, 4.5, 11], y < 20 ? "#ad997e" : "#65776b", 0.3);
    block(rack, [-4, y + 2.8, side * 8], [0.15, 1.5, 3], porcelain);
    if (y < 40) paintBucket(rack, 0, y + 0.45, -side * 9, y < 20 ? "#496684" : "#b86b3e");
    cylinder(rack, -1, 0, 1.55, 4.2, y < 25 ? chrome : walnut, y + 0.45);
  }
  const boiler = group(storage, "Wall-mounted CV boiler", [264, 0, 253]);
  block(boiler, [0, 21, -4], [14, 16, 2], "#d5c3aa");
  block(boiler, [0, 20.8, 0.1], [12.4, 14.8, 5.8], porcelain, 0.72);
  block(boiler, [0, 16.8, 3.09], [5.2, 2.5, 0.28], "#717871", 0.13);
  for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) {
    cylinder(boiler, x, 0, 0.49, 13.4, x ? "#b77751" : chrome);
    for (const y of [0.2, 5 + x * 0.3, 12.4]) cylinder(boiler, x, 0, 0.76, 0.9, "#ad915f", y);
    block(boiler, [x, 5.4 + x * 0.3, 0.85], [0.54, 1.85, 0.55], x < 0 ? "#426687" : "#b14334");
  }
  for (const x of [-2, 2]) {
    cylinder(boiler, x, 0, 1.55, 19.8, "#babcb9", 28.2);
    for (let y = 29; y < 48; y += 0.8) cylinder(boiler, x, 0, 1.65, 0.17, chrome, y);
  }
  paintBucket(storage, 255, 0.15, 255, "#86674e");
  paintBucket(storage, 275, 0.15, 284, "#4e8174");
  const toolbox = group(storage, "Red toolbox", [259, 0.15, 286]);
  block(toolbox, [0, 2.4, 0], [13, 4.8, 7], "#a43f34", 0.35);
  block(toolbox, [0, 5, 0], [13.3, 1, 7.3], graphite, 0.25);
  for (const x of [-2, 2]) block(toolbox, [x, 6, 0], [0.6, 1.4, 0.7], graphite);
  block(toolbox, [0, 6.7, 0], [4.6, 0.6, 0.7], graphite);
  const hammer = group(storage, "Claw hammer", [260, 0.8, 266]);
  hammer.rotation.y = 0.44;
  block(hammer, [0, 0, 0], [1, 1, 10], oak, 0.35);
  block(hammer, [0, 0, -4], [5, 1.4, 1.6], chrome, 0.22);
  const driver = group(storage, "Screwdriver", [270, 0.8, 273]);
  driver.rotation.y = 1.18;
  block(driver, [0, 0, 0], [1.4, 1.4, 4], "#c66b26", 0.62);
  block(driver, [0, 0, 4.5], [0.36, 0.36, 5], chrome);
  const pliers = group(storage, "Pliers", [273, 0.6, 264]);
  for (const side of [-1, 1]) {
    block(pliers, [side * 0.7, 0, 1.6], [0.76, 0.8, 4.6], "#2a605b", 0.32).rotation.y = side * 0.3;
    block(pliers, [side * 0.36, 0, -1.35], [0.62, 0.8, 2.8], chrome).rotation.y = side * 0.14;
  }
  cylinder(pliers, 0, 0, 0.8, 0.9, graphite, -0.45);
  const tape = group(storage, "Tape measure", [260, 0.15, 277]);
  block(tape, [0, 1, 0], [3.6, 2, 3.6], "#e1a321", 0.75);
  block(tape, [4.4, 0.45, 1], [6, 0.14, 0.85], "#f6d46b");
  const brush = group(storage, "Paint brush", [273, 0.65, 257]);
  block(brush, [0, 0, 0], [1, 1, 4], walnut, 0.45);
  block(brush, [0, 0, 2.4], [3, 1, 1.5], chrome);
  block(brush, [0, 0, 4.2], [2.9, 0.85, 2.2], "#e6ce97");
  const drill = group(storage, "Cordless drill", [253.5, 0.15, 265]);
  drill.rotation.y = -0.4;
  block(drill, [0, 0.85, 0], [3.2, 1.7, 4.5], graphite, 0.32);
  block(drill, [0, 3.3, 0], [2.2, 4, 2.6], "#266775", 0.45).rotation.x = 0.15;
  block(drill, [0, 6, 0], [3, 3, 6.4], "#266775", 0.7);
  cylinder(drill, 0, 4, 0.65, 2, graphite, 5, 1.3).rotation.x = Math.PI / 2;
  cylinder(drill, 0, 6, 0.18, 2, chrome, 5).rotation.x = Math.PI / 2;
  const cord = group(storage, "Coiled extension lead", [277, 0.15, 276]);
  for (const y of [0.32, 0.9, 1.48]) {
    const loop = mesh(cord, new THREE.TorusGeometry(2.35, 0.31, 8, 24), "#c14e24");
    loop.rotation.x = Math.PI / 2;
    loop.position.y = y;
  }
  block(cord, [-2.5, 0.7, 1.7], [1.15, 1.4, 2.4], graphite, 0.22);
  const level = group(storage, "Spirit level", [267, 0.7, 282]);
  block(level, [0, 0, 0], [1.45, 1.1, 13], "#dfa836", 0.16);
  block(level, [0, 0.5, 0], [1, 0.2, 3], "#baca44", 0.1);
  for (const z of [-6.4, 6.4]) block(level, [0, 0, z], [1.55, 1.2, 0.45], graphite);

  const painting = group(parent, "Landing painting", [181.5, 10.9, 287.61]);
  painting.rotation.y = Math.PI;
  block(painting, [0, 0, 0], [10.5, 7.4, 0.77], walnut, 0.21);
  block(painting, [0, 0, 0.4], [9.1, 6.1, 0.18], "#ebdebf");
  printSurface(painting, "paintings/willows", 7.8, 5.2, [0, 0, 0.51], 0);
  const button = group(painting, "Tap nose to buy", [0, -6.7, 0]);
  block(button, [0, 0, 0], [9, 2.3, 0.9], walnut, 0.4);
  const label = mesh(button, new THREE.PlaneGeometry(8, 1.8), porcelain);
  label.material = noseButton();
  label.position.z = 0.47;

  // 4 · Headboard centered on the left wall, white wardrobe directly opposite.
  const bedroom = group(parent, "Bedroom furnishings", [0, 0, 0]);
  const bed = group(bedroom, "Left-wall double bed", [0, 0, 479.5]);
  const { leg, cushion } = furniture(mesh);
  block(bed, [116.5, 6.25, 0], [91, 2.4, 63], oak, 0.6);
  for (const x of [79, 155]) for (const z of [-27, 27])
    leg(bed, [x, 2.65, z], [3.6, 5, 3.6], walnut);
  function bedding(at: Point, size: Point, color: string, radius: number) {
    return cushion(bed, at, size, color, radius);
  }
  bedding([117.5, 9.9, 0], [86.4, 5.9, 59], "#f3e7d5", 2.7);
  block(bed, [74, 9.3, 0], [5.6, 18.3, 65], walnut, 1.2);
  bedding([133, 13.1, 0], [56, 2.75, 60], "#b77962", 1.25);
  bedding([146, 14.7, 0], [12, 0.55, 59], "#d9a28a", 0.22);
  for (const x of [141.5, 142.3, 149.7, 150.5])
    detail(block(bed, [x, 14.95, 0], [0.35, 0.1, 58.2], porcelain, 0.04), "fabric", "#f7debd");
  for (const z of [-14.35, 14.35])
    bedding([77.2, 14.5, z], [2, 7.5, 28.4], "#c8ac89", 0.9).userData.decorative = true;
  for (const z of [-14.35, 14.35]) bedding([90, 14.1, z], [14, 3.6, 24.8], "#f4eadb", 1.7);
  for (const offset of [-44, 44]) {
    const table = group(bedroom, "Bedside table", [83, 0.2, bed.position.z + offset]);
    block(table, [0, 1, 0], [15.3, 2, 15.6], walnut, 0.45);
    block(table, [0, 5.2, 0], [17.5, 6.8, 17.7], oak, 0.58);
    block(table, [0, 8.9, 0], [18.8, 1.4, 18.9], "#bc885b", 0.37);
    finishBox(block(table, [9.05, 6.2, 0], [0.7, 3.2, 15.5], "#b27a4d", 0.32), "wood", "#b27a4d");
    finishBox(block(table, [9.53, 6.2, 0], [0.48, 0.63, 3.8], walnut, 0.22), "metal", "#cfab74");

    const sconce = group(bedroom, "Bedside wall lamp", [70.56, 24.5, table.position.z]);
    const brass = "#a18559";
    cylinder(sconce, 0, 0, 2.45, 1.1, brass, -0.55).rotation.z = Math.PI / 2;
    block(sconce, [2.4, 0, 0], [4.9, 0.85, 0.85], brass, 0.36);
    cylinder(sconce, 4.65, 0, 0.92, 1.35, brass, -1.05);
    oval(sconce, [4.65, -2.95, 0], [2.45, 2.8, 2.45], "#f8edd6");
    lamp(sconce, 5.2, 0, -3.1);
  }
  addIndoorAc(group(bedroom, "Air conditioner above the bed", [72.05, 30.8, 479.5]), block, "bedroom");
  block(bedroom, [71.3, 40.9, 466], [2.6, 14.2, 4], porcelain, 0.3).name = "AC ceiling duct";
  for (const y of [34.5, 47.4]) block(bedroom, [71.45, y, 466], [2.9, 0.7, 4.3], "#d3d1ca");
  trackLight(bedroom, tools, 190, 483);
  const lightSwitch = group(bedroom, "Bedroom light switch", [199, 19.6, 402]);
  block(lightSwitch, [-0.12, 0, 0], [0.26, 2, 1.9], porcelain, 0.12);
  block(lightSwitch, [-0.26, 0, 0], [0.1, 1.45, 1.35], "#827b72", 0.04);
  block(lightSwitch, [-0.36, 0, 0], [0.26, 1.34, 1.24], "#fffdfa", 0.07).rotation.z = 0.12;

  const door = group(bedroom, "Closed white bedroom door", [229.5, 0.15, 404]);
  // Split both the slab and the lower panel around the walk-through opening.
  block(door, [0, 18.85, 0], [24.2, 29.7, 1.5], "#fffdfa");
  const hatch = group(door, "Open hinged mouse door", [0, 0, 0]);
  for (const side of [-1, 1]) {
    block(door, [side * 7.3, 2.05, 0], [9.6, 3.9, 1.5], "#fffdfa");
    block(door, [0, 25.3, side * 0.75], [19, 13, 0.35], "#eeeae1", 0.15);
    block(door, [0, 9.5, side * 0.75], [19, 11, 0.35], "#eeeae1");
    for (const x of [-6, 6]) block(door, [x, 3, side * 0.75], [7, 2, 0.35], "#eeeae1");
    block(door, [-9, 17, side * 1.4], [1.5, 1.6, 1.3], chrome, 0.36);
    block(door, [-7.8, 17, side * 2], [3.6, 0.6, 0.55], chrome, 0.23);
    block(hatch, [side * 2.7, 2, 0], [0.5, 4, 2.1], walnut, 0.07);
    block(hatch, [side * 2.1, 4.2, 1.19], [0.6, 0.36, 0.42], chrome, 0.17);
  }
  block(hatch, [0, 4.22, 0], [5.9, 0.54, 2.1], walnut, 0.07);
  const flap = group(hatch, "Raised oak flap", [0, 4.2, 1.2]);
  flap.rotation.x = -1.73;
  block(flap, [0, -1.95, 0], [4.75, 3.9, 0.24], oak, 0.09);
  for (const x of [-1.6, 1.6]) block(flap, [x, -0.5, -0.13], [0.4, 1, 0.1], chrome);
  const lookingGlass = group(bedroom, "Oak oval mirror", [189, 23, 393.9]);
  oval(lookingGlass, [0, 0, 0], [8.2, 16, 0.9], walnut);
  oval(lookingGlass, [0, 0, 0.5], [7, 14.8, 0.65], "#bcd2db");
  const shelves = group(bedroom, "Low three-drawer cupboard", [179.5, 0.15, 568]);
  block(shelves, [0, 9, 6], [28, 18, 1], walnut);
  for (const x of [-13.5, 13.5]) block(shelves, [x, 9, 0], [1, 18, 12], oak);
  for (const y of [0.5, 6.2, 11.9, 17.6]) block(shelves, [0, y, 0], [26, 0.9, 12], oak);
  for (const y of [3.35, 9.05, 14.75]) {
    block(shelves, [0, y, -5.7], [25.7, 4.55, 0.9], "#c18a57", 0.14);
    for (const x of [-2, 2]) block(shelves, [x, y, -6.5], [0.36, 0.36, 0.8], walnut);
    block(shelves, [0, y, -6.9], [4.6, 0.44, 0.42], walnut, 0.16);
  }

  const window = group(bedroom, "Bedroom casement", [179.5, 31.5, 577]);
  const white = "#fffefa";
  for (const x of [-15.9, 0, 15.9]) block(window, [x, 0, 0], [1.2, 23, 2], white);
  for (const y of [-10.9, 10.9]) block(window, [0, y, 0], [30.6, 1.2, 2], white);
  const glass = new THREE.MeshStandardMaterial({ color: "#badce8", transparent: true, opacity: 0.32, depthWrite: false });
  for (const side of [-1, 1]) {
    const sash = group(window, "Glazed sash", [side * 15.3, 0, -1]);
    if (side === -1) sash.rotation.y = Math.PI / 4;
    for (const y of [-9.85, 9.85]) block(sash, [-side * 7.35, y, 0], [14.7, 0.9, 1], white);
    for (const x of [0.45, 14.25]) block(sash, [-side * x, 0, 0], [0.9, 19, 1], white);
    block(sash, [-side * 7.35, 0, 0], [13, 19, 0.32], white).material = glass;
  }
  const wardrobe = group(bedroom, "White wardrobe opposite bed", [263, 0, 462.5]);
  wardrobe.rotation.y = Math.PI;
  block(wardrobe, [0, 18.3, 0], [24, 36.3, 109], "#eeebe3", 0.68);
  for (const z of [-43.4, -21.7, 0, 21.7, 43.4]) {
    block(wardrobe, [12.1, 18.2, z], [0.85, 34.8, 21.4], "#f8f6ef", 0.26);
    block(wardrobe, [12.76, 17.4, z + (Math.abs(z) === 21.7 ? -8.9 : 8.9)], [0.74, 5.2, 0.72], chrome, 0.22);
  }
}

export function trackLight(parent: THREE.Group, tools: ModelTools, x: number, z: number, scale = 1) {
  const { block } = details(tools);
  const { cylinder, lamp } = tools;
  const rail = group(parent, "Black ceiling light track", [x, 48, z]);
  rail.scale.setScalar(scale);
  block(rail, [0, -0.5, 0], [1.65, 1, 38], "#191a1b", 0.2);
  for (const offset of [-15, 0, 15]) {
    cylinder(rail, 0, offset, 0.38, 2, graphite, -3);
    const spot = group(rail, "Track light", [0, -2.7, offset]);
    spot.rotation.x = offset * 0.024;
    cylinder(spot, 0, 0, 1.85, 4.2, "#191a1b", -4.2);
    cylinder(spot, 0, 0, 1.57, 0.14, porcelain, -4.27).material = new THREE.MeshBasicMaterial({ color: "#fff2cc" });
    lamp(spot, 0, 0, -4.6);
  }
}

function roofServices(parent: THREE.Group, tools: ModelTools) {
  const { block } = details(tools);
  const { mesh, cylinder } = tools;
  const roofTop = -1.65;
  const membrane = group(parent, "Neighbouring waterproof roofs", [0, roofTop, 0]);
  // Four strips leave the terrace and its stair opening clear.
  for (const [x, z, width, depth] of [
    [170, -45, 550, 120], [170, 521, 550, 120],
    [-45, 238, 120, 446], [385, 238, 120, 446],
  ]) {
    block(membrane, [x, -0.2, z], [width, 0.4, depth], "#222326");
    for (let i = 20; i < width; i += 28)
      block(membrane, [x - width / 2 + i, 0.04, z], [0.85, 0.08, depth], "#343537");
  }

  const flues = group(parent, "Boiler exhausts", [279, 0, 270]);
  for (const x of [-4, 4]) {
    const height = x < 0 ? 26 : 20;
    cylinder(flues, x, 0, 3.8, 1.7, graphite, 0, 4);
    cylinder(flues, x, 0, 2.4, height, chrome, 1.7);
    cylinder(flues, x, 0, 2.7, 1.4, graphite, height);
    cylinder(flues, x, 0, 1.9, 3, "#262729", height + 1.4);
    cylinder(flues, x, 0, 2.3, 1.5, chrome, height + 4.4, 3.6);
  }

  const exhaust = group(parent, "Rear roof exhaust", [21, roofTop, 510]);
  cylinder(exhaust, 0, 0, 5, 1.2, graphite, 0, 6);
  cylinder(exhaust, 0, 0, 3.8, 23, chrome, 1.2);
  for (const y of [8, 23]) cylinder(exhaust, 0, 0, 4.1, 0.9, graphite, y);
  cylinder(exhaust, 0, 0, 3.3, 3, "#242628", 24);
  cylinder(exhaust, 0, 0, 3, 2, chrome, 27, 5);

  const unit = group(parent, "Outdoor AC condenser", [280, roofTop, 0]);
  for (const x of [-12, 12]) block(unit, [x, 1, 0], [3, 2, 19], graphite, 0.4);
  block(unit, [0, 14, 0], [38, 24, 16], "#d5d5cd", 0.9);
  block(unit, [0, 26, 0], [38.5, 0.75, 16.5], porcelain, 0.35);
  cylinder(unit, -5, -8.3, 10.4, 0.6, graphite, 13.7).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const blade = group(unit, "Fan blade", [-5, 14, -8.7]);
    blade.rotation.z = i * Math.PI * 2 / 5;
    block(blade, [0, 5, 0], [4, 8, 0.65], "#666a68", 0.32).rotation.z = 0.36;
  }
  for (let r = 2; r <= 10; r += 1)
    mesh(unit, new THREE.TorusGeometry(r, 0.14, 6, 40), chrome).position.set(-5, 14, -9.3);
  for (const angle of [0, Math.PI / 2])
    block(unit, [-5, 14, -9.45], [20.6, 0.45, 0.45], chrome).rotation.z = angle;
  for (let i = 0; i < 9; i++)
    block(unit, [12, 7 + i * 1.6, -8.1], [9, 0.65, 0.5], graphite);
  for (let i = 0; i < 14; i++)
    block(unit, [i * 2 - 17, 14, 8.1], [0.9, 19, 0.5], chrome);

  // Separate straight runs keep collider bounds tight around the elbows.
  const lines = group(parent, "Insulated AC lines", [0, 0, 0]);
  // Individual facets leave both broken ends hollow for the mouse controller.
  const sleeve = group(lines, "Split insulation", [0, roofTop + 1.65, 12]);
  for (const [start, end, side] of [[294, 303, 1], [311, 318, -1]]) {
    for (let i = 0; i < 12; i++) {
      if (i >= 5 && i <= 7) continue; // The torn underside lies flush with the roof.
      const angle = i * Math.PI / 6;
      const tear = 0.85 * Math.sin(i * 4);
      const panel = block(sleeve, [(start + end + side * tear) / 2, 2 * Math.cos(angle), 2 * Math.sin(angle)],
        [end - start + tear, 0.42, 1.12], "#cdc8b9");
      panel.rotation.x = angle;
    }
  }
  for (const offset of [0, 2]) {
    const x = 292 + offset, y = 6 + offset, z = 272 + offset;
    const color = offset ? "#cdc8b9" : "#979892";
    const entry = offset ? 318 : x;
    const path = [
      [x, y, 8], [x, y, 12], [x, sleeve.position.y, 12],
      [entry, sleeve.position.y, 12], [entry, -1.6, 12], [entry, -1.6, z],
      [10, -1.6, z], [10, 1 + offset, z], [10, 1 + offset, 510], [21, 1 + offset, 510],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    for (let i = 1; i < path.length; i++) {
      if (i === 3) continue; // The split sleeve spans this segment on the outer line.
      const start = path[i - 1], end = path[i];
      const run = new THREE.LineCurve3(start, end);
      mesh(lines, new THREE.TubeGeometry(run, 1, 0.8, 10), color);
      mesh(lines, new THREE.SphereGeometry(0.82, 10, 8), color).position.copy(end);
    }
  }
}

export function addRoofFurnishings(parent: THREE.Group, tools: ModelTools) {
  roofServices(parent, tools);
  const { mesh, cylinder } = tools;
  const { block, oval } = details(tools);
  const dining = group(parent, "Wooden terrace dining set", [131, 0.2, 119]);
  const { leg, curvedBack } = furniture(mesh);
  for (const x of [-24, 24]) for (const z of [-14.5, 14.5]) {
    leg(dining, [x, 8, z], [3.7, 16, 3.7], walnut);
  }
  for (const x of [-24, 24])
    detail(block(dining, [x, 15.3, 0], [3.7, 0.8, 39], walnut, 0.3), "wood", walnut);
  for (let i = 0; i < 6; i++) {
    const tint = i % 2 ? "#b67d4e" : "#c18955";
    finishBox(block(dining, [0, 16.9, (i - 2.5) * 7.1], [65, 2.4, 6.85], tint, 0.48), "wood", tint);
  }
  for (const [x, z, angle] of [[0, -41, 0], [0, 41, Math.PI], [-51, 0, Math.PI / 2], [51, 0, -Math.PI / 2]]) {
    const chair = group(dining, "Terrace chair", [x, 0, z]);
    chair.rotation.y = angle;
    for (const dx of [-8, 8]) for (const dz of [-7.4, 7.4]) {
      leg(chair, [dx, dz < 0 ? 8.9 : 4.25, dz], [2, dz < 0 ? 17.8 : 8.5, 2], walnut);
    }
    finishBox(block(chair, [0, 8.2, 0], [18.7, 1.9, 17.9], "#ac8058", 0.7), "wood", "#ac8058");
    for (const y of [12, 15.9]) curvedBack(chair, [0, y, -7.4], [15.3, 2.9, 1.8], oak);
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
