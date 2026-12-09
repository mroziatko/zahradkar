import type { GardenMap, Point, Shape } from "./types.ts";

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Shoelace formula; works for any simple polygon regardless of winding. */
export function polygonArea(points: Point[]) {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/** Edge lengths of a closed polygon: edge i goes from point i to point i+1. */
export const edgeLengths = (points: Point[]) => points.map((p, i) => distance(p, points[(i + 1) % points.length]));

export const polygonPerimeter = (points: Point[]) => edgeLengths(points).reduce((s, l) => s + l, 0);

/** Area in m² for shapes that have one; 0 for points and lines. */
export function area(shape: Shape) {
  if (shape.kind === "polygon") return polygonArea(shape.points);
  if (shape.kind === "circle") return Math.PI * shape.r ** 2;
  return 0;
}

export function perimeter(shape: Shape) {
  if (shape.kind === "polygon") return polygonPerimeter(shape.points);
  if (shape.kind === "circle") return 2 * Math.PI * shape.r;
  if (shape.kind === "line") return shape.points.slice(1).reduce((s, p, i) => s + distance(shape.points[i], p), 0);
  return 0;
}

/**
 * Factor that turns drawn units into metres, given one edge whose real length the admin knows.
 * Throws for a zero-length edge or a non-positive length.
 */
export function scaleFactorFromEdge(a: Point, b: Point, realLengthM: number) {
  const drawn = distance(a, b);
  if (!(drawn > 0) || !(realLengthM > 0)) throw new Error("Edge and real length must be positive");
  return realLengthM / drawn;
}

const scalePoint = (p: Point, f: number): Point => ({ x: p.x * f, y: p.y * f });

function scaleShape(s: Shape, f: number): Shape {
  switch (s.kind) {
    case "polygon": return { kind: "polygon", points: s.points.map((p) => scalePoint(p, f)) };
    case "circle": return { kind: "circle", center: scalePoint(s.center, f), r: s.r * f };
    case "point": return { kind: "point", at: scalePoint(s.at, f) };
    case "line": return { kind: "line", points: s.points.map((p) => scalePoint(p, f)), width: s.width * f };
  }
}

/** Scales the whole map (and its underlay) around the origin, e.g. after setting the scale from a known edge. */
export function scaleMap(map: GardenMap, f: number): GardenMap {
  return {
    ...map,
    features: map.features.map((feat) => ({ ...feat, shape: scaleShape(feat.shape, f) })),
    underlay: map.underlay && { ...map.underlay, x: map.underlay.x * f, y: map.underlay.y * f, width: map.underlay.width * f },
  };
}
