import * as T from 'three';

export function floorContacts(levels: T.Group[]) {
  const bounds = new T.Box3();
  for (const level of levels) bounds.expandByObject(level);
  bounds.expandByScalar(8);
  const { x, z } = bounds.min;
  const width = Math.ceil((bounds.max.x - x) * 2);
  const height = Math.ceil((bounds.max.z - z) * 2);
  const pixels = new Uint8Array(width * height * 4);
  levels.forEach((level, channel) => {
    level.traverseVisible((part) => {
      if (
        !(part instanceof T.Mesh) ||
        part instanceof T.InstancedMesh ||
        part.userData.decorative ||
        part.material.transparent
      )
        return;
      const { min, max } = new T.Box3().setFromObject(part);
      const gap = min.y - level.position.y;
      if (gap < -0.3 || gap > 9 || max.y - min.y < 1) return;
      const strength = 1 - Math.max(0, gap) * 0.065;
      const spread = 2.5 + gap * 0.55;
      const left = Math.floor((min.x - x - spread) * 2);
      const right = Math.ceil((max.x - x + spread) * 2);
      const top = Math.floor((min.z - z - spread) * 2);
      const bottom = Math.ceil((max.z - z + spread) * 2);
      for (let row = top; row < bottom; row++) {
        const pz = z + (row + 0.5) / 2;
        const dz = Math.max(min.z - pz, 0, pz - max.z);
        for (let col = left; col < right; col++) {
          const px = x + (col + 0.5) / 2;
          const dx = Math.max(min.x - px, 0, px - max.x);
          const fade = 1 - T.MathUtils.smoothstep(Math.sqrt(dx * dx + dz * dz), 0, spread);
          const index = (row * width + col) * 4 + channel;
          pixels[index] = Math.max(pixels[index], 255 * strength * fade);
        }
      }
    });
  });
  const texture = new T.DataTexture(pixels, width, height);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return { texture, region: new T.Vector4(x, z, width / 2, height / 2) };
}
