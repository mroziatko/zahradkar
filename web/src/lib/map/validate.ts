import { ALLOWED_SHAPES, BED_KINDS, FEATURE_TYPES, type GardenMap, type Point, type Shape } from "./types.ts";

// The map arrives from the browser, so it is checked field by field before it is stored.
const LIMIT_M = 10_000; // coordinates beyond 10 km are not a garden
const MAX_FEATURES = 2_000;
const MAX_POINTS = 500;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown, min = -LIMIT_M, max = LIMIT_M): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const isPoint = (v: unknown): v is Point => isObj(v) && isNum(v.x) && isNum(v.y);
const isPoints = (v: unknown, min: number): v is Point[] => Array.isArray(v) && v.length >= min && v.length <= MAX_POINTS && v.every(isPoint);

export function isShape(v: unknown): v is Shape {
  if (!isObj(v)) return false;
  switch (v.kind) {
    case "polygon": return isPoints(v.points, 3);
    case "circle": return isPoint(v.center) && isNum(v.r, 0.01, LIMIT_M);
    case "point": return isPoint(v.at);
    case "line": return isPoints(v.points, 2) && isNum(v.width, 0.01, 100);
    default: return false;
  }
}

/** Returns a list of problems; empty means the value is a valid GardenMap. */
export function validateMap(v: unknown): string[] {
  if (!isObj(v) || v.version !== 1 || !Array.isArray(v.features)) return ["not a map document"];
  if (v.features.length > MAX_FEATURES) return [`more than ${MAX_FEATURES} features`];
  const errors: string[] = [];
  const ids = new Set<string>(), bedNumbers = new Set<string>();
  let outlines = 0;

  v.features.forEach((f: unknown, i: number) => {
    const at = `features[${i}]`;
    if (!isObj(f)) return void errors.push(`${at}: not an object`);
    if (typeof f.id !== "string" || !/^[\w-]{1,64}$/.test(f.id)) errors.push(`${at}: bad id`);
    else if (ids.has(f.id)) errors.push(`${at}: duplicate id ${f.id}`);
    else ids.add(f.id);

    if (!FEATURE_TYPES.includes(f.type as never)) return void errors.push(`${at}: unknown type`);
    const type = f.type as (typeof FEATURE_TYPES)[number];
    if (!isShape(f.shape)) errors.push(`${at}: bad shape`);
    else if (!ALLOWED_SHAPES[type].includes(f.shape.kind)) errors.push(`${at}: a ${type} can't be a ${f.shape.kind}`);
    if (f.label !== undefined && (typeof f.label !== "string" || f.label.length > 80)) errors.push(`${at}: bad label`);
    if (f.locked !== undefined && typeof f.locked !== "boolean") errors.push(`${at}: bad locked flag`);
    if (type === "outline") outlines++;

    if (type === "bed") {
      const bed = f.bed;
      if (!isObj(bed) || typeof bed.number !== "string" || !/^[\p{L}\d-]{1,10}$/u.test(bed.number) || !BED_KINDS.includes(bed.kind as never)) {
        errors.push(`${at}: a bed needs a number (letters, digits, dash) and a kind`);
      } else if (bedNumbers.has(bed.number.toUpperCase())) errors.push(`${at}: bed number ${bed.number} is used twice`);
      else bedNumbers.add(bed.number.toUpperCase());
    } else if (f.bed !== undefined) errors.push(`${at}: only beds have bed data`);
  });

  if (outlines > 1) errors.push("only one garden outline is allowed");

  const u = v.underlay;
  if (u !== undefined && !(isObj(u) && typeof u.fileId === "string" && isNum(u.x) && isNum(u.y) && isNum(u.width, 0.01) && isNum(u.rotation, -360, 360) && isNum(u.opacity, 0, 1))) {
    errors.push("bad underlay");
  }
  return errors;
}

export function parseMap(v: unknown): GardenMap {
  const errors = validateMap(v);
  if (errors.length) throw new Error(errors.join("; "));
  return v as GardenMap;
}
