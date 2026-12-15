// Pure helpers behind the map editor UI (kept out of the component so they can be unit-tested).
import { distance } from "./geometry.ts";
import type { Feature, FeatureType, GardenMap, Point, Shape } from "./types.ts";
import { ALLOWED_SHAPES, FEATURE_TYPES } from "./types.ts";

// --- undo / redo -----------------------------------------------------------------------------------------
export type History<T> = { past: T[]; present: T; future: T[] };
const MAX_UNDO = 100;
export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });
/** A new undo step. */
export const push = <T>(h: History<T>, next: T): History<T> => ({ past: [...h.past.slice(-(MAX_UNDO - 1)), h.present], present: next, future: [] });
/** Changes the present without a new undo step (continuous drags). */
export const replace = <T>(h: History<T>, next: T): History<T> => ({ ...h, present: next });
export const undo = <T>(h: History<T>): History<T> => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h);
export const redo = <T>(h: History<T>): History<T> => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h);

// --- points and edges ------------------------------------------------------------------------------------
const mm = (n: number) => Math.round(n * 1000) / 1000;
export const snap = (p: Point): Point => ({ x: mm(p.x), y: mm(p.y) });

/** Number of edges: a polygon is closed, a line is not. */
export const edgeCount = (points: Point[], closed: boolean) => (closed ? points.length : points.length - 1);

/** Gives edge i (point i → point i+1) the length `len` metres by moving its end point along the edge. */
export function setEdgeLength(points: Point[], i: number, len: number): Point[] {
  const j = (i + 1) % points.length;
  const a = points[i], b = points[j], d = distance(a, b);
  if (!(len > 0) || !Number.isFinite(len)) return points;
  const end = d > 0 ? { x: a.x + ((b.x - a.x) * len) / d, y: a.y + ((b.y - a.y) * len) / d } : { x: a.x + len, y: a.y };
  return points.map((p, k) => (k === j ? snap(end) : p));
}

/** Inserts a point in the middle of edge i. */
export function insertMidpoint(points: Point[], i: number): Point[] {
  const a = points[i], b = points[(i + 1) % points.length];
  return [...points.slice(0, i + 1), snap({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), ...points.slice(i + 1)];
}

export const removePoint = (points: Point[], i: number, min: number): Point[] => (points.length > min ? points.filter((_, k) => k !== i) : points);

export const rectangle = (a: Point, b: Point): Point[] => [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];

// --- handles (draggable points of a shape) -----------------------------------------------------------------
/** A circle has two handles: its centre and a point on its right edge that sets the radius. */
export function handles(s: Shape): Point[] {
  switch (s.kind) {
    case "polygon": case "line": return s.points;
    case "circle": return [s.center, { x: s.center.x + s.r, y: s.center.y }];
    case "point": return [s.at];
  }
}

export function moveHandle(s: Shape, i: number, p: Point): Shape {
  const q = snap(p);
  switch (s.kind) {
    case "polygon": case "line": return { ...s, points: s.points.map((o, k) => (k === i ? q : o)) };
    case "circle": return i === 0 ? { ...s, center: q } : { ...s, r: Math.max(0.05, mm(distance(s.center, q))) };
    case "point": return { kind: "point", at: q };
  }
}

// --- features --------------------------------------------------------------------------------------------
export const newId = () => `f-${crypto.randomUUID().slice(0, 8)}`;

/** Feature types that may use the given shape; beds first so a new polygon is a bed by default. */
export const typesFor = (kind: Shape["kind"]): FeatureType[] =>
  FEATURE_TYPES.filter((t) => ALLOWED_SHAPES[t].includes(kind)).sort((a, b) => Number(b === "bed") - Number(a === "bed"));

/** "B1", "B2", … : the first one not used yet. */
export function nextBedNumber(map: GardenMap): string {
  const used = new Set(map.features.flatMap((f) => (f.bed ? [f.bed.number.toUpperCase()] : [])));
  for (let n = 1; ; n++) if (!used.has(`B${n}`)) return `B${n}`;
}

export function changeType(map: GardenMap, f: Feature, type: FeatureType): Feature {
  const { bed: _bed, ...rest } = f; // eslint-disable-line @typescript-eslint/no-unused-vars
  return type === "bed" ? { ...rest, type, bed: f.bed ?? { number: nextBedNumber(map), kind: "raised" } } : { ...rest, type };
}

// --- view --------------------------------------------------------------------------------------------------
export type View = { x: number; y: number; w: number; h: number };
export const ASPECT = 1.5; // canvas width : height
export const defaultView = (): View => ({ x: 0, y: 0, w: 40, h: 40 / ASPECT });

/** A view that shows every feature with a margin. */
export function fitView(map: GardenMap): View {
  const pts = map.features.flatMap((f) => {
    const s = f.shape;
    return s.kind === "circle" ? [{ x: s.center.x - s.r, y: s.center.y - s.r }, { x: s.center.x + s.r, y: s.center.y + s.r }] : handles(s);
  });
  if (!pts.length) return defaultView();
  const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x));
  const y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  const w = Math.max((x1 - x0) * 1.2, (y1 - y0) * 1.2 * ASPECT, 10), h = w / ASPECT;
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}

/** Zooms around `at` (default: the view's centre), which stays put on screen; factor > 1 zooms in. */
export function zoomView(v: View, factor: number, at: Point = { x: v.x + v.w / 2, y: v.y + v.h / 2 }): View {
  const w = Math.min(2000, Math.max(2, v.w / factor)), k = w / v.w;
  return { x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k, w, h: w / ASPECT };
}

/** Shifts the view by a fraction of its size (wheel and arrow keys). */
export const panView = (v: View, fx: number, fy: number): View => ({ ...v, x: v.x + fx * v.w, y: v.y + fy * v.h });

/** Parses a number typed by a Slovak user ("4,3"); NaN when it isn't one. */
export const parseNumber = (s: string) => Number(s.replace(/\s/g, "").replace(",", "."));

export const centre = (s: Shape): Point => s.kind === "circle" ? s.center : s.kind === "point" ? s.at : { x: s.points.reduce((a, p) => a + p.x, 0) / s.points.length, y: s.points.reduce((a, p) => a + p.y, 0) / s.points.length };
