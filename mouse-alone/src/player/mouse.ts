import * as T from 'three';
import { game } from '../config/game.ts';

const resting = { speed: 0, vertical: 0, grounded: true, placed: false };

function tailGeometry() {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(),
    new T.Vector3(0.08, -0.22, 0.48),
    new T.Vector3(0.38, -0.29, 1),
    new T.Vector3(0.32, -0.21, 1.4),
    new T.Vector3(0.06, -0.11, 1.66),
  ]);
  const tube = new T.TubeGeometry(path, 32, 0.066, 10);
  const { position, uv } = tube.attributes;
  const point = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i);
    point.fromBufferAttribute(position, i).lerp(path.getPointAt(t), 0.78 * t);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return tube;
}

function createQuilt() {
  const quilt = new T.Group();
  quilt.name = 'quilt';
  const cloth = new T.MeshStandardMaterial({ color: 0x52859a, side: T.DoubleSide });
  const trim = new T.MeshStandardMaterial({ color: 0xffdfae });
  const arch = (x: number) => new T.Vector3(x, 0.99 * Math.exp(-2.2 * x ** 4), 0);
  const edge = Array.from({ length: 41 }, (_, i) => arch((i - 20) / 16));
  const fold = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge), 40, 0.075, 10), trim);
  fold.name = 'quilt fold';
  const sheet = new T.PlaneGeometry(1, 1, 40, 32);
  const { position, uv } = sheet.attributes;
  for (let i = 0; i < position.count; i++) {
    const { x, y } = edge[i % edge.length];
    const z = 1 - uv.getY(i);
    const height = y * (1 - 0.59 * T.MathUtils.smoothstep(z, 0.34, 0.69));
    position.setXYZ(i, x, height + 0.018 * Math.sin(z * 10 * Math.PI) ** 2, z);
  }
  sheet.computeVertexNormals();
  const cover = new T.Mesh(sheet, cloth);
  quilt.add(cover, fold);
  quilt.visible = false;
  function pull(tucked: number, sleep: number, breath: number) {
    quilt.visible = tucked > 0;
    const lift = T.MathUtils.smoothstep(tucked, 0, 0.24);
    quilt.position.set(0, -game.radius, 1.24 - 1.42 * tucked);
    quilt.scale.y = lift * (1.1 - 0.18 * sleep + 0.024 * breath);
    cover.scale.z = 2.6 - quilt.position.z;
  }
  return { quilt, pull };
}

export function createMouse() {
  const root = new T.Group();
  function pivot(parent: T.Group, name: string, x: number, y: number, z: number) {
    const joint = new T.Group();
    joint.name = name;
    joint.position.set(x, y, z);
    parent.add(joint);
    return joint;
  }
  const material = (color: number, roughness = 0.9) => new T.MeshStandardMaterial({ color, roughness });
  const fur = material(0xba7950),
    cream = material(0xffdfae),
    pink = material(0xf28e84);
  const scarf = material(0xd43326),
    eyes = material(0x26171b, 0.2);
  const glint = new T.MeshBasicMaterial({ color: 0xfff9e9 });
  const sphere = new T.SphereGeometry(1, 24, 16);
  function oval(
    parent: T.Group,
    surface: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const part = new T.Mesh(sphere, surface);
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    parent.add(part);
    return part;
  }
  const body = pivot(root, 'body', 0, 0, 0);
  oval(body, fur, 0, 0, 0.24, 0.5, 0.46, 0.69);
  oval(body, cream, 0, -0.13, -0.04, 0.45, 0.32, 0.58);
  oval(body, scarf, 0, 0.13, -0.21, 0.51, 0.45, 0.19).rotation.x = 0.3;
  oval(body, scarf, 0.44, 0.28, -0.08, 0.14, 0.14, 0.14);
  const ribbon = pivot(body, 'ribbon', 0.44, 0.28, -0.08);
  ribbon.rotation.y = 0.19;
  oval(ribbon, scarf, 0, 0, 0.31, 0.125, 0.092, 0.38);
  oval(ribbon, material(0xffb83f), 0, 0, 0.51, 0.115, 0.085, 0.062);
  const head = pivot(body, 'head', 0, 0.22, -0.45);
  oval(head, fur, 0, 0, 0, 0.48, 0.46, 0.5);
  const muzzle = pivot(head, 'muzzle', 0, -0.1, -0.39);
  oval(muzzle, cream, 0, 0, 0, 0.34, 0.23, 0.32);
  oval(muzzle, material(0x743338, 0.4), 0, 0.08, -0.3, 0.108, 0.085, 0.075);
  const whiskers: T.Vector3[] = [];
  const limbs = [-1, 1].map((side) => {
    const ear = pivot(head, 'ear', side * 0.32, 0.19, 0.1);
    ear.rotation.y = -side * 0.45;
    oval(ear, fur, 0, 0.19, 0, 0.33, 0.36, 0.12);
    oval(ear, pink, 0, 0.19, -0.065, 0.26, 0.29, 0.092);
    const eye = oval(head, eyes, side * 0.31, 0.07, -0.36, 0.104, 0.13, 0.098);
    const shine = oval(head, glint, side * 0.34, 0.12, -0.443, 0.029, 0.029, 0.029);
    for (const dy of [-1, 0, 1]) {
      whiskers.push(
        new T.Vector3(side * 0.15, 0, -0.22),
        new T.Vector3(side * 0.72, dy * 0.11, -0.21 + dy * 0.08),
      );
    }
    const paws = [-1, 1].map((end) => {
      const z = end === 1 ? 0.49 : -0.36;
      const paw = oval(root, pink, side * 0.32, -0.395, z, 0.14, 0.095, 0.21);
      paw.name = end === 1 ? 'hind paw' : 'front paw';
      return { paw, z, end };
    });
    return { side, ear, paws, eye, shine };
  });
  muzzle.add(
    new T.LineSegments(
      new T.BufferGeometry().setFromPoints(whiskers),
      new T.LineBasicMaterial({ color: 0xffe7d0 }),
    ),
  );
  const tail = new T.Mesh(tailGeometry(), pink);
  tail.name = 'tail';
  tail.position.set(0, -0.08, 0.68);
  root.add(tail);
  const { quilt, pull } = createQuilt();
  root.add(quilt);
  root.traverse((p) => (p.castShadow = p.receiveShadow = true));

  let time = 0,
    phase = 0,
    gait = 0,
    run = 0,
    flight = 0,
    pitch = 0,
    impact = 0,
    lag = 0,
    scent = 0;
  let falling = 0;
  function animate(
    dt: number,
    motion = resting,
    turn = 0,
    sniff = false,
    meal: { chewing: number; settled: number; tucked?: number } = { chewing: 0, settled: 0 },
  ) {
    if (dt <= 0) return;
    const { speed, vertical, grounded, placed } = motion;
    const ease = (value: number, target: number, rate: number) =>
      T.MathUtils.damp(value, target, rate, dt);
    if (placed) {
      falling = impact = lag = 0;
    }
    time += dt;
    lag = ease(T.MathUtils.clamp(lag - (placed ? 0 : turn), -1.05, 1.05), 0, 8);
    if (grounded && falling > 8) impact = Math.min(1, falling / game.jump);
    falling = -vertical;
    impact = ease(impact, 0, 13);
    flight = ease(flight, grounded ? 0 : 1, 20);
    pitch = ease(pitch, T.MathUtils.clamp(vertical / game.jump, -1, 1), 16);
    gait = ease(gait, grounded ? T.MathUtils.smoothstep(speed, 0.2, game.speed) : 0, 19);
    run = ease(run, T.MathUtils.smoothstep(speed, game.speed, game.sprint), 14);
    phase += dt * (21 + 10 * run) * gait;
    const stride = Math.sin(phase);
    const idle = (1 - gait) * (1 - flight);
    const breath = Math.sin(time * 3.8) * idle;
    scent = ease(scent, sniff ? 1 : 0, 10);
    const { tucked = 0, settled } = meal;
    pull(tucked, settled, breath);
    const sniffing = (1 - settled) * Math.max(scent, idle * Math.max(0, Math.sin(time * 1.7)) ** 6);
    const nose = sniffing * (0.5 + 0.5 * Math.sin(time * 26));
    body.position.y = 0.014 * breath + gait * (0.04 + 0.04 * run) * stride ** 2 - 0.1 * impact;
    body.scale.y = 1 + 0.036 * breath - 0.18 * impact;
    body.rotation.x = 0.28 * pitch + stride * gait * (0.035 + 0.09 * run);
    body.rotation.z = gait * 0.05 * stride - 0.1 * lag;
    head.rotation.x = breath * 0.04 + sniffing * 0.17 + nose * 0.095 - body.rotation.x * 0.4;
    muzzle.position.z = -0.39 - nose * 0.052;
    ribbon.rotation.x = 0.14 - 0.31 * run + 0.12 * stride * gait;
    tail.rotation.y = lag + Math.sin(time * 3) * 0.12 + gait * stride * 0.1;
    tail.rotation.x = -0.17 * flight - 0.06 * gait;
    head.rotation.x -= 0.28 * meal.chewing + 0.16 * meal.settled;
    head.rotation.z = 0.32 * settled;
    head.position.y = 0.22 - 0.17 * settled;
    muzzle.position.y = -0.1 - 0.075 * meal.chewing;
    body.position.y -= 0.08 * meal.settled;
    body.scale.y -= 0.12 * meal.settled;
    for (const { side, ear, paws, eye, shine } of limbs) {
      eye.scale.y = 0.13 - 0.11 * meal.settled;
      shine.visible = meal.settled < 0.4;
      const twitch = Math.max(0, Math.cos(time * 2.2 + side * 0.48)) ** 24;
      ear.rotation.z =
        -side *
        (0.39 + 0.26 * twitch * (1 - settled) + 0.16 * impact - 0.12 * sniffing + 0.34 * settled);
      ear.rotation.x = 0.34 * run + 0.16 * flight + gait * stride * 0.07;
      for (const { paw, z, end } of paws) {
        const step = phase + side * run * 0.95;
        const beat = side * end;
        paw.position.z = z + beat * Math.cos(step) * gait * (0.14 + 0.08 * run) - end * flight * 0.09;
        paw.position.y = -0.395 + Math.max(0, beat * Math.sin(step)) * gait * 0.14 + flight * 0.15;
        if (end === -1) {
          const grip = T.MathUtils.smoothstep(tucked, 0.15, 0.48);
          paw.position.x = side * (0.32 + 0.31 * grip);
          paw.position.z = T.MathUtils.lerp(paw.position.z, quilt.position.z - 0.08, grip);
          paw.position.y = T.MathUtils.lerp(paw.position.y, -game.radius + 0.7 * quilt.scale.y, grip);
        }
      }
    }
  }
  for (const { side, ear } of limbs) ear.rotation.z = -side * 0.39;
  return { root, animate };
}
