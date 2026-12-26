import * as T from "three";

export function sharedFinish(build: () => T.MeshStandardMaterial) {
  let material: T.MeshStandardMaterial | undefined;
  return () => material ??= build();
}

export function surfaceMaps(name: string, size: number, pixels: Uint8Array, relief: Uint8Array,
  u = 1, v = u, rotation = 0) {
  const map = new T.DataTexture(pixels, size, size);
  const bumpMap = new T.DataTexture(relief, size, size, T.RedFormat);
  map.name = name;
  bumpMap.name = `${name} relief`;
  map.colorSpace = T.SRGBColorSpace;
  for (const texture of [map, bumpMap]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(u, v);
    texture.rotation = rotation;
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }
  return { map, bumpMap };
}

const finishes = {
  wood: { span: 24, roughness: 0.54, metalness: 0, bumpScale: 0.036 },
  plaster: { span: 18, roughness: 0.94, metalness: 0, bumpScale: 0.021 },
  fabric: { span: 8, roughness: 0.98, metalness: 0, bumpScale: 0.043 },
  metal: { span: 12, roughness: 0.33, metalness: 0.68, bumpScale: 0.009 },
  ceramic: { span: 12, roughness: 0.38, metalness: 0, bumpScale: 0.012 },
};
type Finish = keyof typeof finishes;

function pattern(kind: Finish, u: number, v: number, noise: number) {
  switch (kind) {
    case "wood": {
      const arc = v * 24 + 0.52 * Math.sin(u + 3 * v) + 0.19 * Math.sin(3 * u - 5 * v);
      return 0.42 * Math.sin(arc) + 0.26 * Math.sin(arc * 3 + v) + 0.2 * Math.cos(7 * v) + 0.12 * noise;
    }
    case "plaster":
      return 0.55 * noise + 0.25 * Math.sin(4 * u + Math.cos(7 * v)) + 0.2 * Math.cos(6 * v - 3 * u);
    case "fabric": {
      const over = Math.cos(12 * u) * Math.cos(12 * v);
      return 0.4 * ((1 + over) * Math.cos(24 * u) + (1 - over) * Math.cos(24 * v)) + 0.2 * noise;
    }
    case "metal":
      return 0.48 * Math.sin(v * 73 + Math.sin(u)) + 0.32 * Math.cos(v * 55) + 0.2 * noise;
    case "ceramic":
      return 0.6 * Math.cos(3 * u + Math.sin(v * 5)) * Math.sin(v * 4) + 0.4 * noise;
  }
}

const maps = new Map<Finish, ReturnType<typeof surfaceMaps>>();
const materials = new Map<string, T.MeshStandardMaterial>();

function detail(kind: Finish) {
  const cached = maps.get(kind);
  if (cached) return cached;
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size);
  const contrast = { wood: 19, fabric: 12, plaster: 6, metal: 7, ceramic: 5 }[kind];
  const phase = 2 * Math.PI / size;
  let seed = 193;
  for (let i = 0; i < relief.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = pattern(kind, (i % size) * phase, Math.floor(i / size) * phase, seed / 2147483648 - 1);
    relief[i] = 128 + value * 120;
    pixels.fill(Math.round(255 + (value - 1) * contrast), i * 4, i * 4 + 3);
    pixels[i * 4 + 3] = 255;
  }
  const result = surfaceMaps(kind, size, pixels, relief);
  maps.set(kind, result);
  return result;
}

export function surfaceMaterial(kind: Finish, tint: T.ColorRepresentation) {
  const color = new T.Color(tint);
  const key = `${kind}:${color.getHexString()}`;
  let material = materials.get(key);
  if (!material) {
    const { roughness, metalness, bumpScale } = finishes[kind];
    material = new T.MeshStandardMaterial({ color, roughness, metalness, bumpScale, ...detail(kind) });
    material.name = key;
    materials.set(key, material);
  }
  return material;
}

export function finishBox(part: T.Mesh, kind: Finish, tint: T.ColorRepresentation) {
  const { position, normal, uv } = part.geometry.attributes;
  const span = finishes[kind].span;
  const point = new T.Vector3();
  const size = new T.Vector3();
  part.geometry.computeBoundingBox();
  part.geometry.boundingBox!.getSize(size).multiply(part.scale);
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).multiply(part.scale).add(part.position);
    const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i));
    const side = nx > ny && nx > nz;
    const top = !side && ny > nz;
    const a = side ? "z" : "x";
    const b = top ? "z" : "y";
    const swap = kind === "wood" && size[b] > size[a];
    uv.setXY(i, point[swap ? b : a] / span, point[swap ? a : b] / span);
  }
  uv.needsUpdate = true;
  part.material = surfaceMaterial(kind, tint);
  return part;
}
