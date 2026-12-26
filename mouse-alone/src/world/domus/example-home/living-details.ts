import * as T from "three";
import type { ModelTools } from "../three-floor-model.ts";
import { finishBox, surfaceMaterial } from "./surface-materials.ts";
import { detail, furniture } from "./furniture.ts";
import { accent, radiatorColumns, radiatorTrim } from "./accents.ts";

type Point = [number, number, number];
export type Tools = Pick<ModelTools, "mesh" | "cylinder" | "lamp"> & {
  block(parent: T.Group, at: Point, size: Point, color: string, radius?: number): T.Mesh;
  group(parent: T.Group, name: string, at: Point): T.Group;
};
const brass = "#bd9152";
const charcoal = "#292724";
const ivory = "#fff6e3";

function readingBreak(table: T.Group, top: number) {
  const book = new T.Group();
  book.name = "Linen notebook";
  book.position.set(-2.8, top, 0.7);
  book.rotation.y = -0.18;
  table.add(book);
  const cover = new T.BoxGeometry(6.4, 0.14, 9);
  const linen = surfaceMaterial("fabric", "#aa533b");
  for (const y of [0.07, 1.07]) accent(book, cover, linen, [0, y, 0]);
  accent(book, new T.BoxGeometry(6, 0.86, 8.6), surfaceMaterial("plaster", "#ead8b2"), [0, 0.57, 0]);
  accent(book, new T.BoxGeometry(0.25, 0.88, 9), linen, [-3.1, 0.57, 0]);
  accent(book, new T.BoxGeometry(0.37, 0.05, 9), surfaceMaterial("fabric", "#e7b778"), [2.2, 1.165, 0]);

  const mug = new T.Group();
  mug.name = "Sage coffee mug";
  mug.position.set(3.2, top, -2);
  table.add(mug);
  const glaze = surfaceMaterial("ceramic", "#548477");
  const profile = [[0, 0], [1.25, 0], [1.55, 0.35], [1.75, 3], [1.66, 3.1], [1.53, 3], [1.5, 2.5]];
  accent(mug, new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 32), glaze, [0, 0, 0]);
  accent(mug, new T.TorusGeometry(0.88, 0.22, 8, 24, Math.PI), glaze, [1.61, 1.6, 0]).rotation.z = -Math.PI / 2;
  accent(mug, new T.CircleGeometry(1.53, 32), surfaceMaterial("ceramic", "#48261b"), [0, 2.65, 0]).rotation.x = -Math.PI / 2;
}

export function addMixer(base: T.Group, { block, cylinder, mesh }: Omit<Tools, "group" | "lamp">) {
  const mint = "#a3d8ac";
  const steel = "#b9c3c4";
  base.rotation.y = -Math.PI / 6;
  block(base, [0, 0.45, 0], [5.1, 0.9, 8.3], mint, 0.44);
  block(base, [0, 3.2, 2.5], [3.2, 5.7, 2.7], mint, 1);
  block(base, [0, 6.55, 0], [3.9, 2.9, 8.5], mint, 1.4);
  block(base, [0, 6.55, 0], [4, 0.62, 8.6], "#454d49", 0.3);
  cylinder(base, 0, -1.35, 1.15, 0.6, steel, 4.85);
  cylinder(base, 0, -1.35, 0.2, 2.6, charcoal, 2.25);
  for (const turn of [0, Math.PI / 2]) {
    const whisk = mesh(base, new T.TorusGeometry(0.82, 0.08, 6, 20), steel);
    whisk.position.set(0, 3, -1.35);
    whisk.scale.y = 1.45;
    whisk.rotation.y = turn;
  }
  const profile = [[0, 0.9], [1.35, 0.9], [2, 1.7], [2.4, 3.8], [2.2, 3.8], [1.8, 1.85], [0, 1.2]];
  const bowl = mesh(base, new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 32), steel);
  bowl.material = surfaceMaterial("metal", steel);
  bowl.position.z = -1.35;
  mesh(base, new T.TorusGeometry(0.86, 0.16, 8, 18), steel).position.set(-2.27, 2.6, -1.35);
}

function ponytailPalm(parent: T.Group, { cylinder, mesh, block, lamp }: Tools) {
  cylinder(parent, 0, 0, 7.6, 8, "#b56544", 0, 5.5);
  cylinder(parent, 0, 0, 8, 1.3, "#da966b", 7);
  cylinder(parent, 0, 0, 7.2, 0.4, "#473325", 8);
  cylinder(parent, 0, 0, 1.2, 8, "#967049", 8.4, 3.9);
  cylinder(parent, 0, 0, 0.85, 13, "#846140", 16.4, 1.2);
  // Arching, tapered ribbons around the swollen stem of Beaucarnea recurvata.
  const leaves = new T.Group();
  leaves.position.y = 29;
  parent.add(leaves);
  for (let layer = 0; layer < 3; layer++) {
    const vertices: number[] = [];
    for (let i = 0; i < 15; i++) {
      const angle = i * 2 * Math.PI / 15 + layer * 0.62;
      const c = Math.cos(angle), s = Math.sin(angle);
      function edge(t: number, side: number) {
        const r = (14 - layer * 3 + Math.sin(i * 5)) * t;
        const w = (1 - t * t) * side;
        const y = t * (20 + 4 * layer - (29 - layer * 4 + 2 * Math.sin(i)) * t);
        vertices.push(c * r - s * w, y, s * r + c * w);
      }
      for (let j = 0; j < 10; j++) {
        const a = j / 10, b = (j + 1) / 10;
        edge(a,-1); edge(b,-1); edge(a,1);
        edge(a,1); edge(b,-1); edge(b,1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const material = new T.MeshStandardMaterial({color: ["#40653e", "#638647", "#90a859"][layer], side: T.DoubleSide});
    leaves.add(new T.Mesh(geometry, material));
  }
  cylinder(parent, 0, 0, 1.35, 1.2, brass, 19.5);
  block(parent, [5, 20, 0], [10, 0.6, 0.65], brass);
  cylinder(parent, 10, 0, 1.6, 3.5, "#d6a86a", 16.5, 3.5);
  cylinder(parent, 10, 0, 3.4, 0.25, ivory, 16.3);
  lamp(parent, 10, 0, 15.7);
}

export function addLivingDetails(parent: T.Group, tools: Tools, glass: T.Material) {
  const { group, block, mesh, cylinder, lamp } = tools;
  const pendant = group(parent, "Twin brass dining pendant", [132, 0, 284]);
  cylinder(pendant, 0, 0, 3, 0.9, charcoal, 47.1);
  cylinder(pendant, 0, 0, 0.45, 3.5, brass, 43.6);
  block(pendant, [0, 43.6, 0], [0.85, 0.85, 37], brass, 0.3);
  for (const z of [-18, 18]) {
    cylinder(pendant, 0, z, 0.2, 5, charcoal, 38.6);
    cylinder(pendant, 0, z, 1.4, 2, brass, 37.5);
    cylinder(pendant, 0, z, 2.8, 5.1, "#e4c69a", 32.5, 7);
    cylinder(pendant, 0, z, 7.1, 0.35, brass, 32.4);
    const diffuser = cylinder(pendant, 0, z, 6.8, 0.25, ivory, 32.2);
    diffuser.material = new T.MeshBasicMaterial({ color: "#fff1bd" });
    lamp(pendant, 0, z, 31.7);
  }
  ponytailPalm(group(parent, "Ponytail palm and trunk lamp", [107, 0.15, 548]), tools);

  const window = group(parent, "Living room casement", [105, 24.5, 571]);
  const green = "#192d25";
  for (const x of [-23, 0, 23]) block(window, [x, 0, 0], [2, 23, 3], green);
  for (const y of [-10.5, 10.5]) block(window, [0, y, 0], [48, 2, 3], green);
  block(window, [0, 0, 0], [45, 0.7, 1.6], green);
  block(window, [0, -11.5, -1], [51, 1.1, 8], ivory, 0.15);
  const pane = new T.Mesh(new T.BoxGeometry(45, 20, 0.6), glass);
  pane.raycast = () => {};
  window.add(pane);
  const casement = group(parent, "Storage casement", [247, 28, 571]);
  for (const x of [-18, 18]) block(casement, [x, 0, 0], [2, 30, 3], "#ffffff");
  for (const y of [-14, 14]) block(casement, [0, y, 0], [34, 2, 3], "#ffffff");
  block(casement, [0, -15.5, -1], [40, 1, 8], "#ffffff", 0.15);
  const storagePane = new T.Mesh(new T.BoxGeometry(34, 26, 0.6), glass);
  storagePane.raycast = () => {};
  casement.add(storagePane);
  const heater = group(parent, "White storage radiator", [247, 0, 565.5]);
  radiatorTrim(heater, [16.2, 10.5, 0]);
  for (const y of [2.5, 10.5]) block(heater, [0, y, 0], [32, 1.4, 2], ivory, 0.5);
  radiatorColumns(heater, 8, 1.9, 6.5, [1.5, 10, 3.2]);
  for (const x of [-14, 14]) cylinder(heater, x, 0, 0.42, 2.5, ivory);

  const drapes = group(parent, "Sheer linen curtains", [137, 0, 564]);
  block(drapes, [0, 46, 0], [134, 1, 1], brass, 0.45);
  const linen = new T.MeshStandardMaterial({
    color: "#fffaf2", transparent: true, opacity: 0.29, side: T.DoubleSide, depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const folds = new T.PlaneGeometry(66.5, 44, 144, 6);
    const p = folds.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const wave = Math.sin(p.getX(i) * Math.PI * 24 / 66.5);
      p.setZ(i, wave * (1.25 - p.getY(i) * 0.012));
    }
    folds.computeVertexNormals();
    const panel = new T.Mesh(folds, linen);
    panel.position.set(side * 33.25, 23.6, 0);
    panel.raycast = () => {};
    drapes.add(panel);
  }

  const table = group(parent, "Square oak side table", [172, 0.15, 424.5]);
  const { leg } = furniture(mesh);
  const top = finishBox(block(table, [0, 11.925, 0], [15.2, 1.25, 15.2], "#b47d4d", 0.5), "wood", "#b47d4d");
  top.name = "Oak tabletop";
  readingBreak(table, top.position.y + top.geometry.boundingBox!.max.y);
  detail(block(table, [0, 10.96, 0], [13.2, 0.68, 13.2], charcoal, 0.22), "wood", "#633d29");
  for (const x of [-6, 6]) for (const z of [-6, 6])
    leg(table, [x, 5.65, z], [1.55, 11.3, 1.55], "#795037");
  const rug = group(parent, "White bound wool rug", [128, 0.15, 471]);
  finishBox(block(rug, [0, 0.17, 0], [54, 0.34, 86], "#e7dfd1", 0.17), "fabric", "#bd9976");
  finishBox(block(rug, [0, 0.37, 0], [52.5, 0.1, 84.5], "#fffefa", 0.05), "fabric", "#fffefa");
  for (const [z, width, tint] of [[40, 1.25, "#899781"], [38.5, 0.45, "#ba7152"]] as const) {
    const band = new T.BoxGeometry(52, 0.04, width);
    for (const side of [-1, 1]) accent(rug, band, surfaceMaterial("fabric", tint), [0, 0.43, side * z]);
  }
  const breast = group(parent, "Plaster chimney breast", [70, 0, 477]);
  finishBox(block(breast, [3.7, 24, 0], [7.4, 48, 66], "#decdb7"), "plaster", "#decdb7");
  block(breast, [4, 1.3, 0], [8, 2.6, 67], ivory);
  for (const [x, y, z, angle] of [
    [204, 21.6, 265, 0], [204, 21.6, 329, 0], [256.3, 16.8, 462, Math.PI / 2],
    [291, 14.8, 441.5, 0], [210, 17.5, 337.1, Math.PI],
  ]) {
    const switches = group(parent, "Double light switch", [x, y, z]);
    switches.rotation.y = angle;
    block(switches, [-0.24, 0, 0], [0.48, 3.3, 5.8], ivory, 0.22);
    for (const offset of [-1.3, 1.3]) {
      block(switches, [-0.54, 0, offset], [0.3, 2.45, 2.3], "#d5ccbd", 0.14).rotation.z = 0.12;
    }
  }
  const thermostat = group(parent, "Wall thermostat", [204, 27, 329]);
  for (const [radius, x, color] of [[2.3, -0.5, ivory], [2, -1, charcoal]] as const) {
    cylinder(thermostat, x, 0, radius, 1, color, -0.5).rotation.z = Math.PI / 2;
  }
  // Seven-segment 21° display, read from the living room toward +X.
  const led = new T.MeshBasicMaterial({ color: "#bdf3e4" });
  for (const y of [-0.86, 0, 0.86]) {
    block(thermostat, [-1.52, y, -0.5], [0.04, 0.16, 0.9], ivory).material = led;
  }
  for (const [y,z] of [[0.43,-0.05], [-0.43,-0.95], [0.43,0.65], [-0.43,0.65]]) {
    block(thermostat, [-1.52, y, z], [0.04, 0.76, 0.16], ivory).material = led;
  }
  const degree = new T.Mesh(new T.TorusGeometry(0.18, 0.06, 6, 12), led);
  degree.rotation.y = -Math.PI / 2;
  degree.position.set(-1.54, 0.77, 1.16);
  thermostat.add(degree);
  const radiator = group(parent, "Black column radiator", [73, 0, 107.5]);
  for (const y of [4, 16]) block(radiator, [0, y, 0], [2.5, 1.6, 30], charcoal, 0.6);
  radiatorColumns(radiator, 7, 2, 10, [4, 15, 1.4], charcoal);
  radiatorTrim(radiator, [2.25, 16, 14]);
  for (const z of [-13, 13]) cylinder(radiator, 0, z, 0.55, 3, charcoal);
}
