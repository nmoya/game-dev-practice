import type { Group } from "three";

type Point = [x: number, y: number, z: number];
type Block = (parent: Group, position: Point, size: Point, color: string, round?: number) => void;

// Center the casing on the mount, facing local +X.
export function addIndoorAc(mount: Group, block: Block, ...slots: string[]) {
  mount.userData.acSlots = slots;
  block(mount, [0, 0, 0], [4.1, 6.15, 32], "#f3eee4", 1.3);
  block(mount, [2.13, -1.85, 0], [0.25, 1.05, 27], "#827f74", 0.11);
  block(mount, [2.18, 1.4, 11.4], [0.15, 0.42, 1.9], "#728f77");
}
