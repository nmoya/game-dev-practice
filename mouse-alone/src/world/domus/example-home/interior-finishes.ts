import * as T from "three";
import { sharedFinish, surfaceMaps } from "./surface-materials.ts";

export function printSurface(parent: T.Group, file: string, width: number, height: number,
  at: [number, number, number], angle = Math.PI / 2) {
  const material = new T.MeshStandardMaterial();
  if (typeof document !== "undefined") {
    material.map = new T.TextureLoader().load(`${import.meta.env.BASE_URL}assets/${file}.webp`);
    material.map.colorSpace = T.SRGBColorSpace;
    material.map.anisotropy = 4;
  }
  const surface = new T.Mesh(new T.PlaneGeometry(width, height), material);
  surface.position.set(...at);
  surface.rotation.y = angle;
  surface.name = file;
  parent.add(surface);
  return material.map;
}

function finish(base: string, draw: (ctx: CanvasRenderingContext2D) => void, u = 1, v = 1) {
  // Headless physics builds the same meshes without a canvas.
  if (typeof document === "undefined") return new T.MeshStandardMaterial({ color: base });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  draw(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(u, v);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.64 });
}

export const noseButton = sharedFinish(() => {
  return finish("#fff1d2", ctx => {
    ctx.scale(1, 8 / 1.8);
    ctx.fillStyle = "#492b19";
    ctx.font = "bold 58px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Tap nose to buy", 256, 58, 492);
  });
});

export const trainMatrix = sharedFinish(() => {
  const panel = finish("#101315", ctx => {
    ctx.font = "bold 54px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffb644";
    ctx.fillText("08:12 AMSTERDAM", 256, 128, 486);
    ctx.fillText("08:24 UTRECHT", 256, 384);
    const pixels = ctx.getImageData(0, 0, 512, 512).data;
    ctx.fillStyle = "#060708";
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 2; y < 512; y += 4) for (let x = 2; x < 512; x += 4) {
      const i = (512 * y + x) * 4;
      ctx.fillStyle = `rgb(${pixels[i]},${pixels[i + 1]},${pixels[i + 2]})`;
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  });
  panel.emissiveMap = panel.map;
  panel.emissive.setHex(0xffffff);
  return panel;
});

function tile(color: string, grout: string, repeat: number) {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size);
  const glaze = new T.Color(color).convertLinearToSRGB();
  const joint = new T.Color(grout).convertLinearToSRGB();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const edge = Math.min(x, y, size - x - 1, size - y - 1);
    const ripple = Math.sin(x * 0.19) * Math.sin(y * 0.24);
    const shade = edge < 2 ? joint : glaze;
    const i = y * size + x;
    const light = 253 + 2 * ripple;
    pixels.set([shade.r * light, shade.g * light, shade.b * light, 255], i * 4);
    relief[i] = Math.min(180, 32 + edge * 38) + ripple * 8;
  }
  const maps = surfaceMaps("Glazed square tile", size, pixels, relief, repeat);
  return new T.MeshStandardMaterial({ ...maps, roughness: 0.37, bumpScale: 0.075 });
}

export const slateTiles = sharedFinish(() => tile("#222426", "#777671", 1 / 8));
const whiteTiles = sharedFinish(() => tile("#faf8f3", "#aba9a4", 1 / 8));

export function tiledPanel(width: number, height: number, left = 0, bottom = 0) {
  const geometry = new T.PlaneGeometry(width, height);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, left + width / 2 + position.getX(i), bottom + height / 2 + position.getY(i));
  return new T.Mesh(geometry, whiteTiles());
}

export const speakerGrille = sharedFinish(() => {
  return finish("#462819", ctx => {
    ctx.fillStyle = "#ae8157";
    for (let y = 0; y < 512; y += 14) for (let x = 0; x < 512; x += 8)
      ctx.fillRect(x + (y % 28 ? 4 : 0), y, 4, 8);
    ctx.scale(1, 1.65);
    ctx.fillStyle = "#f4d18c";
    ctx.textAlign = "center";
    ctx.font = "italic bold 73px cursive";
    ctx.fillText("Marshall", 256, 180);
  });
});

export const wicker = sharedFinish(() => {
  return finish("#805633", ctx => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      ctx.save();
      ctx.translate(x * 32 + 16, y * 32 + 16);
      if ((x + y) % 2) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#c69961";
      ctx.fillRect(-16, -13, 32, 26);
      ctx.fillStyle = "#e7bb80";
      ctx.fillRect(-16, -10, 32, 5);
      ctx.restore();
    }
  }, 2, 2);
});

export const oakTop = sharedFinish(() => {
  return finish("#bc8856", ctx => {
    // Long cut grain, deflected around knots in each glued board.
    for (let board = 0; board < 8; board++) {
      const start = board * 64;
      const knot = 80 + (board * 151) % 340;
      ctx.fillStyle = board % 3 ? "#67351113" : "#ffd58c24";
      ctx.fillRect(start, 0, 64, 512);
      for (let i = 1; i < 64; i++) {
        ctx.beginPath();
        const distance = i - 30;
        for (let y = 0; y <= 512; y += 3) {
          const wave = Math.sin(y / 51 + board) * 2 + Math.sin(y / 14 + i / 12);
          const bend = distance * Math.exp(-((y - knot) ** 2 / 1300 + distance ** 2 / 175));
          ctx.lineTo(start + i + bend + wave * Math.sin(i * Math.PI / 64), y);
        }
        ctx.lineWidth = 0.5 + 0.6 * Math.abs(Math.sin(i * 42));
        ctx.strokeStyle = i % 5 === 0 ? "#67311562" : i % 2 ? "#ffe0a42f" : "#602c1224";
        ctx.stroke();
      }
    }
  });
});

const flamingos = sharedFinish(() => {
  return finish("#436953", ctx => {
    for (let row = 0; row < 2; row++) for (let col = -1; col <= 2; col++) {
      ctx.save();
      ctx.translate(128 + col * 256 + row * 128, 128 + row * 256);
      ctx.scale(row ? -1 : 1, 1);
      function oval(x: number, y: number, w: number, h: number, angle: number, color: string) {
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, angle, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }
      for (let i = 0; i < 5; i++) {
        oval(-99 + i * 5, 65 - i * 32, 32, 8, 0.8, "#345b46");
        oval(-72 + i * 5, 71 - i * 32, 29, 7, -0.65, "#608266");
      }
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#c49b86";
      ctx.lineWidth = 4;
      ctx.stroke(new Path2D("M-11 12 L-15 101 H-1 M1 14 L-25 64 L24 44"));
      ctx.strokeStyle = "#d1a291";
      ctx.lineWidth = 13;
      ctx.stroke(new Path2D("M17 7 C83 -16 -2 -62 35 -83 Q45 -90 54 -81"));
      oval(-9, 3, 43, 23, -0.12, "#d1a291");
      oval(-20, 1, 35, 14, -0.19, "#b47f74");
      oval(53, -81, 13, 11, 0, "#dbb09c");
      oval(57, -84, 2, 2, 0, "#243529");
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#293b31";
      ctx.stroke(new Path2D("M65 -78 Q79 -74 72 -62"));
      ctx.restore();
    }
  }, 162 / 48, 1);
});

export function wallFinishes(parent: T.Group) {
  for (const [width, x, z, angle] of [
    [190, 290.91, 182, -Math.PI / 2], [81, 250.5, 276.91, Math.PI],
  ]) {
    const stone = printSurface(parent, "backsplash", width, 32.4, [x, 31.8, z], angle);
    if (stone) {
      stone.wrapS = stone.wrapT = T.MirroredRepeatWrapping;
      stone.repeat.set(width / 31.5, 0.8);
    }
  }
  const paper = new T.Mesh(new T.PlaneGeometry(162, 48), flamingos());
  paper.name = "Sage flamingo wallpaper";
  paper.rotation.y = -Math.PI / 2;
  paper.position.set(203.94, 24, 487);
  parent.add(paper);
  // Inside faces only; split the hallway side at the door jambs.
  for (const [x, z, width, angle] of [
    [250.5, 282.06, 81, 0], [290.94, 299, 34, -Math.PI / 2],
    [263.5, 315.94, 55, Math.PI], [211, 315.94, 2, Math.PI],
    [210.06, 299, 34, Math.PI / 2],
  ]) {
    const border = tiledPanel(width, 24, angle === Math.PI ? 291 - x - width / 2 : 0);
    border.name = "White bathroom wall tiles";
    border.rotation.y = angle;
    border.position.set(x, 12, z);
    parent.add(border);
  }
}
