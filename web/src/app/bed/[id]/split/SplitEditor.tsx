"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { centre, handles, moveHandle, newId, push, replace, snap, startHistory, undo } from "@/lib/map/editor";
import { area, distance, pointInShape } from "@/lib/map/geometry";
import { MAX_SECTIONS, sectionLetter, splitPolygon, validateSections, type Section, type SectionShape } from "@/lib/map/sections";
import type { Point, Shape } from "@/lib/map/types";

type Tool = "line" | "pen" | "circle" | "move";
const TOOLS: { id: Tool; d: string }[] = [
  { id: "line", d: "M4 20L20 4M4 20h0M20 4h0" },
  { id: "pen", d: "M5 17c1-6 5-11 10-11 3 0 5 2 4 5-1 4-7 4-9 8-1 2 0 3 2 3" },
  { id: "circle", d: "M12 4a8 8 0 100 16 8 8 0 100-16z" },
  { id: "move", d: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3" },
];
const TINTS = ["#e7795a", "#9ccb78", "#5e9b47", "#e59ac0", "#f0c36a", "#7fb0d8"];
const BLUE = "#3d6fe0";
const pts = (p: Point[]) => p.map((q) => `${q.x},${q.y}`).join(" ");

type Drag = { kind: "line" | "circle"; from: Point; to: Point } | { kind: "handle"; i: number };

export default function SplitEditor({ bed, initial }: { bed: { id: string; number: string; shape: Shape }; initial: Section[] }) {
  const t = useTranslations("split");
  const locale = useLocale();
  const router = useRouter();
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const [h, setH] = useState(() => startHistory(initial));
  const sections = h.present;
  const [tool, setTool] = useState<Tool>("line");
  const [sel, setSel] = useState(initial[0].id);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pen, setPen] = useState<Point[]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  // View: the bed's bounding box with a margin.
  const corners = bed.shape.kind === "circle" ? [{ x: bed.shape.center.x - bed.shape.r, y: bed.shape.center.y - bed.shape.r }, { x: bed.shape.center.x + bed.shape.r, y: bed.shape.center.y + bed.shape.r }] : handles(bed.shape);
  const x0 = Math.min(...corners.map((p) => p.x)), x1 = Math.max(...corners.map((p) => p.x));
  const y0 = Math.min(...corners.map((p) => p.y)), y1 = Math.max(...corners.map((p) => p.y));
  const m = Math.max(x1 - x0, y1 - y0, 0.5) * 0.12;
  const view = { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
  const unit = Math.max(view.w, view.h) / 354; // one canvas pixel in metres

  const selIndex = Math.max(0, sections.findIndex((s) => s.id === sel));
  const current = sections[selIndex];
  const total = sections.reduce((a, s) => a + area(s.shape), 0);
  const toMap = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    const k = Math.max(view.w / r.width, view.h / r.height); // preserveAspectRatio meet
    return snap({ x: view.x + view.w / 2 + (e.clientX - r.left - r.width / 2) * k, y: view.y + view.h / 2 + (e.clientY - r.top - r.height / 2) * k });
  };

  /** Applies a change when the result is valid, else keeps the old sections and says why. */
  function commit(next: Section[], select?: string) {
    if (validateSections(next, bed.shape).length) return void setNotice(t("outside"));
    setH((x) => push(x, next)); setNotice("");
    if (select) setSel(select);
  }
  const addSection = (shape: SectionShape) => {
    if (sections.length >= MAX_SECTIONS) return void setNotice(t("tooMany"));
    const id = newId();
    commit([...sections, { id, shape }], id);
  };

  function splitWith(a: Point, b: Point) {
    const cur = current.shape;
    const parts = cur.kind === "polygon" && distance(a, b) > 0.05 ? splitPolygon(cur.points, a, b) : null;
    if (!parts) return void setNotice(cur.kind === "polygon" ? t("lineMisses") : t("circleNoSplit"));
    if (sections.length >= MAX_SECTIONS) return void setNotice(t("tooMany"));
    const id = newId();
    const next = [...sections];
    next.splice(selIndex, 1, { id: current.id, shape: { kind: "polygon", points: parts[0] } }, { id, shape: { kind: "polygon", points: parts[1] } });
    commit(next);
  }

  const pick = (p: Point) => {
    for (let i = sections.length - 1; i >= 0; i--) if (pointInShape(p, sections[i].shape, 0)) return setSel(sections[i].id);
  };

  function onDown(e: RPointerEvent<SVGSVGElement>) {
    const p = toMap(e);
    if (tool === "pen") return void setPen((d) => [...d, p]);
    if (tool === "line" || tool === "circle") {
      setDrag({ kind: tool, from: p, to: p });
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }
  function onMove(e: RPointerEvent<SVGSVGElement>) {
    if (!drag) return;
    const p = toMap(e);
    if (drag.kind === "handle") setH((x) => replace(x, x.present.map((s, k) => (k === selIndex ? { ...s, shape: moveHandle(s.shape, drag.i, p) as SectionShape } : s))));
    else setDrag({ ...drag, to: p });
  }
  function onUp() {
    if (!drag) return;
    setDrag(null);
    if (drag.kind === "handle") {
      if (validateSections(sections, bed.shape).length) { setH(undo); setNotice(t("outside")); } // drop the invalid drag
      return;
    }
    if (distance(drag.from, drag.to) < 3 * unit) return pick(drag.to); // a tap selects
    if (drag.kind === "line") return splitWith(drag.from, drag.to);
    addSection({ kind: "circle", center: drag.from, r: Math.max(0.05, distance(drag.from, drag.to)) });
  }
  function startHandle(e: RPointerEvent, i: number) {
    e.stopPropagation();
    svgRef.current!.setPointerCapture(e.pointerId);
    setH((x) => push(x, x.present));
    setDrag({ kind: "handle", i });
  }
  function closePen() {
    if (pen.length >= 3) addSection({ kind: "polygon", points: pen });
    setPen([]);
  }
  function remove() {
    if (sections.length < 2) return;
    const next = sections.filter((s) => s.id !== current.id);
    setH((x) => push(x, next)); setSel(next[0].id);
  }
  async function done() {
    setSaving(true);
    const res = await fetch(`/api/beds/${bed.id}/sections`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ sections }) });
    if (res.ok) return router.push(`/bed/${bed.id}`);
    setSaving(false); setNotice(t("saveFailed"));
  }

  return (
    <main className="sp" data-testid="split-editor">
      <div className="sp-head">
        <Link href={`/bed/${bed.id}`} className="sp-round" aria-label={t("back")}>‹</Link>
        <div className="sp-title"><h1>{t("title", { bed: bed.number })}</h1><span className="muted" style={{ fontSize: 12 }}>{t("summary", { count: sections.length, area: num(total) })}</span></div>
        <button className="sp-round" aria-label={t("undo")} disabled={!h.past.length} onClick={() => setH(undo)}>↶</button>
        <button className="sp-done" disabled={saving} onClick={done}>{t("done")}</button>
      </div>

      <div className="sp-canvas">
        <svg ref={svgRef} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={t("canvas")} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
          {sections.map((s, i) => {
            const on = s.id === current.id, c = centre(s.shape);
            const common = { fill: TINTS[i % TINTS.length], fillOpacity: 0.45, stroke: on ? BLUE : "#fff", strokeWidth: (on ? 3.5 : 2) * unit, strokeDasharray: on ? undefined : `${5 * unit} ${4 * unit}`, strokeLinejoin: "round" as const };
            return (
              <g key={s.id} data-section={sectionLetter(i)}>
                {s.shape.kind === "polygon" ? <polygon points={pts(s.shape.points)} {...common} /> : <circle cx={s.shape.center.x} cy={s.shape.center.y} r={s.shape.r} {...common} />}
                <text x={c.x} y={c.y} fontSize={13 * unit} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#1b2620" stroke="#fff" strokeWidth={4 * unit} paintOrder="stroke" style={{ pointerEvents: "none" }}>{sectionLetter(i)} · {num(area(s.shape))} m²</text>
              </g>
            );
          })}
          {drag && drag.kind === "line" && <line x1={drag.from.x} y1={drag.from.y} x2={drag.to.x} y2={drag.to.y} stroke={BLUE} strokeWidth={2.5 * unit} strokeDasharray={`${7 * unit} ${5 * unit}`} strokeLinecap="round" />}
          {drag && drag.kind === "circle" && <circle cx={drag.from.x} cy={drag.from.y} r={distance(drag.from, drag.to)} fill="none" stroke={BLUE} strokeWidth={2.5 * unit} strokeDasharray={`${7 * unit} ${5 * unit}`} />}
          {pen.length > 0 && <polyline points={pts(pen)} fill="none" stroke={BLUE} strokeWidth={2.5 * unit} strokeLinejoin="round" />}
          {pen.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5 * unit} fill="#fff" stroke={BLUE} strokeWidth={2 * unit} />)}
          {tool === "move" && handles(current.shape).map((p, i) => <circle key={i} data-handle={i} cx={p.x} cy={p.y} r={9 * unit} fill="#fff" stroke={BLUE} strokeWidth={3 * unit} style={{ cursor: "move" }} onPointerDown={(e) => startHandle(e, i)} />)}
        </svg>
        <div className="sp-hint">{notice || t(`hint.${tool}`)}{tool === "pen" && pen.length >= 3 && <button className="sp-close" onClick={closePen}>{t("closeShape")}</button>}</div>
      </div>

      <div role="toolbar" aria-label={t("tools")} className="sp-tools">
        {TOOLS.map((x) => (
          <button key={x.id} aria-pressed={tool === x.id} onClick={() => { setTool(x.id); setPen([]); setNotice(""); }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={x.d} /></svg>
            {t(`tool.${x.id}`)}
          </button>
        ))}
      </div>

      <div className="sp-card">
        <span className="sp-letter" style={{ background: TINTS[selIndex % TINTS.length] }}>{sectionLetter(selIndex)}</span>
        <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          <b className="sp-sel">{t("section", { letter: sectionLetter(selIndex) })}</b>
          <span className="muted" style={{ fontSize: 12 }}>{num(area(current.shape))} m²</span>
        </div>
        <button className="sp-round" aria-label={t("delete")} disabled={sections.length < 2} onClick={remove}>🗑</button>
      </div>
    </main>
  );
}
