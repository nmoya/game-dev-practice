import * as THREE from "three";
import type { ModelTools } from "../three-floor-model.ts";

export function addCurledCat(bed: THREE.Group, mesh: ModelTools["mesh"], cushionHeight: number, markings: "black" | "cream") {
  const cat = new THREE.Group();
  cat.name = "White cat";
  cat.position.set(0.2, cushionHeight, -0.15);
  cat.rotation.y = Math.PI / 8;
  bed.add(cat);

  const fur = "#f4f1e9";
  const part = (parent: THREE.Group, geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const result = mesh(parent, geometry, color);
    result.position.set(x, y, z);
    return result;
  };
  const oval = (parent: THREE.Group, position: [number, number, number], scale: [number, number, number], color = fur) => {
    const result = part(parent, new THREE.SphereGeometry(1, 10, 6), color, ...position);
    result.scale.set(...scale);
    return result;
  };
  const body = oval(cat, [-0.9, 1.2, -0.8], [3.45, 1.45, 3.8]);
  body.name = "Sleeping flank";
  body.rotation.y = -0.3;
  const tail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.2, 0.85, -2.6), new THREE.Vector3(-3.9, 0.75, 0.8),
    new THREE.Vector3(-2.2, 0.62, 3.6), new THREE.Vector3(0.9, 0.55, 3.35),
  ]);
  const curl = part(cat, new THREE.TubeGeometry(tail, 12, 0.48, 8, false), fur, 0, 0, 0);
  curl.name = "Curled tail";
  curl.pivot = tail.getPoint(0);

  const face = new THREE.Group();
  face.name = markings === "cream" ? "Cream face markings" : "Black face markings";
  face.position.set(1.7, 1.85, 1.35);
  cat.add(face);
  oval(face, [0, 0, 0], [1.95, 1.6, 1.7]);
  for (const x of [-1.12, 1.12]) {
    part(face, new THREE.ConeGeometry(0.72, 1.65, 3), fur, x, 1.4, -0.16).rotation.z = -x * 0.18;
    oval(face, [x * 0.74, 0.28, 1.48], [0.32, 0.14, 0.16], "#28272a");
  }
  if (markings === "cream") {
    oval(face, [-0.98, 0.77, 1.22], [0.65, 0.44, 0.34], "#d9b786");
    oval(face, [1.08, 0.72, 1.2], [0.42, 0.37, 0.28], "#e1c79d");
    oval(face, [0, -0.28, 1.71], [0.23, 0.16, 0.16], "#ad8175");
  } else {
    oval(face, [-0.98, 0.77, 1.16], [0.45, 0.34, 0.3], "#343236");
    oval(face, [0, -0.28, 1.71], [0.23, 0.16, 0.16], "#28272a");
  }
}
