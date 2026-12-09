import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { gardenerMap } from "@/lib/beds/gardener";
import { centre, fitView } from "@/lib/map/editor";
import type { BedKind, Feature, FeatureType, Point } from "@/lib/map/types";

const pts = (p: Point[]) => p.map((q) => `${q.x},${q.y}`).join(" ");
const bedFill: Record<BedKind, string> = { raised: "#9c7150", ground: "#b08463", flower: "#c98f7a" };
const look: Record<FeatureType, { fill: string; stroke: string }> = {
  outline: { fill: "#cfe3b5", stroke: "#5e7d4a" }, bed: { fill: "#d3d6cf", stroke: "#b5bab1" }, tree: { fill: "#7fb060", stroke: "#4f7d38" },
  building: { fill: "#f4efe6", stroke: "#6b5b47" }, water: { fill: "#9fd0e6", stroke: "#4e9bbe" }, path: { fill: "none", stroke: "#eaddc2" },
};

export default async function GardenMapPage() {
  const user = await requireUser();
  const t = await getTranslations("gardenMap");
  const { map, mine, neighbours } = await gardenerMap(user.id!);
  if (!map) return <main className="page"><p className="notice">{t("empty")}</p><Link href="/">{t("back")}</Link></main>;
  const view = fitView(map);
  const fs = view.w * 0.02;
  const myNumbers = map.features.filter((f) => mine.has(f.id)).map((f) => f.bed!.number).join(", ");

  return (
    <div className="gm">
      <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="group" aria-label={t("canvas")} preserveAspectRatio="xMidYMid meet">
        {map.features.map((f) => <Shape key={f.id} f={f} role={mine.has(f.id) ? "mine" : neighbours.has(f.id) ? "neighbour" : "other"} fs={fs} label={t("open", { bed: f.bed?.number ?? "" })} />)}
      </svg>
      <div className="gm-top"><Link className="gm-pill" href="/">{t("back")}</Link></div>
      <div className="gm-card">
        <b className="gm-h">{myNumbers ? t("yourBeds", { beds: myNumbers }) : t("noBed")}</b>
        <span className="muted" style={{ fontSize: 12 }}>{t("legend")}</span>
      </div>
    </div>
  );
}

function Shape({ f, role, fs, label }: { f: Feature; role: "mine" | "neighbour" | "other"; fs: number; label: string }) {
  const s = f.shape, l = look[f.type];
  const isBed = f.type === "bed";
  const fill = isBed && role === "mine" ? bedFill[f.bed!.kind] : l.fill;
  const stroke = isBed && role === "mine" ? "#2e6b3e" : l.stroke;
  const common = { fill, stroke, strokeWidth: isBed && role === "mine" ? 0.18 : 0.08 };
  const c = centre(s);
  const text = f.bed ? (role === "other" ? undefined : f.bed.number) : f.label;
  const body = (
    <>
      {s.kind === "polygon" && <polygon points={pts(s.points)} strokeLinejoin="round" {...common} />}
      {s.kind === "circle" && <circle cx={s.center.x} cy={s.center.y} r={s.r} {...common} />}
      {s.kind === "point" && <circle cx={s.at.x} cy={s.at.y} r={1} {...common} />}
      {s.kind === "line" && <polyline points={pts(s.points)} fill="none" stroke={l.stroke} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />}
      {text && <text x={c.x} y={c.y} fontSize={fs} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#1b2620" stroke="#fff" strokeWidth={fs * 0.2} paintOrder="stroke" style={{ pointerEvents: "none" }}>{text}</text>}
    </>
  );
  return role === "mine" ? <Link href={`/bed/${f.id}`} aria-label={label} data-bed={f.bed!.number}>{body}</Link> : <g>{body}</g>;
}
