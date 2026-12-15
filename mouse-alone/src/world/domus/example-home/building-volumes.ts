import type { Layer, Palette, Volume } from "../floorplan-data.ts";

const plaster: Palette = ["#e6c399", "#8e725b", "#bb9879"];
const trim: Palette = ["#bb9672", "#665749", "#896f58"];
const glass: Palette = ["#dbddc1", "#647976", "#aabcb1"];
const fabric: Palette = ["#b2b18c", "#747c63", "#939778"];
const wood: Palette = ["#cfab7b", "#836149", "#a37d58"];
const iron: Palette = ["#747267", "#414746", "#545953"];
const rail: Palette = ["#a9afa0", "#525c55", "#798577"];
const walnut: Palette = ["#9b7156", "#62473c", "#775640"];
const upholstery: Palette = ["#e6d7bd", "#a58d75", "#c5b297"];
const screen: Palette = ["#596c79", "#34424c", "#435660"];
const lampShade: Palette = ["#fff2ca", "#d0b991", "#ecd9ad"];
const deskWood: Palette = ["#b98152", "#795039", "#9c6545"];

// The basic protected plan can use these furniture volumes. The detailed demo
// replaces them with custom models, without changing the room's fixtures.
export const officeFurnitureProxies: Volume[] = [
  { box: [85, 35, 93, 46], height: 39, palette: upholstery },
  { box: [154, 35, 162, 46], height: 39, palette: upholstery },
  { box: [83, 55, 85, 59], height: 23, palette: iron },
  { box: [78, 51, 90, 63], height: 8, z: 20, palette: lampShade, taper: 2.5 },
  { box: [92, 70, 116, 92], height: 9, palette: upholstery },
  { box: [88, 67, 94, 94], height: 19, palette: upholstery },
  { box: [93, 67, 113, 71], height: 13, palette: walnut },
  { box: [93, 90, 113, 94], height: 13, palette: walnut },
  { box: [73, 119, 93, 187], height: 23, palette: walnut },
  { box: [77, 125, 87, 136], height: 3, z: 23, palette: wood },
  { box: [75, 156, 91, 170], height: 4, z: 23, palette: upholstery },
  { box: [72, 193, 91, 236], height: 46, palette: walnut },
  { box: [152, 82, 175, 108], height: 13, palette: walnut },
  { box: [169, 84, 172, 106], height: 24, z: 13, palette: iron },
  { box: [146, 112, 172, 117], height: 13, palette: iron },
  { box: [146, 218, 172, 224], height: 13, palette: iron },
  { box: [154, 198, 169, 221], height: 12, palette: iron },
  { box: [144, 111, 174, 226], height: 4, z: 12, palette: deskWood },
  { box: [150, 117, 164, 135], height: 3, z: 16, palette: upholstery },
  { box: [165, 140, 169, 174], height: 19, z: 16, palette: screen },
  { box: [149, 149, 157, 169], height: 2, z: 16, palette: iron },
  { box: [151, 174, 155, 180], height: 2, z: 16, palette: fabric },
  { box: [155, 207, 171, 221], height: 4, z: 16, palette: upholstery },
  { box: [123, 156, 140, 174], height: 7, z: 5, palette: iron },
  { box: [120, 153, 125, 177], height: 17, z: 7, palette: iron },
];

export const thirdFloorProxies: Volume[] = [
  { box: [66, 23, 294, 26], height: 17, palette: rail },
  { box: [65, 24, 69, 84], height: 14, palette: rail },
  { box: [290, 24, 294, 84], height: 12, palette: rail },
  { box: [66, 81, 92, 87], height: 40 },
  { box: [92, 82, 189, 86], height: 32, palette: glass },
  { box: [189, 81, 232, 87], height: 40 },
  { box: [232, 82, 268, 86], height: 32, palette: glass },
  { box: [268, 81, 294, 87], height: 40 },
  { box: [273, 95, 289, 232], height: 12, palette: wood },
  { box: [215, 234, 289, 253], height: 12, palette: wood },
  { box: [77, 241, 88, 327], height: 21, palette: fabric },
  { box: [86, 241, 120, 249], height: 15, palette: fabric },
  { box: [86, 319, 120, 327], height: 15, palette: fabric },
  { box: [188, 263, 200, 324], height: 9, palette: wood },
  { box: [190, 277, 193, 310], height: 24, z: 8, palette: iron },
  { box: [265, 488, 286, 550], height: 11, palette: wood },
];

export const studioWindowProxy: Volume = { box: [197, 30, 271, 34], height: 31, palette: glass };

// Each layer shares coordinates with its room outlines.
// The entrance and terrace have their own drawing scales and stack offsets.
export const layers: Layer[] = [
  {
    offset: [265, 439], scale: 0.51,
    slabs: [[52, 174, 184, 316], [106, 13, 184, 174]],
    volumes: [
      { box: [180, 13, 187, 315], height: 8, palette: trim },
      { box: [106, 13, 184, 19], height: 19 },
      { box: [103, 113, 109, 235], height: 16 },
      { box: [49, 171, 56, 315], height: 24 },
      { box: [52, 313, 184, 318], height: 6, palette: trim },
    ],
  },
  {
    offset: [-66, -84], scale: 1,
    slabs: [[66, 21, 294, 571], [128, 571, 207, 600]],
    volumes: [
      { box: [64, 84, 70, 571], height: 42 },
      ...thirdFloorProxies,
      { box: [204, 256, 210, 342], height: 16 },
      { box: [204, 406, 210, 462], height: 16 },
      { box: [207, 277, 291, 282], height: 11 },
      { box: [210, 316, 212, 322], height: 14 },
      { box: [236, 316, 291, 322], height: 14 },
      { box: [207, 457, 227, 462], height: 14 },
      { box: [252, 457, 291, 462], height: 14 },
      { box: [204, 462, 210, 568], height: 14 },
      { box: [291, 84, 296, 571], height: 7, palette: trim },
      { box: [66, 568, 81, 574], height: 7, palette: trim },
      { box: [129, 568, 146, 574], height: 7, palette: trim },
      { box: [189, 568, 228, 574], height: 7, palette: trim },
      { box: [266, 568, 294, 574], height: 7, palette: trim },
    ],
  },
  {
    offset: [-66, -32], scale: 1,
    slabs: [[66, 32, 294, 581]],
    volumes: [
      { box: [64, 32, 70, 553], height: 43 },
      { box: [66, 29, 86, 35], height: 43 },
      { box: [86, 29, 159, 35], height: 6, z: 37 },
      { box: [159, 29, 197, 35], height: 43 },
      studioWindowProxy,
      { box: [197, 29, 271, 35], height: 6.25, z: 36.75 },
      { box: [271, 29, 294, 35], height: 43 },
      { box: [177, 34, 182, 247], height: 21 },
      ...officeFurnitureProxies,
      { box: [69, 247, 142, 252], height: 16 },
      { box: [173, 247, 190, 252], height: 16 },
      { box: [222, 247, 246, 252], height: 16 },
      { box: [129, 252, 133, 259], height: 14 },
      { box: [129, 282, 133, 288], height: 14 },
      { box: [244, 248, 250, 262], height: 14 },
      { box: [244, 285, 250, 297], height: 14 },
      { box: [250, 291, 291, 297], height: 14 },
      { box: [68, 288, 201, 294], height: 14 },
      { box: [199, 294, 205, 329], height: 14 },
      { box: [199, 353, 205, 393], height: 14 },
      { box: [69, 387, 200, 393], height: 12 },
      { box: [199, 401, 216, 407], height: 14 },
      { box: [243, 401, 291, 407], height: 14 },
      { box: [291, 32, 296, 407], height: 7, palette: trim },
      { box: [275, 407, 281, 554], height: 7, palette: trim },
      { box: [66, 550, 160, 555], height: 7, palette: trim },
      { box: [199, 550, 281, 555], height: 7, palette: trim },
    ],
  },
  {
    offset: [-15, 105], scale: 0.735,
    slabs: [[15, 15, 325, 461]],
    volumes: [],
  },
];
