import * as T from "three";
import type { Tools } from "./living-details.ts";
import { speakerGrille, wicker } from "./interior-finishes.ts";
import { finishBox, surfaceMaterial } from "./surface-materials.ts";
import { detail } from "./furniture.ts";

const charcoal = "#29292c";
const porcelain = "#f4f1e7";
const steel = "#9ca7a7";
const rattan = "#b58450";

function turned(profile: number[][]) {
  return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 32);
}

export function addEspressoMachine(base: T.Group, { block, cylinder, mesh }: Pick<Tools, "block" | "mesh" | "cylinder">) {
  const chrome = surfaceMaterial("metal", "#e1e3e3");
  const wood = "#8b4827";
  block(base, [0, 0.7, 0], [13, 1.4, 15.4], charcoal, 0.46);
  block(base, [2.4, 5.3, 0], [7.6, 8, 14.8], steel, 0.55).material = chrome;
  block(base, [-1.6, 8.6, 0], [8, 3.25, 14.8], steel, 0.56).material = chrome;
  for (const z of [-7.3, 7.3]) block(base, [2.5, 5.55, z], [7.2, 8.2, 0.7], wood, 0.3);
  for (let i = 0; i < 10; i++) block(base, [-3.9, 1.47, i * 1.4 - 6.3], [4.5, 0.22, 0.84], steel, 0.09).material = chrome;
  for (const z of [-5, 5]) {
    cylinder(base, -6, z, 0.92, 1.25, wood, 8.1).rotation.z = Math.PI / 2;
    cylinder(base, -6.68, z, 0.4, 0.14, steel, 8.65).rotation.z = Math.PI / 2;
  }
  cylinder(base, -5.7, 0, 1.25, 0.38, charcoal, 8.45).rotation.z = Math.PI / 2;
  cylinder(base, -5.92, 0, 1.06, 0.1, porcelain, 8.59).rotation.z = Math.PI / 2;
  block(base, [-6, 8.86, 0.18], [0.1, 0.85, 0.14], "#972d16").rotation.x = 0.7;
  cylinder(base, -3.8, 0, 1.8, 1.25, steel, 5.75).material = chrome;
  cylinder(base, -6.8, 0, 0.41, 3.3, wood, 4.55, 0.56).rotation.z = -Math.PI / 2;
  cylinder(base, -3.8, 0, 1.45, 2.1, porcelain, 1.6, 1.1);
  cylinder(base, -3.8, 0, 1.22, 0.04, "#552814", 3.7);
  const wand = new T.CatmullRomCurve3([new T.Vector3(-3,7,5), new T.Vector3(-3,5,5), new T.Vector3(-6,3,6)]);
  mesh(base, new T.TubeGeometry(wand, 14, 0.23, 8), steel).material = chrome;
  cylinder(base, 2.6, -3.9, 2.7, 3.3, "#52382c", 9.32, 1.95);
  cylinder(base, 2.6, -3.9, 2.87, 0.42, wood, 12.62);
}

export function addPetStation(parent: T.Group, { group, block, mesh, cylinder }: Tools) {
  const cabinet = group(parent, "Oak-door cupboard", [77, 0.15, 195]);
  for (const x of [-5, 5]) for (const z of [-9, 9])
    block(cabinet, [x, 1, z], [1, 2, 1], charcoal);
  block(cabinet, [0, 9, 0], [13, 14, 23], "#494f4c", 0.25);
  block(cabinet, [0.35, 16.4, 0], [13.7, 0.8, 23.5], "#b48051", 0.15);
  const metal = surfaceMaterial("metal", steel);
  for (const side of [-1, 1]) {
    block(cabinet, [6.8, 9, side * 5.65], [0.65, 13.5, 11], "#b48051", 0.15);
    block(cabinet, [7.13, 9, side * 5.65], [0.12, 11.4, 8.8], "#97633c", 0.06);
    block(cabinet, [7.3, 9, side * 1.4], [0.7, 3.4, 0.45], charcoal, 0.2);
  }

  const speaker = group(cabinet, "Marshall Acton III", [1, 16.8, 5]);
  const brass = "#cca260";
  block(speaker, [0, 1.7, 0], [3, 3.4, 5.2], "#94522f", 0.32);
  const grille = mesh(speaker, new T.PlaneGeometry(4.8, 2.78), charcoal);
  grille.rotation.y = Math.PI / 2;
  grille.position.set(1.51, 1.8, 0);
  grille.material = speakerGrille();
  block(speaker, [1.49, 0.32, 0], [0.06, 0.13, 4.75], brass);
  block(speaker, [0, 3.4, 0], [0.85, 0.04, 4.1], "#423e36");
  for (const z of [-0.75, 0, 0.75]) cylinder(speaker, 0, z, 0.23, 0.17, brass, 3.42);

  const feeding = group(parent, "Kibble bowls on wicker mat", [96, 0.15, 190]);
  block(feeding, [0, 0.12, 0], [8, 0.24, 15], rattan, 0.12).material = wicker();
  const bowl = turned([[0, 0], [2.4, 0], [3.1, 1.45], [2.8, 1.55], [2.2, 0.35], [0, 0.35]]);
  const pellets = new T.InstancedMesh(new T.DodecahedronGeometry(0.24), new T.MeshStandardMaterial(), 72);
  feeding.add(pellets);
  for (const z of [-3.5, 3.5]) {
    mesh(feeding, bowl, z < 0 ? "#648887" : porcelain).position.set(0, 0.24, z);
    cylinder(feeding, 0, z, 2.45, 0.85, "#693b22", 0.6, 2.1);
    for (let i = 0; i < 36; i++) {
      const r = Math.sqrt(i) * 0.39;
      const index = i + (z < 0 ? 0 : 36);
      pellets.setMatrixAt(index, new T.Matrix4().makeTranslation(
        r * Math.cos(i * 2.4), 1.7 - 0.09 * r, z + r * Math.sin(i * 2.4)));
      pellets.setColorAt(index, new T.Color(i % 3 ? "#93572f" : "#b97642"));
    }
  }

  const fountain = group(parent, "Steel cat water fountain", [199.3, 0.15, 265.5]);
  cylinder(fountain, 0, 0, 4, 2.45, "#161619", 0, 3.45);
  mesh(fountain, turned([[4, 2.45], [4.05, 2.95], [3.9, 3.1], [3.4, 3.1], [3.25, 2.5], [0, 2.5]]), steel)
    .material = metal;
  const water = new T.MeshStandardMaterial({ color: "#b1d1fa", roughness: 0.12 });
  cylinder(fountain, 0, 0, 3.32, 0.25, "#b1d1fa", 2.5).material = water;
  cylinder(fountain, 0, 0, 0.7, 2, steel, 2.7, 1.3).material = metal;
  cylinder(fountain, 0, 0, 1.5, 0.4, steel, 4.5, 0.9).material = metal;
  for (let i = 0; i < 4; i++) {
    const stream = new T.QuadraticBezierCurve3(
      new T.Vector3(0, 4.92, 0), new T.Vector3(2.6, 5.55, 0), new T.Vector3(2.6, 2.66, 0));
    fountain.add(new T.Mesh(new T.TubeGeometry(stream, 14, 0.14, 8), water).rotateY(i * Math.PI / 2));
  }
}

function fruitBasket(parent: T.Group, { group, mesh, cylinder }: Tools) {
  const basket = group(parent, "Bananas and pears in wicker basket", [225, 15.825, 157.7]);
  mesh(basket, turned([[0, 0], [3.7, 0], [5.4, 2.4], [5, 2.4], [3.45, 0.35], [0, 0.35]]), rattan)
    .material = wicker();
  for (const y of [0.2, 2.4])
    mesh(basket, new T.TorusGeometry(3.7 + y * 0.7, 0.2, 8, 40), "#936338")
      .rotateX(Math.PI / 2).position.y = y;
  for (const [x, z] of [[-2.6, -1.4], [0, -2.35], [2.5, -1]]) {
    const pear = group(basket, "Pear", [x, 0.35, z]);
    pear.rotation.z = -x * 0.12;
    mesh(pear, turned([[0, 0], [0.85, 0.1], [1.32, 0.9], [1.25, 1.65], [0.72, 2.6], [0.6, 3.3], [0, 3.5]]),
      x ? "#b3bb51" : "#d9c151");
    cylinder(pear, 0, 0, 0.09, 0.75, "#684326", 3.4);
  }
  for (let i = 0; i < 3; i++) {
    const banana = group(basket, "Banana", [0, 1.15 + i * 0.56, 2.8 - i * 1.05]);
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(-3.5, 2, 0), new T.Vector3(0, -1.55, 0), new T.Vector3(3.65, 1.65, 0));
    mesh(banana, new T.TubeGeometry(curve, 18, 0.59, 7), "#f6ca44");
    for (const end of [0, 1])
      mesh(banana, new T.SphereGeometry(0.49, 10, 8), "#90702d").position.copy(curve.getPoint(end));
  }
}

export function addKitchenDetails(parent: T.Group, tools: Tools, sinkEdge: number) {
  const { group, block } = tools;
  const fronts = "#555649";
  const pull = "#cfab74";
  for (const [x, start, count, width, side] of [[244, 90, 3, 26, 1], [271.6, 87, 7, 23.8, -1]]) {
    const drawers = group(parent, "Aisle drawers", [x, 0, start]);
    for (let i = 0; i < count; i++) for (const y of [4.55, 10.25]) {
      const z = (i + 0.5) * width;
      finishBox(block(drawers, [side * 0.17, y, z], [0.36, 5.42, width - 0.4], fronts, 0.16), "wood", fronts);
      detail(block(drawers, [side * 0.35, y, z], [0.22, 4.25, width - 1.65], fronts, 0.1), "wood", "#636457");
      finishBox(block(drawers, [side * 0.57, y + 1.25, z], [0.55, 0.45, 8], pull, 0.21), "metal", pull);
    }
  }
  const pantry = group(parent, "Over-appliance storage", [236.85, 37.75, 265]);
  block(pantry, [0, 5.125, 0], [50.3, 10.25, 22], charcoal);
  for (const x of [-12.55, 12.55]) {
    finishBox(block(pantry, [x, 5.1, -11.5], [24.8, 9.9, 1], fronts, 0.32), "wood", fronts);
    finishBox(block(pantry, [x, 1.45, -12.25], [8, 0.45, 0.6], pull, 0.21), "metal", pull);
  }
  const upper = group(parent, "Hanging wall cupboard", [291, 39.5, 142]);
  const length = sinkEdge - upper.position.z;
  block(upper, [-5, 0, length / 2], [10, 16.9, length], charcoal);
  for (let i = 0; i < 4; i++) {
    const z = (i + 0.5) * length / 4;
    finishBox(block(upper, [-10.45, 0, z], [0.9, 16.5, length / 4 - 0.32], fronts, 0.32), "wood", fronts);
    finishBox(block(upper, [-11.2, -6.5, z], [0.65, 0.45, 6], pull, 0.21), "metal", pull);
  }
  fruitBasket(parent, tools);
}
