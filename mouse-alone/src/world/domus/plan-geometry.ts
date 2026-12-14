// Room outlines use only absolute, straight-line SVG path commands.
// Fail explicitly if a future outline uses a command this prototype can't model.
export function roomVertices(outline: string): [number, number][] {
  const tokens = outline.match(/-?(?:\d+(?:\.\d*)?|\.\d+)|[^\s,]/g) ?? [];
  const points: [number, number][] = [];
  let x = 0;
  let y = 0;
  let i = 0;
  const coordinate = () => {
    const token = tokens[i++];
    if (!token || !Number.isFinite(Number(token))) throw new Error("Missing room coordinate.");
    return Number(token);
  };
  while (i < tokens.length) {
    const command = tokens[i++];
    switch (command) {
      case "M":
        if (points.length) throw new Error("Room outlines must have one contour.");
        x = coordinate();
        y = coordinate();
        break;
      case "L":
        x = coordinate();
        y = coordinate();
        break;
      case "H": x = coordinate(); break;
      case "V": y = coordinate(); break;
      case "Z":
        if (i === tokens.length && points.length >= 3 && tokens[0] === "M") return points;
        throw new Error("Invalid closed room outline.");
      default: throw new Error(`Unsupported room outline command: ${command}`);
    }
    points.push([x, y]);
  }
  throw new Error("Room outline is not closed.");
}

export function roomCenter(outline: string): [number, number] {
  const points = roomVertices(outline);
  let twiceArea = 0;
  let x = 0;
  let y = 0;
  for (const [i, [ax, ay]] of points.entries()) {
    const [bx, by] = points[(i + 1) % points.length];
    const cross = ax * by - bx * ay;
    twiceArea += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return twiceArea ? [x / (3 * twiceArea), y / (3 * twiceArea)] : points[0];
}
