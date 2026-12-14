import * as THREE from "three";
import type { ModelTools } from "../three-floor-model.ts";

export function addOfficeWindows(parent: THREE.Group, { box }: ModelTools) {
  const glass = new THREE.MeshStandardMaterial({
    color: "#badce8", roughness: 0.22, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, vertexColors: true,
  });
  const geometry = new THREE.PlaneGeometry(1, 1, 20, 12);
  const uv = geometry.getAttribute("uv");
  const colors: number[] = [];
  for (let i = 0; i < uv.count; i++) {
    // A soft streak catches the scene lighting without a reflection texture.
    const diagonal = uv.getX(i) - 0.8 * uv.getY(i);
    const sheen = Math.exp(-((diagonal - 0.08) ** 2) / 0.009);
    colors.push(1, 1, 1, 0.38 + 0.18 * sheen);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.userData.bakeForExport = true;

  const frame = "#2c2d2b";
  function addWindow(name: string, posts: [number, number, number], halfWidth: number, bottom: number) {
    const window = new THREE.Group();
    window.name = name;
    parent.add(window);
    const [left, middle, right] = posts;
    for (const x of posts) box(window, [x - halfWidth, 32.8, x + halfWidth, 35.6], 30, frame, bottom);
    for (const y of [bottom, bottom + 28.65]) {
      box(window, [left - halfWidth, 32.8, right + halfWidth, 35.6], 1.35, frame, y);
    }
    for (const [start, end] of [[left, middle], [middle, right]]) {
      const pane = new THREE.Mesh(geometry, glass);
      pane.name = "Office glass pane";
      pane.scale.set(end - start - 2 * halfWidth, 27.3, 1);
      pane.position.set((start + end) / 2, bottom + 15, 35.25);
      pane.raycast = () => {};
      window.add(pane);
    }
    return window;
  }

  const office = addWindow("Left office window", [86.7, 126.2, 158.3], 0.8, 7);
  box(office, [125.3, 35.6, 126.05, 36.3], 3.35, "#89877e", 20.25);

  const studio = addWindow("Right office window", [197.75, 234, 270.25], 0.75, 6.75);
  box(studio, [197, 29, 271, 35], 6.75, "#e3c9aa");
  box(studio, [196.75, 32.5, 271.25, 36.25], 0.65, "#ded6c9", 6.25);
  box(studio, [232.4, 35.6, 233.3, 36.15], 3.1, "#aaa99f", 19.8);
}
