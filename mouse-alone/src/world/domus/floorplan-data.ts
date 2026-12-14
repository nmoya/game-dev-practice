export type Room = { label: string; slot?: string; areaId?: string; outline: string; devices?: string[] };
export type Floor = { label: string; tab: string; rooms: Room[] };
export type Box = [left: number, top: number, right: number, bottom: number];
export type Palette = [top: string, right: string, front: string];
export type Volume = { box: Box; height: number; palette?: Palette; z?: number; taper?: number };
export type Layer = { offset: [number, number]; scale: number; slabs: Box[]; volumes: Volume[] };
