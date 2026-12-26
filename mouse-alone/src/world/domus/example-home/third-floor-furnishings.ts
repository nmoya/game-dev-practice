import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ModelTools } from "../three-floor-model.ts";
import { addIndoorAc } from "./indoor-ac.ts";
import { addLivingDetails, addMixer } from "./living-details.ts";
import { addEspressoMachine, addKitchenDetails, addPetStation } from "./kitchen-details.ts";
import { oakTop, printSurface, wallFinishes } from "./interior-finishes.ts";
import { finishBox } from "./surface-materials.ts";
import { detail, furniture } from "./furniture.ts";
import { balconyLintel } from "./room-layout.ts";

type Point = [x: number, y: number, z: number];
const oak = "#a87143";
const walnut = "#76503a";
const offWhite = "#f4eee3";
const graphite = "#35342f";

export function addThirdFloorFurnishings(parent: THREE.Group, { mesh, box, cylinder, lamp }: ModelTools) {
  function group(parent: THREE.Group, name: string, position: Point) {
    const item = new THREE.Group();
    item.name = name;
    item.position.set(...position);
    parent.add(item);
    return item;
  }
  function block(parent: THREE.Group, position: Point, size: Point, color: string, round = 0) {
    const item = mesh(parent, round ? new RoundedBoxGeometry(...size, 2, round) : new THREE.BoxGeometry(...size), color);
    item.position.set(...position);
    if (color === oak || color === walnut) finishBox(item, "wood", color);
    return item;
  }
  const { cushion: upholstered, leg, curvedBack } = furniture(mesh);
  function oval(parent: THREE.Group, position: Point, scale: Point, color: string) {
    const item = mesh(parent, new THREE.SphereGeometry(1, 16, 10), color);
    item.position.set(...position);
    item.scale.set(...scale);
    return item;
  }

  const rail = group(parent, "White wooden balcony fence", [0, 0, 0]);
  // The posts sit on the balcony perimeter; leave the glass doorway clear.
  for (const y of [5, 16.3]) {
    block(rail, [180, y, 24.9], [225, 2.45, 2.7], offWhite);
    for (const x of [68.2, 291.8]) block(rail, [x, y, 52.3], [2.7, 2.45, 57.4], offWhite);
  }
  for (let x = 68.2; x < 291.8; x += 8.6) block(rail, [x, 8.93, 24.9], [2.35, 17.75, 2.6], "#ebe6dc");
  for (const x of [68.2, 291.8]) {
    for (let z = 33.5; z < 79; z += 8.6) block(rail, [x, 8.93, z], [2.6, 17.75, 2.35], "#ebe6dc");
  }
  for (const [x, z] of [[68.2, 24.9], [143, 24.9], [217, 24.9], [291.8, 24.9], [68.2, 79.5], [291.8, 79.5]]) {
    block(rail, [x, 9.5, z], [4.1, 19, 4.1], "#f8f4ec");
  }

  const glazing = group(parent, "Balcony glass wall and sliding doors", [0, 0, 84]);
  // Align the door with the aisle between the island and the wall counter.
  const islandCenterX = 228;
  const solidLeft = islandCenterX - 26.75;
  const solidRight = islandCenterX + 17.5;
  const counterEdge = 271.25;
  box(glazing, [66, -3, 73, 3], balconyLintel, "#d4b99a");
  const solidBay = box(glazing, [solidLeft, -3, solidRight, 3], balconyLintel, "#d4b99a");
  solidBay.name = "Solid balcony wall section";
  box(glazing, [counterEdge, -3, 294, 3], balconyLintel, "#d4b99a");
  for (const y of [1, balconyLintel - 1]) {
    for (const [left, right] of [[73, solidLeft], [solidRight, counterEdge]]) {
      block(glazing, [(left + right) / 2, y, 0], [right - left, 2, 3.2], graphite);
    }
  }
  for (const x of [73, 126.5, solidLeft, solidRight, counterEdge]) block(glazing, [x, 17.8, 0], [2, 33, 3.1], graphite);
  const glass = new THREE.MeshStandardMaterial({
    color: "#b3d5d9", transparent: true, opacity: 0.30, roughness: 0.2, depthWrite: false,
  });
  for (const [left, right] of [[73, 126.5], [126.5, solidLeft], [solidRight, counterEdge]]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(right - left - 2, 32, 0.85), glass);
    pane.name = "Balcony glass pane";
    pane.position.set((left + right) / 2, 18, 0);
    pane.raycast = () => {};
    glazing.add(pane);
  }
  block(glazing, [solidLeft - 3.7, 15, 1.0], [0.85, 5.2, 1.2], "#bfc0b6", 0.38);
  block(glazing, [solidRight + 2.5, 16, 1], [0.85, 5.2, 1.2], "#bfc0b6", 0.38);

  const front = group(parent, "Front balcony", [167.5, 0, 571]);
  const iron = "#192d25";
  const doors = group(front, "French doors", [0, 0, 0]);
  block(doors, [0, 0.8, 0], [43, 1.6, 6], graphite);
  block(doors, [0, 35.5, 0], [43, 2, 3], iron);
  for (const side of [-1, 1]) {
    const leaf = group(doors, "French door leaf", [side * 10.75, 0, 0]);
    block(leaf, [side * 9.75, 18, 0], [2, 33, 3], iron);
    block(leaf, [-side * 10, 18, 0], [1.5, 33, 2], iron);
    block(leaf, [0, 3, 0], [21.5, 3, 2], iron);
    for (const y of [14.5, 24.5]) block(leaf, [0, y, 0], [20, 0.7, 1.4], iron);
    block(leaf, [0, 19.5, 0], [0.7, 30, 1.4], iron);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(18, 30, 0.7), glass);
    pane.position.set(-side * 0.25, 19.5, 0);
    pane.raycast = () => {};
    leaf.add(pane);
    block(leaf, [-side * 9.8, 16, 1.5], [0.85, 4, 1.2], "#bfaa80", 0.25);
  }

  const fence = group(front, "Dark green metal railing", [0, 0, 0]);
  for (const y of [3.5, 18]) {
    block(fence, [0, y, 27.5], [78, 1.2, 1.3], iron);
    for (const x of [-38, 38]) block(fence, [x, y, 15.25], [1.3, 1.2, 24.5], iron);
  }
  for (const x of [-38, 38]) {
    for (const z of [4, 27.5]) block(fence, [x, 9.5, z], [2, 19, 2], iron);
    for (let i = 1; i < 5; i++) block(fence, [x, 10.75, 4 + i * 4.7], [0.85, 14.5, 0.85], iron);
  }
  for (let i = 1; i < 16; i++) block(fence, [-38 + i * 4.75, 10.75, 27.5], [0.85, 14.5, 0.85], iron);

  // Six square tiles across, with adjacent three-slat tiles turned a quarter turn.
  block(front, [0, 0.4, 16], [79, 0.5, 26], "#493522");
  const slats = new THREE.InstancedMesh(new RoundedBoxGeometry(12.55, 0.75, 3.95, 1, 0.12),
    new THREE.MeshStandardMaterial({ roughness: 0.85 }), 36);
  slats.name = "Interlocking wood deck tiles";
  slats.receiveShadow = true;
  const wood = ["#aa7947", "#99683c", "#b58350", "#a57343", "#90613b"];
  let index = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const turned = (row + col) % 2 === 1;
      for (const offset of [-4.25, 0, 4.25]) {
        const transform = new THREE.Matrix4().makeRotationY(turned ? Math.PI / 2 : 0);
        transform.setPosition((col - 2.5) * 13 + (turned ? offset : 0), 1, 9.5 + row * 13 + (turned ? 0 : offset));
        slats.setMatrixAt(index, transform);
        slats.setColorAt(index, new THREE.Color(wood[index % wood.length]));
        index++;
      }
    }
  }
  front.add(slats);

  function marble(parent: THREE.Group, width: number, length: number, y: number) {
    finishBox(block(parent, [0, y, 0], [width, 2.35, length], "#f0ede7", 0.45), "ceramic", "#f0ede7");
    marbleVeins(parent, width, length, y);
  }

  function marbleVeins(parent: THREE.Group, width: number, length: number, y: number) {
    for (const start of [-0.29, -0.02, 0.26]) {
      const points = [
        new THREE.Vector3(-width * 0.45, y + 1.19, length * (start - 0.12)),
        new THREE.Vector3(-width * 0.17, y + 1.19, length * (start - 0.025)),
        new THREE.Vector3(width * 0.13, y + 1.19, length * (start + 0.032)),
        new THREE.Vector3(width * 0.45, y + 1.19, length * (start + 0.15)),
      ];
      const vein = mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.15, 5, false), "#aaa6a0");
      vein.castShadow = false;
    }
  }

  // The marble end meets the living-side face of the solid balcony bay.
  const island = group(parent, "Dark kitchen island with white marble", [islandCenterX, 0.15, 129]);
  block(island, [0, 1.4, 0], [29.5, 2.8, 77.5], "#292923");
  block(island, [0, 7.8, 0], [32, 11.6, 80], "#46463e", 0.45);
  marble(island, 35, 84, 14.5);
  const coffee = group(island, "Barista espresso machine", [2, 15.68, -31]);
  coffee.rotation.y = Math.PI;
  addEspressoMachine(coffee, { block, cylinder, mesh });

  // Offset the foot toward the glazing so the tilted shade sits over the light.
  const kitchenLamp = group(parent, "Kitchen floor lamp", [204, 0.15, 96]);
  const black = "#242426";
  cylinder(kitchenLamp, 0, 0, 3.25, 0.85, black, 0, 3.5);
  const stem = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.85, 0), new THREE.Vector3(0, 31, 0),
    new THREE.Vector3(0, 32, 0.35), new THREE.Vector3(0, 33, 1.6),
    new THREE.Vector3(0, 33.6, 4.5),
  ]);
  mesh(kitchenLamp, new THREE.TubeGeometry(stem, 32, 0.26, 8), black);
  const head = group(kitchenLamp, "Tilting black shade", [0, 29.85, 6]);
  head.rotation.x = -0.42;
  const profile = [[3.3, 0], [3.15, 1], [2.7, 2], [2.1, 2.7], [1.35, 3.1], [0, 3.1]];
  mesh(head, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24), black);
  cylinder(head, 0, 0, 1.35, 2.2, black, 3);
  cylinder(head, 0, 0, 3.16, 0.12, "#fff1cc", 0);
  lamp(head, 0, 0, 0);

  const islandSeating = group(parent, "Two lounge chairs in front of the island", [185, 0.15, 129]);
  // Align the chairs across the room, with the bookshelf chair facing the lounge.
  for (const [x, angle] of [[0, -3 * Math.PI / 4], [-53, -Math.PI / 2]]) {
    const chair = group(islandSeating, "Island lounge chair", [x, 0, -19]);
    chair.rotation.y = angle;
    for (const side of [-1, 1]) {
      leg(chair, [9.8, 6.7, side * 12.2], [1.65, 13.4, 1.85], walnut);
      leg(chair, [-10.2, 6.4, side * 12.2], [1.65, 12.9, 1.85], walnut).rotation.z = -0.17;
      block(chair, [-0.5, 13.1, side * 12.2], [23.9, 1.6, 2.8], oak, 0.64);
    }
    block(chair, [0.2, 6.4, 0], [24.9, 2.2, 25.5], walnut, 0.65);
    upholstered(chair, [1.1, 8.7, 0], [24.4, 4.2, 21.7], "#cdb091", 1.9);
    upholstered(chair, [-10.1, 14.6, 0], [5.4, 15.3, 23.2], "#d9bea0", 2.35).rotation.z = 0.22;
  }

  const counter = group(parent, "Kitchen wall counters", [0, 0, 0]);
  const longCounter = group(counter, "", [280.5, 0, 163.5]);
  const pantryLeft = 237.3;
  const pantryRight = 262;
  const counterRight = 289.75;
  const cornerZ = 254;
  block(longCounter, [0, 6.8, 7], [17.8, 13.6, 167], graphite, 0.44);
  const shortCounter = group(counter, "Kitchen counter return", [(pantryRight + counterRight) / 2, 0, 265]);
  block(shortCounter, [0, 6.8, 0], [counterRight - pantryRight, 13.6, 22], graphite, 0.44);

  // A single L-shaped slab meets the pantry and has no join at the corner.
  const lip = 0.32;
  const counterOutline = new THREE.Shape([
    [counterEdge + lip, 87 + lip], [counterRight - lip, 87 + lip], [counterRight - lip, 276 - lip],
    [pantryRight + lip, 276 - lip], [pantryRight + lip, cornerZ + lip], [counterEdge + lip, cornerZ + lip],
  ].map(([x, z]) => new THREE.Vector2(x, -z)));
  const counterTop = mesh(counter, new THREE.ExtrudeGeometry(counterOutline, {
    depth: 2.35 - 2 * lip, bevelSize: lip, bevelThickness: lip, bevelSegments: 3,
  }), "#f0ede7");
  finishBox(counterTop, "ceramic", "#f0ede7");
  counterTop.name = "Continuous kitchen marble top";
  counterTop.rotation.x = -Math.PI / 2;
  counterTop.position.y = 13.325 + lip;
  const veins = group(counter, "", [280.5, 0, 170.5]);
  marbleVeins(veins, 18.5, 167, 14.5);
  addMixer(group(counter, "Mint stand mixer", [279.5, 15.675, 261.25]), { mesh, block, cylinder });
  const kitchenSink = group(longCounter, "Kitchen sink", [0, 0, 60]);
  block(kitchenSink, [0, 15.9, 0], [13.7, 0.5, 21], "#9aa7a1", 0.35);
  block(kitchenSink, [0, 16.2, 0], [10.1, 0.3, 15], "#687977", 0.12);
  const cooktop = group(longCounter, "Kitchen cooktop", [0, 0, -54]);
  block(cooktop, [0, 15.9, 0], [13.8, 0.5, 24.3], "#282b2a", 0.25);
  for (const z of [-4.7, 4.7]) for (const x of [-3.1, 3.1]) cylinder(cooktop, x, z, 2.0, 0.15, "#505351", 16.2);

  const ac = group(longCounter, "Air conditioner above the cooktop", [8.45, 43.5, cooktop.position.z]);
  ac.rotation.y = Math.PI;
  addIndoorAc(ac, block, "kitchen", "living");
  const tools = { group, block, cylinder, mesh, lamp };
  addKitchenDetails(parent, tools, longCounter.position.z + kitchenSink.position.z - 10.5);
  addPetStation(parent, tools);
  wallFinishes(parent);

  const fridge = group(parent, "Tall kitchen fridge", [224.5, 0.15, 264.85]);
  block(fridge, [0, 18.8, 0], [25.6, 37.6, 22.2], "#919691", 1.15);
  block(fridge, [0, 22.4, -11.12], [24.7, 29, 1.6], "#c3c6c0", 0.72);
  block(fridge, [0, 4.25, -11.12], [24.7, 6.7, 1.6], "#aeb4ac", 0.64);
  block(fridge, [0, 7.72, -11.8], [23.9, 0.36, 0.22], graphite);
  block(fridge, [9.5, 18.2, -12.02], [0.85, 10.1, 1.4], "#676b64", 0.39);
  block(fridge, [0, 5.15, -12.02], [11.4, 0.7, 1.35], "#676b64", 0.32);

  const ovens = group(parent, "Stacked ovens beside the fridge", [(pantryLeft + pantryRight) / 2, 0.15, 265]);
  block(ovens, [0, 18.8, 0], [pantryRight - pantryLeft, 37.6, 22], graphite);
  for (const y of [10.5, 28]) {
    block(ovens, [0, y, -11.4], [23.8, 17, 1], "#999b94", 0.25);
    block(ovens, [0, y - 1.8, -12], [23.1, 12.8, 0.4], "#191d20", 0.2);
    block(ovens, [0, y - 2.6, -12.25], [19, 8, 0.2], "#344046", 0.1);
    block(ovens, [0, y + 6.5, -12], [7, 2.7, 0.4], "#1d2426");
    for (const x of [-8, 8]) {
      block(ovens, [x, y + 3, -12.6], [1, 0.8, 1.2], graphite);
      const knob = cylinder(ovens, x, -12.45, 1.15, 1.1, "#545756", y + 5.95);
      knob.rotation.x = Math.PI / 2;
    }
    block(ovens, [0, y + 3, -13.2], [20, 0.85, 0.85], "#d3d4ca", 0.3);
  }

  const loungeCenter = 477;
  const media = group(parent, "TV on wooden stand", [87, 0.15, loungeCenter]);
  media.rotation.y = Math.PI;
  // After the half turn, negative local Z extends toward the French doors.
  block(media, [0, 1.6, -13.5], [14.2, 3.2, 105], walnut, 0.4);
  block(media, [0, 7.7, -13.5], [16.4, 10, 111], oak, 0.65);
  block(media, [0, 13.05, -13.5], [18, 1.45, 113], "#bc885b", 0.4);
  for (const z of [-54, -27, 0, 27]) {
    block(media, [-8.35, 7.5, z], [0.75, 7.4, 26], walnut, 0.4);
    block(media, [-8.83, 8.8, z], [0.45, 0.64, 4.7], "#bda586", 0.15);
  }
  block(media, [0, 14.72, 0], [9.6, 1.6, 17.8], graphite, 0.45);
  block(media, [1.4, 17.2, 0], [2.3, 5.2, 5.7], graphite, 0.36);
  block(media, [0.6, 26.55, 0], [2.45, 21.3, 44], "#292b2d", 0.6);
  block(media, [-0.71, 26.7, 0], [0.23, 19.55, 42.2], "#414b50", 0.1);

  const floorLamp = group(parent, "Standing lamp beside the sofa", [175, 0.15, loungeCenter + 54]);
  cylinder(floorLamp, 0, 0, 5.2, 1.4, graphite);
  cylinder(floorLamp, 0, 0, 0.67, 25.7, "#8a6e4a", 1.4);
  cylinder(floorLamp, 0, 0, 4.6, 8.5, "#e9cda1", 23.7, 6.7);
  cylinder(floorLamp, 0, 0, 6.75, 0.26, "#c8aa7d", 23.6);
  lamp(floorLamp, 0, 0, 23.1);

  const couch = group(parent, "Couch facing the TV", [175, 0.15, loungeCenter]);
  couch.rotation.y = Math.PI;
  for (const x of [-14, 14]) for (const z of [-34, 34]) {
    leg(couch, [x, 1.75, z], [2, 3.5, 2], walnut);
  }
  detail(block(couch, [0, 3.48, 0], [34, 0.36, 76], walnut, 0.16), "wood", walnut);
  upholstered(couch, [0, 5.85, 0], [43, 4.9, 88], "#dfd5c4", 2.1);
  upholstered(couch, [-18.5, 13.15, 0], [6, 15.7, 87.6], "#e9e0d1", 2.6);
  upholstered(couch, [2.4, 10.6, 0], [37.4, 5.6, 76.8], "#fbf6eb", 2.65).name = "Cream bench cushion";
  for (const z of [-19.1, 19.1]) {
    upholstered(couch, [-13.5, 16.2, z], [7, 11.4, 38], "#f5eee2", 2.8).rotation.z = -0.16;
  }
  for (const z of [-41.1, 41.1]) upholstered(couch, [-0.25, 12.15, z], [41.5, 10.8, 5.4], "#eee6d8", 2.45);
  for (const side of [-1, 1]) {
    const pillow = upholstered(couch, [-5.5, 17.7, side * 30], [5.6, 12, 14], side < 0 ? "#b76748" : "#788875", 2.6);
    pillow.rotation.set(side * 0.16, side * 0.32, 0.35);
    pillow.userData.decorative = true;
  }

  const storage = group(parent, "Floor 3 storage furnishings", [0, 0, 0]);
  const litter = group(storage, "Self-cleaning litter robot", [226, 0.15, 547]);
  block(litter, [0, 2.4, 0], [12.4, 4.8, 13], offWhite, 1.5);
  block(litter, [0, 2.2, -6.4], [10, 2.6, 0.6], "#c9c7bc", 0.28);
  block(litter, [0, 2.8, -6.72], [4, 0.45, 0.22], graphite, 0.1);
  block(litter, [0, 0.85, -8], [9, 1.7, 4], graphite, 0.6);
  for (let i = 0; i < 5; i++) block(litter, [0, 1.7, -9.25 + i * 0.5], [7.6, 0.12, 0.18], "#787873");
  // Leave the front cap off the globe to reveal the dark drum and litter bed.
  const shell = mesh(litter, new THREE.SphereGeometry(6.7, 40, 24, 0, Math.PI * 2, 0.8, Math.PI - 0.8), offWhite);
  shell.position.y = 9;
  shell.rotation.x = -Math.PI / 2;
  oval(litter, [0, 9, 0], [6.4, 6.4, 4.7], "#292a2c");
  const rim = mesh(litter, new THREE.TorusGeometry(4.8, 0.56, 12, 48), graphite);
  rim.position.set(0, 9, -4.65);
  oval(litter, [0, 5.85, -3.4], [3.3, 0.6, 1.48], "#b9a98e");
  block(litter, [0, 14.45, -3.6], [3.3, 0.64, 0.6], graphite, 0.28);
  for (const x of [-0.8, 0, 0.8]) oval(litter, [x, 14.5, -3.91], [0.16, 0.16, 0.08], x ? offWhite : "#46dbbe");

  // The board sits on the sofa-side partition, with the gear facing into Storage.
  const pegwall = group(storage, "Inline-skate equipment pegwall", [210.9, 29, 533]);
  pegwall.rotation.y = Math.PI / 2;
  block(pegwall, [0, 0, 0], [66, 32, 1.8], "#ece9de", 0.5);
  const columns = 21;
  const rows = 10;
  const holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 1.1),
    new THREE.MeshStandardMaterial({ color: "#78644f" }), columns * rows);
  const hole = new THREE.Matrix4();
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    holes.setMatrixAt(row * columns + col, hole.makeTranslation((col - 10) * 3, (row - 4.5) * 3, 0.92));
  }
  holes.name = "Pegboard holes";
  pegwall.add(holes);

  function wheel(parent: THREE.Group, x: number, y: number, z: number, color: string) {
    const tire = mesh(parent, new THREE.CylinderGeometry(1.48, 1.48, 1.35, 12), color);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(x, y, z);
    const hub = mesh(parent, new THREE.CircleGeometry(0.65, 10), graphite);
    hub.position.set(x, y, z + 0.69);
    hub.castShadow = false;
  }
  for (const [x, y, accent, tire] of [
    [-24, 2, "#1c1c20", "#212126"], [-9, 2, "#1c1c20", "#212126"],
    [-24, -12, "#704332", "#312d2c"], [-9, -12, "#704332", "#312d2c"],
    [7, -11, "#272831", "#ee642e"], [23, -11, "#272831", "#ee642e"],
  ] as const) {
    const skate = group(pegwall, "Inline skate", [x, y, 4]);
    skate.rotation.z = y < 0 ? -0.22 : -0.06;
    block(skate, [-2.7, 8.2, -2.05], [0.8, 0.8, 4.4], graphite, 0.3);
    block(skate, [0, 2.65, 0], [12.5, 2.45, 3.6], graphite, 0.85);
    block(skate, [1.9, 4.35, 0], [8.8, 3.6, 4.9], accent, 1.4);
    block(skate, [-3.1, 6.7, 0], [6.3, 7.8, 5.25], accent, 1.6).rotation.z = 0.14;
    block(skate, [-3.35, 10.45, 0], [4.1, 0.6, 3.2], graphite, 0.25);
    block(skate, [-2.6, 8.3, 2.65], [6.3, 1, 0.54], "#171616", 0.22);
    block(skate, [-1.2, 8.3, 3], [1.35, 0.74, 0.3], "#969497", 0.1);
    for (let i = 0; i < 4; i++)
      block(skate, [i * 0.85, 7.2 - i * 0.49, 1.5], [0.35, 0.4, 2.2], "#222026", 0.15).rotation.z = 0.44;
    for (const dx of [-4.65, -1.55, 1.55, 4.65]) wheel(skate, dx, 0, 1.15, tire);
  }
  const helmet = group(pegwall, "Skate helmet", [8, 8.7, 4.25]);
  oval(helmet, [0, 0, 0], [6.1, 4.8, 3.9], "#242322");
  block(helmet, [0, -2.6, 0.7], [8.2, 1.3, 6.1], graphite, 0.58);
  for (const x of [-3.6, -1.2, 1.2, 3.6])
    oval(helmet, [x, 0.4, 3.88 - x * x * 0.06], [0.65, 2.55, 0.46], "#080809").rotation.z = -x * 0.12;
  const pads = group(pegwall, "Knee and wrist pads", [23, 8.4, 2.55]);
  for (const x of [-2.75, 2.75]) for (const y of [-3.1, 3.1]) {
    block(pads, [x, y, 0], [4.6, 5.5, 1.9], "#777c75", 0.83);
    oval(pads, [x, y, 1], [1.85, 2.1, 1.18], graphite);
  }

  const wardrobe = group(storage, "White flat-front wardrobe", [278.8, 0.15, 514.5]);
  block(wardrobe, [0, 1, 0], [18.5, 2, 101], "#c8c3b9");
  block(wardrobe, [0, 22, 0], [21, 40, 103.5], "#b9b6ae");
  for (const z of [-41.2, -20.6, 0, 20.6, 41.2]) {
    block(wardrobe, [-10.95, 22, z], [0.9, 39.8, 20.35], "#fffefa", 0.08);
    const handleZ = z + (z === -41.2 || z === 0 ? 8.5 : -8.5);
    for (const y of [16, 24]) block(wardrobe, [-11.8, y, handleZ], [0.9, 0.4, 0.4], graphite);
    block(wardrobe, [-12.2, 20, handleZ], [0.45, 8.5, 0.45], graphite, 0.18);
  }
  block(wardrobe, [-0.4, 42.35, 0], [21.8, 0.7, 104], offWhite);

  // The door opens into Storage from the hallway beside the stairs.
  const doorway = group(storage, "Storage doorway to staircase hallway", [239.5, 0.15, 459.5]);
  for (const x of [-12.05, 12.05]) block(doorway, [x, 17.2, 0], [1.1, 34.4, 5.2], offWhite, 0.15);
  block(doorway, [0, 34.8, 0], [25.2, 1.25, 5.2], offWhite, 0.15);
  const door = group(doorway, "Open storage door", [-11.4, 0, 2.45]);
  door.rotation.y = -Math.PI * 0.46;
  block(door, [11.35, 16.8, 0], [22.7, 33.25, 1.3], "#ded3bf", 0.3);
  for (const z of [-0.95, 0.95]) block(door, [19.9, 15.7, z], [2.4, 0.65, 0.75], graphite, 0.22);

  const doubleDoors = group(parent, "White glazed double doors to staircase", [207, 0.15, 374]);
  doubleDoors.rotation.y = Math.PI / 2;
  for (const x of [-31.3, 31.3]) block(doubleDoors, [x, 18, 0], [1.4, 36, 5.2], offWhite, 0.18);
  block(doubleDoors, [0, 35.6, 0], [64, 1.55, 5.2], offWhite, 0.18);
  for (const side of [-1, 1]) {
    const leaf = group(doubleDoors, "Glazed door leaf", [side * 15.3, 0, 0]);
    for (const x of [-14.45, 14.45]) block(leaf, [x, 17.5, 0], [1.55, 34.75, 1.8], "#fbf8f2", 0.13);
    block(leaf, [0, 17.1, 0], [29.2, 1.25, 1.8], "#fbf8f2", 0.13);
    block(leaf, [0, 3.2, 0], [29.2, 6.15, 1.8], "#fbf8f2", 0.13);
    block(leaf, [0, 34.1, 0], [29.2, 1.55, 1.8], "#fbf8f2", 0.13);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(27.4, 26.95, 0.5), glass);
    pane.name = "Double door glass pane";
    pane.position.y = 19.7;
    pane.raycast = () => {};
    leaf.add(pane);
    for (const z of [-1.18, 1.18]) block(leaf, [-side * 12.7, 17.1, z], [2.75, 0.65, 0.9], graphite, 0.24);
  }

  const dining = group(parent, "Oval dining table and four chairs", [132, 0.15, 284]);
  addLivingDetails(parent, { group, block, cylinder, mesh, lamp }, glass);
  for (const z of [-22, 22]) {
    leg(dining, [0, 8, z], [8.5, 16, 4.8], walnut);
    detail(block(dining, [0, 15.3, z], [24, 0.8, 5.2], walnut, 0.35), "wood", walnut);
    block(dining, [0, 1.5, z], [23.8, 3, 5.8], walnut, 0.48);
  }
  const rimProfile = [[0, 0], [0.92, 0], [0.98, 0.92], [1, 1.45], [1, 2.3], [0.995, 2.6], [0.985, 2.75], [0, 2.75]];
  const top = new THREE.LatheGeometry(rimProfile.map(([r, y]) => new THREE.Vector2(r, y)), 64);
  const { position, uv } = top.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 2, 0.5 + position.getZ(i) / 2);
  const tabletop = mesh(dining, top, "#bb8657");
  tabletop.position.y = 15.7;
  tabletop.scale.set(29.5, 1, 42);
  tabletop.material = oakTop();
  // Keep the kitchen-side aisle clear, with the loose chair at the screen-left end.
  for (const [x, z] of [[-34.5, -21], [-34.5, 21], [0, 47.5], [0, -47.5]]) {
    const seat = group(dining, "Dining chair", [x, 0, z]);
    seat.rotation.y = x ? -Math.sign(x) * Math.PI / 2 : z > 0 ? Math.PI : 0;
    for (const dx of [-7, 7]) for (const dz of [-7, 7]) {
      leg(seat, [dx, dz < 0 ? 8.3 : 4.0, dz], [1.8, dz < 0 ? 16.6 : 8, 1.8], walnut);
    }
    detail(block(seat, [0, 7.55, 0], [15.6, 0.5, 15.4], walnut, 0.2), "wood", walnut);
    upholstered(seat, [0, 8.5, 0], [16.3, 2.2, 15.5], "#d5b896", 0.95);
    curvedBack(seat, [0, 14.45, -7.0], [15.8, 4.6, 2.2], oak);
  }

  // Increasing plan Z moves the wall feature left in the fixed isometric view.
  const feature = group(parent, "Fireplace wall without a fireplace", [0, 0, 154]);
  block(feature, [71, 24, 0], [2, 48, 57], "#eee1cb", 0.16);
  const bookcase = group(feature, "Small bookshelf", [77, 0.15, 0]);
  const capBottom = 14.6;
  block(bookcase, [-4.5, capBottom / 2, 0], [1, capBottom, 32], walnut);
  for (const z of [-15.4, 15.4]) block(bookcase, [0, capBottom / 2, z], [9.5, capBottom, 1.3], oak);
  for (const y of [1.2, 7.9]) block(bookcase, [0, y, 0], [10, 1.0, 32], oak);
  block(bookcase, [0, capBottom + 0.5, 0], [9.5, 1, 32.1], oak);
  for (const x of [-4.875, 4.875]) block(bookcase, [x, capBottom + 0.5, 0], [0.25, 1, 32], oak);
  for (const y of [1.7, 8.4]) {
    for (let i = 0; i < 7; i++) {
      const height = 3.5 + (i % 3) * 0.65;
      block(bookcase, [0.3, y + height / 2, -11 + i * 3.3], [6.9, height, 2.45], ["#9f6b55", "#d0b38b", "#6e8178", "#866877"][i % 4]);
    }
  }
  function framedPrint(frame: THREE.Group, file: string, width: number, height: number) {
    block(frame, [0, 0, 0], [1, height + 3.2, width + 3.2], "#2e2724", 0.12);
    block(frame, [0.5, 0, 0], [0.12, height + 2.3, width + 2.3], "#fff8ec");
    printSurface(frame, `paintings/${file}`, width, height, [0.6, 0, 0]);
  }
  framedPrint(group(feature, "Painting above the bookshelf", [72.5, 25.5, 0]), "arch", 9, 13.5);
  framedPrint(group(parent, "Painting above the cupboard", [70.5, 29, 195]), "sunset", 18, 12);

  const monstera = group(parent, "Potted monstera beside the bookshelf", [89, 0.15, 121]);
  cylinder(monstera, 0, 0, 6.5, 7.5, "#bb8b6a", 0, 5);
  cylinder(monstera, 0, 0, 6.8, 1, "#d4a686", 7);
  cylinder(monstera, 0, 0, 5.85, 0.18, "#584637", 7.95);
  const blade = new THREE.Shape();
  blade.moveTo(0, 0);
  blade.bezierCurveTo(-3.2, 0.1, -5.7, 1.65, -5.35, 3.2);
  blade.lineTo(-1.75, 2.9);
  blade.lineTo(-5.3, 4.2);
  blade.quadraticCurveTo(-5.1, 6, -4.3, 7);
  blade.lineTo(-1.25, 5.35);
  blade.lineTo(-3.7, 7.8);
  blade.quadraticCurveTo(-2.2, 9.5, 0, 11.1);
  blade.quadraticCurveTo(2.4, 9.65, 3.75, 7.75);
  blade.lineTo(1.35, 5.75);
  blade.lineTo(4.4, 6.95);
  blade.quadraticCurveTo(5.15, 5.8, 5.3, 4.4);
  blade.lineTo(1.75, 3.5);
  blade.lineTo(5.3, 3.35);
  blade.bezierCurveTo(5.6, 1.55, 3.2, 0.1, 0, 0);
  for (const x of [-0.95, 1.1]) {
    const opening = new THREE.Path();
    opening.absellipse(x, x < 0 ? 6.8 : 7.25, 0.34, 0.91, 0, Math.PI * 2, true, x < 0 ? -0.27 : 0.32);
    blade.holes.push(opening);
  }
  const leafGeometry = new THREE.ExtrudeGeometry(blade, { depth: 0.16, bevelEnabled: false, curveSegments: 5 });
  const stalkBase = new THREE.Vector3(0, 7.9, 0);
  for (const [x, y, z, tilt, turn, fan, size, color] of [
    [-4.6, 19.8, 0.1, -0.8, -0.3, 0.88, 1.06, "#466d42"],
    [5.1, 21, 0.45, -0.9, 0.45, -0.87, 1.12, "#548052"],
    [0.1, 26.4, -3.1, -0.55, 0.25, 0.18, 1.04, "#5e8a56"],
    [-1.4, 21.3, 5.2, -1.17, 0.15, 0.13, 1.22, "#366445"],
    [2.4, 17.6, 2.7, -1.03, 0.65, -0.5, 0.84, "#628859"],
  ] as const) {
    const tip = new THREE.Vector3(x, y, z);
    const direction = tip.clone().sub(stalkBase);
    const stem = mesh(monstera, new THREE.CylinderGeometry(0.26, 0.4, direction.length(), 8), "#526b40");
    stem.position.copy(stalkBase).lerp(tip, 0.5);
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    const leaf = group(monstera, "Split monstera leaf", [x, y, z]);
    leaf.rotation.set(tilt, turn, fan, "YXZ");
    leaf.scale.setScalar(size);
    mesh(leaf, leafGeometry, color);
    block(leaf, [0, 4.75, 0.17], [0.22, 9.1, 0.1], "#79955b");
  }

  const tree = group(parent, "Christmas tree", [104, 0.15, 375]);
  cylinder(tree, 0, 0, 6.4, 4.1, "#9d704c", 0, 5.4);
  cylinder(tree, 0, 0, 1.7, 8.2, walnut, 2.6);
  for (const [i, radius, y, h, color] of [[0, 14.6, 15, 18.5, "#4d6a43"], [1, 11.6, 25, 16.5, "#58794b"],
    [2, 8.1, 32.25, 15.25, "#648451"]] as const) {
    const tier = mesh(tree, new THREE.ConeGeometry(radius, h, 11), color);
    tier.position.y = y;
    tier.rotation.y = i * 0.45;
    for (let n = 0; n < 7; n++) {
      const angle = n * 2 * Math.PI / 7 + i * 0.45;
      const distance = radius * 0.79;
      oval(tree, [Math.cos(angle) * distance, y - h * 0.33, Math.sin(angle) * distance],
        [1.04, 1.16, 1.04], ["#ce795f", "#e7c77f", "#eadfd1"][(n + i) % 3]);
    }
  }
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? 1.7 : 3.7;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  const star = mesh(tree, new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 0.8, bevelEnabled: false }), "#edc66c");
  star.position.y = 42.4;
  star.rotation.y = Math.PI / 6;

  const wc = group(parent, "Floor 3 toilet and hand basin", [0, 0.15, 0]);
  const toilet = group(wc, "Floor 3 toilet seat", [278.1, 0, 298]);
  toilet.rotation.y = -Math.PI / 2;
  block(toilet, [0, 8.2, -9.05], [11, 16, 5.4], offWhite, 0.6);
  oval(toilet, [0, 5.8, 0], [5.9, 5.05, 9.4], "#e7e2d9");
  oval(toilet, [0, 9.45, 0.7], [6.15, 1.35, 9.0], offWhite);
  block(toilet, [0, 13.8, -11.48], [5.8, 3.3, 0.74], "#c1bbb1", 0.28);
  const sink = group(wc, "Floor 3 small hand sink", [222, 0, 287.8]);
  block(sink, [0, 5.1, -3.6], [11.1, 8.9, 3.3], "#d7d0c3", 0.52);
  block(sink, [0, 10.1, 0], [15.2, 3.1, 10.8], offWhite, 1.25);
  oval(sink, [0, 11.61, 0.8], [5.6, 0.54, 3.45], "#d8d4cb");
  cylinder(sink, 0, -3.75, 0.75, 2.9, "#a4a7a2", 11.6);
  block(sink, [0, 14.2, -2.45], [1.4, 0.95, 3.5], "#a4a7a2", 0.42);

  // Frame the bathroom opening on the hall side, directly in front of the basin.
  const bathroomFrame = group(wc, "White bathroom door frame to staircase hallway", [224, 0, 319]);
  for (const x of [-11.4, 11.4]) block(bathroomFrame, [x, 17.2, 0], [1.2, 34.4, 6.2], "#fbf8f2", 0.15);
  block(bathroomFrame, [0, 34.9, 0], [24, 1.4, 6.2], "#fbf8f2", 0.15);
}
