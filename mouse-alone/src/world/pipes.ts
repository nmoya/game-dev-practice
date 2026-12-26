import * as T from 'three';
import { physics } from './physics.ts';

const amber = 0xffb33e;
const exits = [
  { id: 'water', x: -30, z: -30, color: 0x43dfef },
  { id: 'vent', x: 30, z: -60, color: 0x9cc7ff },
  { id: 'bedroom', x: -30, z: -60, color: amber },
] as const;

export function pipeExit(p: T.Vector3) {
  return exits.find(({ x, z }) => Math.sign(x) * (p.x - x) >= 3 && Math.abs(p.z - z) < 5)?.id;
}

function box(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function outlets(levels: T.Group[]) {
  const [, living, upper, roof] = levels;
  const ac = upper.getObjectByName('Air conditioner above the bed')!;
  const light = new T.MeshBasicMaterial({ color: amber, transparent: true, opacity: 0.65 });
  const slit = new T.Mesh(new T.PlaneGeometry(8, 0.36), light);
  slit.rotation.y = Math.PI / 2;
  slit.position.set(2.27, -1.85, 0);
  const indicator = new T.Mesh(new T.PlaneGeometry(1.9, 0.42), light);
  indicator.rotation.y = Math.PI / 2;
  indicator.position.set(2.27, 1.4, 11.4);
  ac.add(slit, indicator);
  const mouths = [302, 312].map((x) => {
    const rim = new T.Mesh(
      new T.TorusGeometry(1.75, 0.075, 8, 32),
      new T.MeshBasicMaterial({ color: amber }),
    );
    rim.rotation.y = Math.PI / 2;
    rim.position.set(x, 0, 12);
    roof.add(rim);
    return rim.getWorldPosition(new T.Vector3());
  });
  const water = new T.Mesh(
    new T.CircleGeometry(4.4, 48),
    new T.MeshStandardMaterial({ color: 0x42c6da, roughness: 0.18 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.x = 1.65;
  water.position.set(83, 12.38, 270);
  upper.add(water);
  const vent = living.getObjectByName('Ceiling')!;
  box(vent, 250, 47.8, 300, 12, 0.3, 9, 0x243038);
  for (let i = -5; i <= 5; i++) box(vent, 250 + i, 47.55, 300, 0.35, 0.3, 9, 0xb7c4c6);
  const destinations = {
    bedroom: upper.localToWorld(new T.Vector3(87, 29, 479.5)),
    water: upper.localToWorld(new T.Vector3(83, 12.9, 270)),
    vent: living.localToWorld(new T.Vector3(250, 46, 300)),
  };
  function inside(p: T.Vector3) {
    const { x, y, z } = roof.worldToLocal(p.clone());
    return (
      ((x >= 294 && x <= 301) || (x >= 313 && x <= 318)) && Math.abs(y) < 1.5 && Math.abs(z - 12) < 1.45
    );
  }
  return { destinations, inside, mouths, draft: slit.getWorldPosition(new T.Vector3()) };
}

function debris(scene: T.Scene) {
  const bone = 0xffedbe;
  const fish = new T.Group();
  fish.name = 'Fish skeleton';
  fish.position.set(-2.6, 0.12, -9);
  fish.rotation.y = 0.35;
  box(fish, 0, 0, 0, 0.16, 0.16, 4, bone);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      box(fish, side * 0.36, 0, i * 0.53 - 1, 0.9, 0.13, 0.12, bone).rotation.y = -side * 0.5;
    box(fish, side * 0.28, 0, 2, 0.14, 0.16, 0.96, bone).rotation.y = side * 0.8;
  }
  box(fish, 0, 0, -1.7, 1, 0.22, 0.9, bone);
  box(fish, 0, 0.12, -1.8, 0.28, 0.03, 0.28, 0x271f17);
  scene.add(fish);
  for (const [x, z, color] of [
    [3, -19, 0xc84629],
    [-3, -46, 0xe29d32],
    [17, -63, 0x348e86],
  ]) {
    const can = new T.Group();
    can.name = 'Empty can';
    can.position.set(x, 0.86, z);
    can.rotation.set(Math.PI / 2, 0, 0.48, 'YXZ');
    const shell = new T.Mesh(
      new T.CylinderGeometry(0.8, 0.8, 2.6, 24, 1, true),
      new T.MeshStandardMaterial({ color, side: T.DoubleSide }),
    );
    can.add(shell);
    for (const y of [-1.3, 0, 1.3]) {
      const rim = new T.Mesh(
        new T.TorusGeometry(0.8, 0.065, 8, 24),
        new T.MeshStandardMaterial({ color: 0xe9e5d4 }),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = y;
      can.add(rim);
    }
    scene.add(can);
  }
}

export function pipeMaze() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x10232b);
  scene.fog = new T.FogExp2(0x10232b, 0.027);
  const shell = new T.Group();
  scene.add(shell, new T.HemisphereLight(0xbdeaff, 0x638384, 1.55));
  const lamp = new T.PointLight(0xffebcc, 58, 22);
  scene.add(lamp);
  // Ten-unit duct sections. Leave shared faces open at both junctions.
  const cells = [
    [0, 0],
    [0, -10],
    [0, -20],
    [0, -30],
    [0, -40],
    [0, -50],
    [0, -60],
    [-10, -30],
    [-20, -30],
    [-30, -30],
    [-30, -60],
    [-20, -60],
    [-10, -60],
    [10, -60],
    [20, -60],
    [30, -60],
  ];
  for (const [x, z] of cells) {
    box(shell, x, -0.5, z, 10, 1, 10, 0x354a50);
    box(shell, x, 10.5, z, 10, 1, 10, 0x293f47);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (cells.some(([a, b]) => a === x + 10 * dx && b === z + 10 * dz)) continue;
      box(shell, x + 5.5 * dx, 5, z + 5.5 * dz, dx ? 1 : 10, 10, dz ? 1 : 10, 0x507279);
      for (const y of [1, 9]) {
        const bevel = box(
          scene,
          x + 4.5 * dx,
          y < 5 ? 0.5 : 9.5,
          z + 4.5 * dz,
          dx ? 1.55 : 10,
          0.14,
          dz ? 1.55 : 10,
          0x405e66,
        );
        const angle = ((y < 5 ? 1 : -1) * Math.PI) / 4;
        bevel.rotation.set(-dz * angle, 0, dx * angle);
        box(scene, x + 4.9 * dx, y, z + 4.9 * dz, dx ? 0.25 : 10, 0.22, dz ? 0.25 : 10, 0xb17b50);
      }
      box(scene, x + 4.9 * dx, 5, z + 4.9 * dz, dx ? 0.3 : 0.48, 10, dz ? 0.3 : 0.48, 0x28383d);
    }
  }
  for (const { x, z, color } of exits) {
    const ring = new T.Mesh(new T.TorusGeometry(3.75, 0.18, 12, 48), new T.MeshBasicMaterial({ color }));
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x + Math.sign(x) * 4.7, 4.2, z);
    const opening = new T.Mesh(
      new T.CircleGeometry(3.75, 48),
      new T.MeshBasicMaterial({ color: 0x06161b, side: T.DoubleSide }),
    );
    opening.rotation.copy(ring.rotation);
    opening.position.copy(ring.position);
    scene.add(opening);
    const glow = new T.PointLight(color, 160, 20);
    glow.position.set(x, 3, z);
    scene.add(ring, glow);
  }
  debris(scene);
  shell.updateMatrixWorld();
  const spawn = new T.Vector3(0, 7, 0);
  return { scene, lamp, spawn, body: physics(shell, spawn) };
}
