import * as THREE from "three";
import { floors as demoFloors } from "./room-layout.ts";
import { layers as demoLayers, officeFurnitureProxies, studioWindowProxy, thirdFloorProxies } from "./building-volumes.ts";
import { addOfficeFurniture } from "./left-office-furnishings.ts";
import { addOfficeWindows } from "./office-windows.ts";
import { addStudioFurniture } from "./right-office-studio-furnishings.ts";
import { addEntranceFurnishings, addRoofFurnishings, addUpperFloorFurnishings, trackLight } from "./entrance-upper-floor-and-roof-furnishings.ts";
import { addThirdFloorFurnishings } from "./third-floor-furnishings.ts";
import { layThirdFloorParquet } from "./third-floor-herringbone-parquet.ts";
import { layFourthFloorBoards } from "./fourth-floor-oak-boards.ts";
import { dressRoofTerrace } from "./roof-deck-and-railings.ts";
import { tileEntrance } from "./entrance-tile-floor.ts";
import { createFloorModel, type ModelTools } from "../three-floor-model.ts";

const slabColors = ["#a9b5ad", "#c5a180", "#bd9674", "#828079"];
const roomColors = [
  ["#cddbd1", "#b99270"],
  ["#ddb485", "#a9c5b7", "#d4a47d", "#bccdc2", "#a7bdac", "#748d42", "#c79a7b"],
  ["#b98254", "#dcc49c", "#e0b989", "#46433f", "#bfcec3", "#44423e", "#be9878"],
  ["#d0a47b", "#acbdb1"],
];
const wood = "#a76e48";

export function createDemoModel() {
  return createFloorModel(demoFloors, demoLayers, {
    roomColor: (floor, room) => roomColors[floor][room],
    slabColor: (floor) => slabColors[floor],
    omitVolume: (volume) => volume === studioWindowProxy || officeFurnitureProxies.includes(volume) || thirdFloorProxies.includes(volume),
    decorate,
  });
}

function decorate(index: number, level: THREE.Group, fixtures: THREE.Group, tools: ModelTools) {
  const { mesh, box, cylinder, lamp } = tools;
  function plant(group: THREE.Group, x: number, z: number, size = 1) {
    cylinder(group, x, z, 8 * size, 10 * size, "#ad674e", 0, 6 * size);
    const canopy = mesh(group, new THREE.IcosahedronGeometry(10 * size, 1), "#71865d");
    canopy.scale.y = 1.15;
    canopy.position.set(x, 15 * size, z);
  }

  const furnishings = new THREE.Group();
  furnishings.name = "Furnishings";
  level.add(furnishings);
  function flushLight(room: string, x: number, z: number) {
    const fixture = new THREE.Group();
    fixture.name = `${room} ceiling light`;
    const scale = 1 / level.scale.y;
    fixture.scale.setScalar(scale);
    fixture.position.set(x, 48 * scale, z);
    furnishings.add(fixture);
    cylinder(fixture, 0, 0, 3.6, 0.8, "#58534d", -0.8);
    const shade = cylinder(fixture, 0, 0, 3.35, 1.15, "#fff5db", -1.95, 3);
    shade.material = new THREE.MeshBasicMaterial({ color: "#fff5db" });
    lamp(fixture, 0, 0, -2.35);
  }
  if (index === 0) {
    addEntranceFurnishings(furnishings, tools);
    const room = demoFloors[index].rooms[0];
    const surface = level.getObjectByName(room.label);
    if (surface instanceof THREE.Mesh) tileEntrance(surface, room.outline, tools);
    const staircase = new THREE.Group();
    staircase.name = "Entrance staircase";
    fixtures.add(staircase);
    const steps = 15;
    const start = 19; // Inside face of the back wall.
    const end = 247;
    const depth = (end - start) / steps;
    for (let step = 0; step < steps; step++) {
      box(staircase, [110, start + step * depth, 180, start + (step + 1) * depth], (steps - step) * 2.5, wood);
    }
    flushLight("Entrance", 96, 262);
  } else if (index === 1) {
    layThirdFloorParquet(level);
    addThirdFloorFurnishings(furnishings, tools);
    trackLight(furnishings, tools, 257, 174);
    flushLight("Storage", 241, 511);
    flushLight("Hallway", 232, 389);
    for (let step = 0; step < 8; step++) {
      const z = 322 + step * 12;
      box(fixtures, [255, z, 289, z + 12], (8 - step) * 1.7, wood);
    }
    plant(furnishings, 85, 47);
    plant(furnishings, 273, 52);
    lamp(level, 148, 472, 45);
  } else if (index === 2) {
    layFourthFloorBoards(level);
    addOfficeWindows(fixtures, tools);
    addOfficeFurniture(furnishings, mesh);
    addStudioFurniture(furnishings, tools);
    trackLight(furnishings, tools, 233, 126, 0.65);
    addUpperFloorFurnishings(furnishings, tools);
    box(fixtures, [66, 555, 160, 581], 2, "#a96c57");
    box(fixtures, [199, 555, 294, 581], 2, "#a96c57");
    for (let step = 0; step < 8; step++) {
      const z = 298 + step * 12;
      box(fixtures, [248, z, 289, z + 12], (8 - step) * 1.7, wood);
    }
    // Higher plan Z is left of the wardrobe in the isometric view.
    plant(furnishings, 261, 531, 0.95);
    lamp(level, 99, 69, 28);
    lamp(level, 161, 165, 42);
    flushLight("Boiler room", 270, 272);
    flushLight("Toilet", 99, 270);
  } else {
    dressRoofTerrace(level, fixtures, tools);
    addRoofFurnishings(furnishings, tools);
    plant(furnishings, 48, 47);
    plant(furnishings, 281, 46);
    plant(furnishings, 303, 64, 0.75);
    plant(furnishings, 44, 431);
    plant(furnishings, 291, 441);
    lamp(level, 131, 119, 32);
  }
}
