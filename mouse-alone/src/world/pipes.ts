import * as T from 'three';
import type { FollowCamera } from '../camera/follow.ts';
import { game } from '../config/game.ts';
import { physics } from './physics.ts';

const amber = 0xffb33e;
export const exits = [
  { id: 'water', x: -30, z: -30, color: 0x43dfef },
  { id: 'vent', x: 30, z: -60, color: 0x9cc7ff },
  { id: 'bedroom', x: -30, z: -60, color: amber },
] as const;

export function pipeExit(p: T.Vector3) {
  return exits.find(({ x, z }) => Math.sign(x) * (p.x - x) >= 3 && Math.abs(p.z - z) < 5)?.id;
}

export function pipePassage(
  home: ReturnType<typeof physics>,
  pipes: ReturnType<typeof pipeMaze>,
  openings: ReturnType<typeof outlets>,
  mouse: T.Group,
  follow: FollowCamera,
) {
  let destination: 'duct' | (typeof exits)[number]['id'] | undefined;
  let elapsed = 0;
  let body = home;
  let reachedBedroom = false;
  function enter() {
    const pos = mouse.position;
    destination = body === home ? (openings.inside(pos) ? 'duct' : undefined) : pipeExit(pos);
    elapsed = 0;
  }
  function step() {
    if (!destination) return;
    const previous = elapsed;
    elapsed += game.step;
    if (previous < game.pipeFade && elapsed >= game.pipeFade) {
      const duct = destination === 'duct';
      reachedBedroom = destination === 'bedroom';
      body = duct ? pipes.body : home;
      mouse.position.copy(destination === 'duct' ? pipes.spawn : openings.destinations[destination]);
      body.place(mouse.position, destination === 'water' ? game.waterLaunch : 0);
      mouse.rotation.y = follow.yaw = duct ? 0 : destination === 'vent' ? Math.PI / 2 : -Math.PI / 2;
      follow.pitch = reachedBedroom ? 0.68 : 0.28;
    }
    if (elapsed < 2 * game.pipeFade) return;
    mouse.position.copy(body.move(new T.Vector3(), false, false));
    if (reachedBedroom)
      follow.pitch =
        0.18 +
        0.5 *
          T.MathUtils.smoothstep(
            mouse.position.y,
            openings.destinations.bedroom.y - 15,
            openings.destinations.bedroom.y,
          );
    if (body.motion.grounded) destination = undefined;
  }
  return {
    enter,
    step,
    get active() {
      return !!destination;
    },
    get body() {
      return body;
    },
    get reachedBedroom() {
      return reachedBedroom;
    },
    get opacity() {
      return destination
        ? T.MathUtils.smoothstep(Math.abs(elapsed - game.pipeFade), 0, game.pipeFade)
        : 1;
    },
  };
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

function coupling() {
  const profile = new T.Shape();
  profile.moveTo(-5, -5);
  profile.lineTo(-5, 5);
  profile.lineTo(5, 5);
  profile.lineTo(5, -5);
  profile.closePath();
  const opening = new T.Path();
  opening.moveTo(-3.6, -4.85);
  opening.lineTo(3.6, -4.85);
  opening.quadraticCurveTo(4.85, -4.85, 4.85, -3.6);
  opening.lineTo(4.85, 3.6);
  opening.quadraticCurveTo(4.85, 4.85, 3.6, 4.85);
  opening.lineTo(-3.6, 4.85);
  opening.quadraticCurveTo(-4.85, 4.85, -4.85, 3.6);
  opening.lineTo(-4.85, -3.6);
  opening.quadraticCurveTo(-4.85, -4.85, -3.6, -4.85);
  profile.holes.push(opening);
  return new T.Mesh(
    new T.ExtrudeGeometry(profile, {
      depth: 0.3,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 4,
    }).center(),
    new T.MeshStandardMaterial({ color: 0x94a9ac, metalness: 0.58, roughness: 0.31 }),
  );
}

function airflow(scene: T.Scene) {
  const dust = new T.BufferAttribute(new Float32Array(480 * 3), 3);
  const wisps = new T.BufferAttribute(new Float32Array(48 * 6), 3);
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute('position', dust),
    new T.PointsMaterial({
      size: 0.045,
      color: 0xffedcd,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  const streaks = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', wisps),
    new T.LineBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.15, depthWrite: false }),
  );
  motes.frustumCulled = streaks.frustumCulled = false;
  scene.add(motes, streaks);
  return (time: number) => {
    for (let i = 0; i < dust.count; i++) {
      const branch = i % 5;
      const outlet = exits[branch];
      const sign = outlet ? Math.sign(outlet.x) : 0;
      const phase = i * 2.39996;
      const speed = i * 2 < wisps.count ? 5 : 2;
      const travel = (i * 13.41 + time * speed) % (outlet ? 34 : 64);
      const drift = 3.6 * Math.sin(phase) + 0.4 * Math.sin(time + phase);
      const x = outlet ? sign * travel : drift;
      const y = 5 + 3.8 * Math.cos(i * 5.13) + 0.45 * Math.sin(time * 1.6 + phase);
      const z = outlet ? outlet.z + drift : 4 - travel;
      dust.setXYZ(i, x, y, z);
      const index = i * 2;
      if (index >= wisps.count) continue;
      wisps.setXYZ(index, x, y, z);
      wisps.setXYZ(index + 1, x - sign, y - 0.08, outlet ? z : z + 1);
    }
    dust.needsUpdate = wisps.needsUpdate = true;
  };
}

export function pipeMaze() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x10232b);
  scene.fog = new T.FogExp2(0x10232b, 0.027);
  const shell = new T.Group();
  scene.add(shell, new T.HemisphereLight(0xbdeaff, 0x638384, 0.95));
  const lamp = new T.PointLight(0xffebcc, 46, 22);
  scene.add(lamp);
  const collar = coupling();
  const drift = airflow(scene);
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
    if (x !== 0 || z !== 0) {
      const joint = collar.clone();
      joint.position.set(x - Math.sign(x) * 5, 5, x ? z : z + 5);
      if (x !== 0) joint.rotation.y = Math.PI / 2;
      scene.add(joint);
    }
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
    }
  }
  for (const { x, z, color } of exits) {
    const rim = new T.MeshBasicMaterial({ color, fog: false, toneMapped: false });
    const ring = new T.Mesh(new T.TorusGeometry(3.75, 0.18, 12, 48), rim);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x + Math.sign(x) * 4.7, 4.2, z);
    const opening = new T.Mesh(
      new T.CircleGeometry(3.75, 48),
      new T.MeshBasicMaterial({ color: 0x06161b, side: T.DoubleSide }),
    );
    opening.rotation.copy(ring.rotation);
    opening.position.copy(ring.position);
    scene.add(opening);
    for (const distance of [6, 16, 26]) {
      for (const side of [-1, 1]) {
        const marker = new T.Mesh(new T.BoxGeometry(1.6, 0.12, 0.08), rim);
        marker.position.set(Math.sign(x) * distance, 1.28, z + side * 4.96);
        scene.add(marker);
      }
    }
    const glow = new T.PointLight(color, 320, 28);
    glow.position.set(x, 3, z);
    const spill = new T.PointLight(color, 165, 21);
    spill.position.set(x * 0.38, 6, z);
    scene.add(ring, glow, spill);
  }
  debris(scene);
  shell.updateMatrixWorld();
  const spawn = new T.Vector3(0, 7, 0);
  function update(pos: T.Vector3, time: number) {
    lamp.position.copy(pos).add(new T.Vector3(0, 2, 0));
    drift(time);
  }
  return { scene, update, spawn, body: physics(shell, spawn) };
}
