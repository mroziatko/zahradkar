// Garden map document. All coordinates and sizes are metres in a local plane: x to the east, y to the south
// (same orientation as SVG). See ADR-0008.

export type Point = { x: number; y: number };

export type Shape =
  | { kind: "polygon"; points: Point[] }
  | { kind: "circle"; center: Point; r: number }
  | { kind: "point"; at: Point }
  | { kind: "line"; points: Point[]; width: number };

export const FEATURE_TYPES = ["outline", "bed", "tree", "building", "water", "path"] as const;
export type FeatureType = (typeof FEATURE_TYPES)[number];

export const BED_KINDS = ["raised", "ground", "flower"] as const;
export type BedKind = (typeof BED_KINDS)[number];

export type Feature = {
  id: string;
  type: FeatureType;
  shape: Shape;
  label?: string;
  bed?: { number: string; kind: BedKind };
  /** Editor-only guard: a locked feature can't be changed or deleted until unlocked (ADR-0035). */
  locked?: boolean;
};

/** A photo or plan placed under the map for tracing. */
export type Underlay = { fileId: string; x: number; y: number; width: number; rotation: number; opacity: number };

export type GardenMap = { version: 1; features: Feature[]; underlay?: Underlay };

export const emptyMap = (): GardenMap => ({ version: 1, features: [] });

/** Which shapes each feature type may use. */
export const ALLOWED_SHAPES: Record<FeatureType, Shape["kind"][]> = {
  outline: ["polygon"],
  bed: ["polygon", "circle"],
  tree: ["point", "circle"],
  building: ["polygon", "point"],
  water: ["polygon", "circle", "line"],
  path: ["line"],
};
