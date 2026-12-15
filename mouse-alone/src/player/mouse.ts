import * as T from 'three';

export function createMouse() {
  const root = new T.Group();
  const fur = 0x817573,
    pink = 0xf49c94,
    cream = 0xffe6c6;
  const sphere = new T.SphereGeometry(1, 28, 18);
  function oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const part = new T.Mesh(sphere, new T.MeshStandardMaterial({ color }));
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    root.add(part);
    return part;
  }
  oval(fur, 0, 0, 0.2, 0.49, 0.45, 0.73);
  oval(cream, 0, -0.13, -0.04, 0.44, 0.32, 0.58);
  oval(fur, 0, 0.2, -0.47, 0.47, 0.45, 0.5);
  oval(cream, 0, 0.09, -0.83, 0.32, 0.22, 0.32);
  oval(0x592f35, 0, 0.18, -1.13, 0.103, 0.078, 0.07);
  const feet: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    oval(fur, s * 0.39, 0.55, -0.36, 0.32, 0.34, 0.11).rotation.y = -s * 0.44;
    oval(pink, s * 0.43, 0.56, -0.42, 0.248, 0.26, 0.085).rotation.y = -s * 0.44;
    oval(0x1e1721, s * 0.3, 0.28, -0.815, 0.092, 0.116, 0.09);
    oval(0xffffff, s * 0.335, 0.325, -0.886, 0.025, 0.025, 0.025);
    for (const z of [-0.38, 0.49]) feet.push(oval(pink, s * 0.32, -0.395, z, 0.14, 0.095, 0.215));
    for (const dy of [-1, 0, 1]) {
      const line = new T.BufferGeometry().setFromPoints([
        new T.Vector3(s * 0.15, 0.08, -1.05),
        new T.Vector3(s * 0.72, 0.11 + dy * 0.105, -1.08 + dy * 0.08),
      ]);
      root.add(new T.Line(line, new T.LineBasicMaterial({ color: 0xffe7d0 })));
    }
  }
  const tail = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0.2, -0.28, 0.54],
          [0.58, -0.29, 1.05],
          [0.52, -0.2, 1.43],
          [0.26, -0.1, 1.67],
        ].map((p) => new T.Vector3(...p)),
      ),
      32,
      0.046,
      10,
    ),
    new T.MeshStandardMaterial({ color: pink }),
  );
  tail.position.set(0, -0.08, 0.68);
  root.add(tail);
  oval(0xc83925, 0, 0.08, -0.225, 0.485, 0.435, 0.165).rotation.x = 0.25;
  oval(0xd6442d, 0.4, 0.25, 0.08, 0.125, 0.105, 0.36).rotation.y = 0.42;
  root.traverse((p) => (p.castShadow = p.receiveShadow = true));
  function animate(t: number, walking: boolean) {
    tail.rotation.y = Math.sin(t * 4) * 0.13;
    root.rotation.x = walking ? Math.sin(t * 22) * 0.07 : 0;
    feet.forEach(
      (foot, i) =>
        (foot.position.y =
          -0.395 + (walking ? 0.12 * Math.max(0, Math.sin(t * 22) * (i === 0 || i === 3 ? 1 : -1)) : 0)),
    );
  }
  return { root, animate };
}
