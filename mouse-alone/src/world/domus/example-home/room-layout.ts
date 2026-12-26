import type { Floor } from "../floorplan-data.ts";

export const entranceLanding = 235;
export const balconyLintel = 35.9;
export const floors: Floor[] = [
  {
    label: "Floor 2 · Entree", tab: "2 · Entree",
    rooms: [
      { label: "Entrance", slot: "entrance", outline: `M56 178H103V${entranceLanding}H180V312H56Z` },
      { label: "Stairs", slot: "entrance-stairs", outline: `M110 19H180V${entranceLanding}H110Z` },
    ],
  },
  {
    label: "Floor 3", tab: "3",
    rooms: [
      { label: "Living room", slot: "living", outline: "M70 88H204V567H70Z" },
      { label: "Kitchen", slot: "kitchen", outline: "M210 88H290V276H210Z" },
      { label: "Storage", slot: "storage", outline: "M210 462H290V567H210Z" },
      { label: "Hallway", slot: "hallway", outline: "M210 322H290V456H210Z" },
      { label: "Japanese Bathroom", slot: "japanese-bathroom", outline: "M210 282H291V316H210Z" },
      { label: "Large balcony", slot: "large-balcony", outline: "M67 22H293V80H67Z" },
      { label: "Small balcony", slot: "small-balcony", outline: "M129 575H206V599H129Z" },
    ],
  },
  {
    label: "Floor 4", tab: "4",
    rooms: [
      { label: "Left office", slot: "left-office", outline: "M70 36H176V246H70Z" },
      { label: "Right office", slot: "right-office", outline: "M182 36H290V241H245V246H182Z" },
      { label: "Bedroom", slot: "bedroom", outline: "M70 393H199V407H275V552H196V579H163V552H70Z" },
      { label: "Bathroom", slot: "bathroom", outline: "M70 294H199V387H70Z" },
      { label: "Landing", slot: "landing", outline: "M133 252H244V297H290V401H205V288H133Z" },
      { label: "Toilet", slot: "toilet", outline: "M70 252H129V288H70Z" },
      { label: "Boiler Room", slot: "boiler", outline: "M250 248H290V291H250Z" },
    ],
  },
  {
    label: "Dak", tab: "Dak · Roof",
    rooms: [
      { label: "Roof", slot: "roof", outline: "M18 18H322V175H258V211H322V293H257V423H322V458H18V263H37V185H18Z" },
      { label: "Roof stairs", slot: "roof-stairs", outline: "M262 298H322V418H262Z" },
    ],
  },
];
