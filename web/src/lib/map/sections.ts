// Sections of a bed (ADR-0009, ADR-0019): free-form polygons or circles in map metres, lying on the bed.
import { area, circleOnBed, pointInShape } from "./geometry.ts";
import type { Point, Shape } from "./types.ts";
import { isShape } from "./validate.ts";

export type SectionShape = Extract<Shape, { kind: "polygon" | "circle" }>;
export type Section = { id: string; shape: SectionShape };

export const MAX_SECTIONS = 26;
const MIN_AREA_M2 = 0.01;

/** A, B, … Z: sections are named by their position. */
export const sectionLetter = (i: number) => String.fromCharCode(65 + i);

const side = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

/** Keeps the part of a polygon on one side of the line a-b (Sutherland-Hodgman). */
function clip(points: Point[], a: Point, b: Point, sign: 1 | -1): Point[] {
  const out: Point[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const sp = side(a, b, p) * sign, sq = side(a, b, q) * sign;
    if (sp >= 0) out.push(p);
    if (sp > 0 !== sq > 0 && sp !== 0 && sq !== 0) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  });
  return out;
}

/**
 * Splits a polygon along the infinite line through a and b into the part on each side, or null when the line
 * misses it. shortcut: a concave polygon cut into more than two pieces by one line stays one piece per side
 * (zero-width bridges); fine for beds, which are mostly convex.
 */
export function splitPolygon(points: Point[], a: Point, b: Point): [Point[], Point[]] | null {
  const parts = [clip(points, a, b, 1), clip(points, a, b, -1)];
  if (parts.some((p) => p.length < 3 || area({ kind: "polygon", points: p }) < MIN_AREA_M2)) return null;
  return [parts[0], parts[1]];
}

/** Problems with a section list for a bed of the given shape; empty when valid. */
export function validateSections(v: unknown, bed: Shape): string[] {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAX_SECTIONS) return [`1 to ${MAX_SECTIONS} sections required`];
  const errors: string[] = [], ids = new Set<string>();
  v.forEach((s: unknown, i: number) => {
    const o = s as { id?: unknown; shape?: unknown } | null;
    if (typeof o?.id !== "string" || !/^[\w-]{1,64}$/.test(o.id) || ids.has(o.id)) return void errors.push(`sections[${i}]: bad or duplicate id`);
    ids.add(o.id);
    const shape = o.shape;
    if (!isShape(shape) || (shape.kind !== "polygon" && shape.kind !== "circle")) return void errors.push(`sections[${i}]: bad shape`);
    const onBed = shape.kind === "circle" ? circleOnBed(shape, bed) : shape.points.every((p) => pointInShape(p, bed));
    if (!onBed) errors.push(`sections[${i}]: outside the bed`);
    if (area(shape) < MIN_AREA_M2) errors.push(`sections[${i}]: too small`);
  });
  return errors;
}
