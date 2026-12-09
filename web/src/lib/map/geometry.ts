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

type Seg = [Point, Point];

function pointSegDist(p: Point, [a, b]: Seg) {
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

function segsCross([a, b]: Seg, [c, d]: Seg) {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}

const segDist = (s: Seg, t: Seg) =>
  segsCross(s, t) ? 0 : Math.min(pointSegDist(s[0], t), pointSegDist(s[1], t), pointSegDist(t[0], s), pointSegDist(t[1], s));

function inPolygon(p: Point, pts: Point[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    if (pts[i].y > p.y !== pts[j].y > p.y && p.x < ((pts[j].x - pts[i].x) * (p.y - pts[i].y)) / (pts[j].y - pts[i].y) + pts[i].x) inside = !inside;
  }
  return inside;
}

const segments = (pts: Point[]): Seg[] => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);

/** Gap in metres between the edges of two bed shapes (polygon or circle); 0 when they touch or overlap. */
export function shapeDistance(a: Shape, b: Shape): number {
  if (a.kind === "circle" && b.kind === "circle") return Math.max(0, distance(a.center, b.center) - a.r - b.r);
  if (a.kind === "circle" && b.kind === "polygon") return circleToPolygon(a, b);
  if (a.kind === "polygon" && b.kind === "circle") return circleToPolygon(b, a);
  if (a.kind !== "polygon" || b.kind !== "polygon") throw new Error("Only polygons and circles have edges");
  if (inPolygon(a.points[0], b.points) || inPolygon(b.points[0], a.points)) return 0;
  let best = Infinity;
  for (const s of segments(a.points)) for (const t of segments(b.points)) best = Math.min(best, segDist(s, t));
  return best;
}

function circleToPolygon(c: Extract<Shape, { kind: "circle" }>, p: Extract<Shape, { kind: "polygon" }>) {
  if (inPolygon(c.center, p.points)) return 0;
  return Math.max(0, Math.min(...segments(p.points).map((s) => pointSegDist(c.center, s))) - c.r);
}

/** True when p lies inside the polygon or circle, or within `tol` metres of its edge. */
export function pointInShape(p: Point, shape: Shape, tol = 0.01): boolean {
  if (shape.kind === "circle") return distance(p, shape.center) <= shape.r + tol;
  if (shape.kind !== "polygon") return false;
  return inPolygon(p, shape.points) || segments(shape.points).some((s) => pointSegDist(p, s) <= tol);
}

/** True when the circle lies wholly on the bed (within `tol` metres). */
export function circleOnBed(c: Extract<Shape, { kind: "circle" }>, bed: Shape, tol = 0.01): boolean {
  if (bed.kind === "circle") return distance(c.center, bed.center) + c.r <= bed.r + tol;
  if (bed.kind !== "polygon" || !inPolygon(c.center, bed.points)) return false;
  return segments(bed.points).every((s) => pointSegDist(c.center, s) >= c.r - tol);
}
