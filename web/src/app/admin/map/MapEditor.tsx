"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  centre, changeType, edgeCount, fitView, handles, insertMidpoint, moveHandle, newId, nextBedNumber, parseNumber,
  panView, push, rectangle, redo, removePoint, replace, setEdgeLength, snap, startHistory, typesFor, undo, zoomView, type View,
} from "@/lib/map/editor";
import { area, distance, perimeter } from "@/lib/map/geometry";
import type { BedKind, Feature, FeatureType, GardenMap, Point, Shape, Underlay } from "@/lib/map/types";
import { BED_KINDS } from "@/lib/map/types";
import { validateMap } from "@/lib/map/validate";

type Tool = "select" | "pan" | "polygon" | "rectangle" | "circle" | "point" | "line";
type DrawTool = Exclude<Tool, "select" | "pan">;
const TOOLS: Tool[] = ["select", "pan", "polygon", "rectangle", "circle", "point", "line"];
const KEY_OF: Record<Tool, string> = { select: "v", pan: "h", polygon: "p", rectangle: "r", circle: "c", point: "o", line: "l" };
const isDraw = (t: Tool): t is DrawTool => t !== "select" && t !== "pan";
const SHAPE_OF: Record<DrawTool, Shape["kind"]> = { polygon: "polygon", rectangle: "polygon", circle: "circle", point: "point", line: "line" };
type Drag = { kind: "vertex"; id: string; i: number; first: boolean } | { kind: "pan"; sx: number; sy: number; view: View };
type Net = "idle" | "saving" | "conflict" | "error";

const bedFill: Record<BedKind, string> = { raised: "#9c7150", ground: "#b08463", flower: "#c98f7a" };
const look: Record<FeatureType, { fill: string; stroke: string }> = {
  outline: { fill: "#cfe3b5", stroke: "#5e7d4a" }, bed: { fill: "#9c7150", stroke: "#6e4e33" }, tree: { fill: "#7fb060", stroke: "#4f7d38" },
  building: { fill: "#f4efe6", stroke: "#6b5b47" }, water: { fill: "#9fd0e6", stroke: "#4e9bbe" }, path: { fill: "none", stroke: "#eaddc2" },
};
const SELECTED = "#3d6fe0";
const pts = (p: Point[]) => p.map((q) => `${q.x},${q.y}`).join(" ");
const edgeName = (i: number) => (i < 26 ? String.fromCharCode(97 + i) : String(i + 1));

export default function MapEditor({ initial, updatedAt }: { initial: GardenMap; updatedAt: string }) {
  const t = useTranslations("mapEditor");
  const locale = useLocale();
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 });

  const [h, setH] = useState(() => startHistory(initial));
  const map = h.present;
  const [saved, setSaved] = useState(initial);
  const [net, setNet] = useState<Net>("idle");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [drawType, setDrawType] = useState<FeatureType>("bed");
  const [sel, setSel] = useState<string | null>(null);
  const [vtx, setVtx] = useState<number | null>(null);
  const [draft, setDraft] = useState<Point[]>([]);
  const [hover, setHover] = useState<Point | null>(null);
  const [view, setView] = useState(() => fitView(initial));

  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const space = useRef(false); // held Space pans with any tool
  const base = useRef(updatedAt);
  const mapRef = useRef(map);
  const savedRef = useRef(initial);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  useEffect(() => { mapRef.current = map; });

  const errors = useMemo(() => validateMap(map), [map]);
  const selected = map.features.find((f) => f.id === sel) ?? null;
  const dirty = map !== saved;

  // --- autosave -------------------------------------------------------------------------------------------
  /** Saves the latest valid draft; saves are queued so they never overlap. Resolves false when it could not save. */
  function flush(): Promise<boolean> {
    chain.current = chain.current.then(async () => {
      const m = mapRef.current;
      if (m === savedRef.current) return true;
      if (validateMap(m).length) return false;
      setNet("saving");
      const res = await fetch("/api/map", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ map: m, baseUpdatedAt: base.current }) }).catch(() => null);
      if (!res?.ok) { setNet(res?.status === 409 ? "conflict" : "error"); return false; }
      base.current = (await res.json()).updatedAt;
      savedRef.current = m;
      setSaved(m);
      setNet("idle");
      return true;
    });
    return chain.current;
  }
  useEffect(() => {
    if (!dirty || errors.length || net === "conflict") return;
    const timer = setTimeout(flush, 700);
    return () => clearTimeout(timer);
  }); // no deps: reruns after every change on purpose (flush only uses refs)

  async function publish() {
    setNotice(null);
    const ok = await flush();
    const res = ok ? await fetch("/api/map/publish", { method: "POST" }).catch(() => null) : null;
    setNotice({ text: res?.ok ? t("published") : t("publishFailed"), error: !res?.ok });
  }

  // --- editing ----------------------------------------------------------------------------------------------
  const commit = (next: GardenMap) => setH((x) => push(x, next));
  const update = (id: string, fn: (f: Feature) => Feature) => setH((x) => push(x, { ...x.present, features: x.present.features.map((f) => (f.id === id ? fn(f) : f)) }));
  const setShape = (f: Feature, shape: Shape) => update(f.id, (o) => ({ ...o, shape }));

  function chooseTool(next: Tool) {
    setTool(next); setDraft([]); setHover(null); setVtx(null);
    if (isDraw(next) && !typesFor(SHAPE_OF[next]).includes(drawType)) setDrawType(typesFor(SHAPE_OF[next])[0]);
  }

  function create(shape: Shape) {
    const f: Feature = { id: newId(), type: drawType, shape };
    if (drawType === "bed") f.bed = { number: nextBedNumber(map), kind: "raised" };
    if (shape.kind === "line") shape.width = drawType === "path" ? 1.2 : 1;
    commit({ ...map, features: [...map.features, f] });
    setSel(f.id); setTool("select"); setDraft([]); setHover(null);
  }

  function finish() {
    if (tool === "polygon" && draft.length >= 3) create({ kind: "polygon", points: draft });
    else if (tool === "line" && draft.length >= 2) create({ kind: "line", points: draft, width: 1 });
  }

  const toMap = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return snap({ x: view.x + ((e.clientX - r.left) / r.width) * view.w, y: view.y + ((e.clientY - r.top) / r.height) * view.h });
  };
  const handleR = view.w * 0.008;

  function onCanvasDown(e: RPointerEvent<SVGSVGElement>) {
    const p = toMap(e);
    if (tool === "select" || tool === "pan") {
      if (tool === "select") { setSel(null); setVtx(null); }
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "point") return create({ kind: "point", at: p });
    if (tool === "rectangle" || tool === "circle") {
      if (!draft.length) return setDraft([p]);
      const d = distance(draft[0], p);
      if (tool === "circle") return d > 0.05 ? create({ kind: "circle", center: draft[0], r: snap({ x: d, y: 0 }).x }) : undefined;
      return p.x !== draft[0].x && p.y !== draft[0].y ? create({ kind: "polygon", points: rectangle(draft[0], p) }) : undefined;
    }
    // polygon / line
    if (tool === "polygon" && draft.length >= 3 && distance(draft[0], p) < handleR * 2) return finish();
    if (draft.length && distance(draft[draft.length - 1], p) < 0.05) return; // a double click adds no duplicate point
    setDraft([...draft, p]);
  }

  function onMove(e: RPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d) return void (tool !== "select" && draft.length && setHover(toMap(e)));
    if (d.kind === "pan") {
      const r = svgRef.current!.getBoundingClientRect();
      return setView({ ...d.view, x: d.view.x - ((e.clientX - d.sx) / r.width) * d.view.w, y: d.view.y - ((e.clientY - d.sy) / r.height) * d.view.h });
    }
    const p = toMap(e), first = d.first;
    d.first = false; // one undo step per drag, not per mouse move
    setH((x) => {
      const next = { ...x.present, features: x.present.features.map((f) => (f.id === d.id ? { ...f, shape: moveHandle(f.shape, d.i, p) } : f)) };
      return first ? push(x, next) : replace(x, next);
    });
  }

  function onUp() { drag.current = null; }

  /** Middle button or Space + drag pans with any tool, before features or drawing see the click. */
  function onPanDown(e: RPointerEvent<SVGSVGElement>) {
    if (e.button !== 1 && !space.current) return;
    e.stopPropagation(); e.preventDefault();
    drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  // React wheel listeners are passive, so preventDefault (page scroll, browser zoom) needs a native one.
  useEffect(() => {
    const svg = svgRef.current!;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const r = svg.getBoundingClientRect(), px = e.deltaMode === 1 ? 16 : 1; // Firefox reports lines
      const swap = e.shiftKey && !e.deltaX; // Shift + vertical wheel scrolls sideways
      setView((v) => e.ctrlKey || e.metaKey // Ctrl + wheel, and touchpad pinch, zoom at the cursor
        ? zoomView(v, Math.exp(-e.deltaY * px * 0.002), { x: v.x + ((e.clientX - r.left) / r.width) * v.w, y: v.y + ((e.clientY - r.top) / r.height) * v.h })
        : panView(v, ((swap ? e.deltaY : e.deltaX) * px) / r.width, (swap ? 0 : e.deltaY * px) / r.height));
    }
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  function startVertex(e: RPointerEvent, f: Feature, i: number) {
    e.stopPropagation();
    setVtx(i);
    drag.current = { kind: "vertex", id: f.id, i, first: true };
    svgRef.current!.setPointerCapture(e.pointerId);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const field = (e.target as HTMLElement).closest("input, select, textarea"), button = (e.target as HTMLElement).closest("button");
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); // lower case: Shift turns "z" into "Z"
      const zoom = k === "+" || k === "=" ? 1.25 : k === "-" ? 0.8 : 0;
      const arrow = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] } as Record<string, number[]>)[k];
      const toolKey = TOOLS.find((x) => KEY_OF[x] === k);
      if (mod && !field && (k === "z" || k === "y")) { e.preventDefault(); setH((x) => (k === "y" || e.shiftKey ? redo(x) : undo(x))); }
      else if (field) return;
      else if (mod && e.shiftKey && k === "l") { e.preventDefault(); if (sel) toggleLock(sel); }
      else if (mod && (zoom || k === "0")) { e.preventDefault(); setView((v) => (zoom ? zoomView(v, zoom) : fitView(map))); } // instead of browser zoom
      else if (mod || e.altKey) return;
      else if (zoom) setView((v) => zoomView(v, zoom));
      else if (k === "0") setView(fitView(map));
      else if (arrow) { e.preventDefault(); const step = e.shiftKey ? 0.25 : 0.05; setView((v) => panView(v, arrow[0] * step, arrow[1] * step)); }
      else if (k === " " && !button) { e.preventDefault(); space.current = true; }
      else if (toolKey) chooseTool(toolKey);
      else if (k === "enter" && !button) finish();
      else if (k === "escape") { setDraft([]); setHover(null); }
      else if ((k === "delete" || k === "backspace") && selected && !selected.locked) remove(selected.id);
    }
    const onKeyUp = (e: KeyboardEvent) => { if (e.key === " ") space.current = false; };
    const onBlur = () => { space.current = false; };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", onBlur); };
  });

  const toggleLock = (id: string) => update(id, (f) => ({ ...f, locked: f.locked ? undefined : true }));

  function remove(id: string) {
    commit({ ...map, features: map.features.filter((f) => f.id !== id) });
    setSel(null); setVtx(null);
  }

  async function upload(file: File) {
    setNotice(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/files", { method: "POST", body: form }).catch(() => null);
    if (!res?.ok) return setNotice({ text: t("underlay.uploadFailed"), error: true });
    const { id } = await res.json();
    commit({ ...map, underlay: { fileId: id, x: 0, y: 0, width: 30, rotation: 0, opacity: 0.5 } });
  }
  const setUnderlay = (patch: Partial<Underlay>) => map.underlay && commit({ ...map, underlay: { ...map.underlay, ...patch } });

  // --- rendering --------------------------------------------------------------------------------------------
  const status = errors.length ? "invalid" : net === "conflict" || net === "error" ? net : net === "saving" ? "saving" : dirty ? "dirty" : "saved";
  const features = [...map.features].sort((a, b) => Number(b.type === "outline") - Number(a.type === "outline"));
  const u = map.underlay;
  const preview = isDraw(tool) && draft.length ? [...draft, ...(hover ? [hover] : [])] : [];

  return (
    <div className="ed" data-testid="map-editor">
      <header className="ed-head">
        <div className="row">
          <Link href="/" aria-label={t("exit")} className="ed-pill" style={{ width: 44, height: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "inherit" }}>✕</Link>
          <div className="stack" style={{ gap: 2 }}>
            <span className="ed-title">{t("title")}</span>
            <span className="ed-status" role="status"><span className={`ed-dot${status === "saved" || status === "saving" || status === "dirty" ? "" : " warn"}`} />{t(`status.${status}`)}</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="ed-pill" style={{ height: 40 }} onClick={() => setH(undo)} disabled={!h.past.length}>{t("undo")}</button>
          <button className="ed-pill" style={{ height: 40 }} onClick={() => setH(redo)} disabled={!h.future.length}>{t("redo")}</button>
          <button className="ed-pill primary" onClick={publish} disabled={!!errors.length || net === "conflict"}>{t("publish")}</button>
        </div>
      </header>

      {notice && <div className={`notice${notice.error ? " error" : ""}`} role="alert" style={{ margin: "0 24px 12px" }}>{notice.text}</div>}
      {net === "conflict" && (
        <div className="notice error" role="alert" style={{ margin: "0 24px 12px" }}>
          {t("conflictBody")} <button className="btn" style={{ height: 36 }} onClick={() => location.reload()}>{t("reload")}</button>
        </div>
      )}

      <div className="ed-body">
        <div className="ed-canvas">
          <svg
            ref={svgRef} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={t("canvas")}
            style={{ cursor: tool === "select" ? "default" : tool === "pan" ? "grab" : "crosshair" }}
            onPointerDownCapture={onPanDown} onMouseDown={(e) => e.button === 1 && e.preventDefault() /* no autoscroll */}
            onPointerDown={onCanvasDown} onPointerMove={onMove} onPointerUp={onUp} onDoubleClick={() => tool !== "select" && finish()}
          >
            {u && <image href={`/files/${encodeURIComponent(u.fileId)}`} x={u.x} y={u.y} width={u.width} height={u.width * 10} preserveAspectRatio="xMinYMin meet" opacity={u.opacity} style={{ pointerEvents: "none" }} />}
            <g style={{ pointerEvents: tool === "select" ? "auto" : "none" }}>
              {features.map((f) => <FeatureShape key={f.id} f={f} on={f.id === sel} fs={view.w * 0.02} onPick={(e) => { e.stopPropagation(); setSel(f.id); setVtx(null); }} />)}
            </g>
            {tool === "select" && selected && !selected.locked && (
              <g>
                {selected.shape.kind === "polygon" && selected.shape.points.map((p, i, a) => {
                  const q = a[(i + 1) % a.length];
                  return <text key={i} x={(p.x + q.x) / 2} y={(p.y + q.y) / 2} fontSize={view.w * 0.018} fontWeight={700} textAnchor="middle" fill={SELECTED} style={{ pointerEvents: "none" }} stroke="#fff" strokeWidth={view.w * 0.004} paintOrder="stroke">{num(distance(p, q))} {t("m")}</text>;
                })}
                {handles(selected.shape).map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={handleR} fill={i === vtx ? SELECTED : "#fff"} stroke={SELECTED} strokeWidth={view.w * 0.003} style={{ cursor: "move" }} onPointerDown={(e) => startVertex(e, selected, i)} />
                ))}
              </g>
            )}
            {preview.length > 0 && <polyline points={pts(preview)} fill="none" stroke={SELECTED} strokeWidth={view.w * 0.003} strokeDasharray={`${view.w * 0.008} ${view.w * 0.006}`} style={{ pointerEvents: "none" }} />}
            {tool === "rectangle" && draft[0] && hover && <polygon points={pts(rectangle(draft[0], hover))} fill="none" stroke={SELECTED} strokeWidth={view.w * 0.003} style={{ pointerEvents: "none" }} />}
            {tool === "circle" && draft[0] && hover && <circle cx={draft[0].x} cy={draft[0].y} r={distance(draft[0], hover)} fill="none" stroke={SELECTED} strokeWidth={view.w * 0.003} style={{ pointerEvents: "none" }} />}
            {tool !== "select" && draft.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={handleR} fill="#fff" stroke={SELECTED} strokeWidth={view.w * 0.003} style={{ pointerEvents: "none" }} />)}
          </svg>

          <div className="ed-float ed-tools" role="toolbar" aria-label={t("toolbar")}>
            {TOOLS.map((k) => <button key={k} className="ed-tool" aria-pressed={tool === k} title={`${t(`tools.${k}`)} (${KEY_OF[k].toUpperCase()})`} aria-keyshortcuts={KEY_OF[k]} onClick={() => chooseTool(k)}>{t(`tools.${k}`)}</button>)}
          </div>

          <div className="ed-float ed-hint">
            <span>{t(`hints.${tool}`)}</span>
            {isDraw(tool) && (
              <div className="row" style={{ gap: 6 }}>
                <select className="input" style={{ height: 36, width: "auto" }} aria-label={t("drawType")} value={drawType} onChange={(e) => setDrawType(e.target.value as FeatureType)}>
                  {typesFor(SHAPE_OF[tool]).map((k) => <option key={k} value={k}>{t(`types.${k}`)}</option>)}
                </select>
                {(tool === "polygon" || tool === "line") && <button className="btn primary" style={{ height: 36 }} onClick={finish} disabled={draft.length < (tool === "polygon" ? 3 : 2)}>{t("finish")}</button>}
                {draft.length > 0 && <button className="btn" style={{ height: 36 }} onClick={() => { setDraft([]); setHover(null); }}>{t("cancel")}</button>}
              </div>
            )}
          </div>

          <div className="ed-float ed-zoom">
            <button className="ed-icon" aria-label={t("zoomOut")} title={`${t("zoomOut")} (−)`} onClick={() => setView(zoomView(view, 0.8))}>−</button>
            <button className="ed-icon" title={`${t("fit")} (0)`} onClick={() => setView(fitView(map))}>{t("fit")}</button>
            <button className="ed-icon" aria-label={t("zoomIn")} title={`${t("zoomIn")} (+)`} onClick={() => setView(zoomView(view, 1.25))}>+</button>
          </div>
        </div>

        <aside className="ed-side" aria-label={selected ? t(`types.${selected.type}`) : t("underlay.title")}>
          {selected ? (
            <Properties
              key={selected.id} f={selected} vtx={vtx} num={num}
              onShape={(s) => setShape(selected, s)} onUpdate={(fn) => update(selected.id, fn)}
              onType={(type) => update(selected.id, (f) => changeType(map, f, type))}
              onRemove={() => remove(selected.id)} onVtx={setVtx} onLock={() => toggleLock(selected.id)}
            />
          ) : (
            <>
              <h2>{t("title")}</h2>
              <p className="muted" style={{ margin: 0 }}>{t("panel.features", { count: map.features.length })}</p>
              <NeighbourSetting />
              <UnderlayPanel u={u} onUpload={upload} onChange={setUnderlay} onRemove={() => commit({ ...map, underlay: undefined })} />
              {errors.length > 0 && (
                <div className="notice error" role="alert">
                  <b>{t("errors")}</b>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{errors.slice(0, 5).map((m) => <li key={m}>{m}</li>)}</ul>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function FeatureShape({ f, on, fs, onPick }: { f: Feature; on: boolean; fs: number; onPick: (e: RPointerEvent) => void }) {
  const s = f.shape, l = look[f.type];
  const fill = f.bed ? bedFill[f.bed.kind] : l.fill;
  const common = { fill, stroke: on ? SELECTED : l.stroke, strokeWidth: on ? 0.14 : 0.08, onPointerDown: onPick, style: { cursor: "pointer" } };
  const c = centre(s);
  const text = [f.bed?.number ?? f.label, f.locked && "🔒"].filter(Boolean).join(" ");
  return (
    <g>
      {s.kind === "polygon" && <polygon points={pts(s.points)} strokeLinejoin="round" {...common} />}
      {s.kind === "circle" && <circle cx={s.center.x} cy={s.center.y} r={s.r} {...common} />}
      {s.kind === "point" && (f.type === "building"
        ? <rect x={s.at.x - 1} y={s.at.y - 1} width={2} height={2} rx={0.2} {...common} />
        : <circle cx={s.at.x} cy={s.at.y} r={1} {...common} />)}
      {s.kind === "line" && (
        <>
          {on && <polyline points={pts(s.points)} fill="none" stroke={SELECTED} strokeWidth={s.width + 0.3} strokeLinecap="round" strokeLinejoin="round" />}
          <polyline points={pts(s.points)} fill="none" stroke={l.stroke} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" onPointerDown={onPick} style={{ cursor: "pointer" }} />
        </>
      )}
      {text && <text x={c.x} y={c.y} fontSize={fs} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#3e2e1c" stroke="#fff" strokeWidth={fs * 0.2} paintOrder="stroke" style={{ pointerEvents: "none" }}>{text}</text>}
    </g>
  );
}

/** Text field that commits on blur or Enter and snaps back to `value` when the input isn't a valid number. */
function NumField({ value, label, onCommit, min = 0.01 }: { value: number; label: string; onCommit: (n: number) => void; min?: number }) {
  const shown = String(Math.round(value * 100) / 100).replace(".", ",");
  return (
    <input
      key={shown} defaultValue={shown} aria-label={label} inputMode="decimal"
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={(e) => { const n = parseNumber(e.target.value); if (Number.isFinite(n) && n >= min && n !== value) onCommit(n); else e.target.value = shown; }}
    />
  );
}

type Overview = { beds: { id: string; number: string }[]; people: { id: string; email: string }[]; links: { bedId: string; userId: string }[] };

type Neighbours = { threshold: number; beds: { id: string; number: string }[]; pairs: { a: string; b: string; manual: boolean }[] };
const postJson = (method: string, body: unknown) => fetch("/api/neighbours", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** The garden-wide distance under which beds count as neighbours (ADR-0016). */
function NeighbourSetting() {
  const t = useTranslations("mapEditor.neighbours");
  const [value, setValue] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { fetch("/api/neighbours").then((r) => r.json()).then((o: Neighbours) => setValue(o.threshold)).catch(() => setFailed(true)); }, []);
  async function save(m: number) {
    const res = await postJson("PUT", { threshold: m });
    setFailed(!res?.ok);
    if (res?.ok) setValue(m);
  }
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="neighbour-setting">
      <span className="ed-sub">{t("settingTitle")}</span>
      {value !== null && <label className="ed-edge">{t("threshold")}<NumField value={value} label={t("threshold")} min={0} onCommit={save} /></label>}
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t("settingHelp")}</p>
      {failed && <div className="notice error" role="alert">{t("failed")}</div>}
    </div>
  );
}

/** Neighbours of a published bed: automatic by distance, plus the admin's manual additions and removals (ADR-0016). */
function BedNeighbours({ bedId }: { bedId: string }) {
  const t = useTranslations("mapEditor.neighbours");
  const [ov, setOv] = useState<Neighbours | null>(null);
  const [pick, setPick] = useState("");
  const [failed, setFailed] = useState(false);
  const load = () => fetch("/api/neighbours").then((r) => r.json()).then(setOv).catch(() => setFailed(true));
  useEffect(() => { load(); }, []);
  async function set(other: string, neighbour: boolean) {
    const res = await postJson("POST", { a: bedId, b: other, neighbour });
    setFailed(!res?.ok);
    setPick("");
    load();
  }
  if (!ov) return failed ? <div className="notice error" role="alert">{t("failed")}</div> : null;
  if (!ov.beds.some((b) => b.id === bedId)) return null; // not published yet, the gardeners panel says so
  const number = (id: string) => ov.beds.find((b) => b.id === id)?.number ?? id;
  const mine = ov.pairs.filter((p) => p.a === bedId || p.b === bedId).map((p) => ({ id: p.a === bedId ? p.b : p.a, manual: p.manual }));
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="bed-neighbours">
      <span className="ed-sub">{t("title")}</span>
      <div className="ed-chips">
        {mine.length === 0 && <span className="muted" style={{ fontSize: 13 }}>{t("none")}</span>}
        {mine.map((n) => <button key={n.id} className="ed-chip" aria-label={t("remove", { number: number(n.id) })} onClick={() => set(n.id, false)}>{number(n.id)}{n.manual ? " ✎" : ""} ×</button>)}
      </div>
      <div className="ed-chips">
        <select className="input" style={{ height: 36, width: "auto", flex: 1 }} value={pick} onChange={(e) => setPick(e.target.value)} aria-label={t("bed")}>
          <option value="">{t("choose")}</option>
          {ov.beds.filter((b) => b.id !== bedId && !mine.some((m) => m.id === b.id)).map((b) => <option key={b.id} value={b.id}>{b.number}</option>)}
        </select>
        <button className="ed-chip" disabled={!pick} onClick={() => set(pick, true)}>{t("add")}</button>
      </div>
      {failed && <div className="notice error" role="alert">{t("failed")}</div>}
    </div>
  );
}

/** Assign and remove gardeners of a published bed (ADR-0015). Works on the server state, not on the draft. */
function BedGardeners({ bedId }: { bedId: string }) {
  const t = useTranslations("mapEditor.gardeners");
  const [ov, setOv] = useState<Overview | null>(null);
  const [pick, setPick] = useState("");
  const [failed, setFailed] = useState(false);
  const load = () => fetch("/api/assignments").then((r) => r.json()).then(setOv).catch(() => setFailed(true));
  useEffect(() => { load(); }, []);
  async function call(method: "POST" | "DELETE", userId: string) {
    const res = await fetch("/api/assignments", { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ bedId, userId }) }).catch(() => null);
    setFailed(!res?.ok);
    setPick("");
    load();
  }
  if (!ov) return failed ? <div className="notice error" role="alert">{t("failed")}</div> : null;
  const published = ov.beds.some((b) => b.id === bedId);
  const mine = ov.links.filter((l) => l.bedId === bedId).map((l) => l.userId);
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="bed-gardeners">
      <span className="ed-sub">{t("title")}</span>
      {!published ? <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t("publishFirst")}</p> : (
        <>
          <div className="ed-chips">
            {mine.length === 0 && <span className="muted" style={{ fontSize: 13 }}>{t("none")}</span>}
            {mine.map((id) => {
              const email = ov.people.find((p) => p.id === id)?.email ?? id;
              return <button key={id} className="ed-chip" aria-label={t("remove", { email })} onClick={() => call("DELETE", id)}>{email} ×</button>;
            })}
          </div>
          <div className="ed-chips">
            <select className="input" style={{ height: 36, width: "auto", flex: 1 }} value={pick} onChange={(e) => setPick(e.target.value)} aria-label={t("person")}>
              <option value="">{t("choose")}</option>
              {ov.people.filter((p) => !mine.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.email}</option>)}
            </select>
            <button className="ed-chip" disabled={!pick} onClick={() => call("POST", pick)}>{t("add")}</button>
          </div>
        </>
      )}
      {failed && <div className="notice error" role="alert">{t("failed")}</div>}
    </div>
  );
}

function Properties({ f, vtx, num, onShape, onUpdate, onType, onRemove, onVtx, onLock }: {
  f: Feature; vtx: number | null; num: (n: number) => string;
  onShape: (s: Shape) => void; onUpdate: (fn: (f: Feature) => Feature) => void; onType: (t: FeatureType) => void; onRemove: () => void; onVtx: (i: number | null) => void; onLock: () => void;
}) {
  const t = useTranslations("mapEditor");
  const s = f.shape;
  const poly = s.kind === "polygon" || s.kind === "line" ? s : null;
  const min = s.kind === "polygon" ? 3 : 2;
  const edit = (points: Point[]) => poly && onShape({ ...poly, points });
  const a = area(s), p = perimeter(s);
  const at = vtx ?? 0; // new points go after the selected one, or the first one

  return (
    <>
      <div className="stack" style={{ gap: 2 }}>
        <h2>{f.bed ? `${t("types.bed")} ${f.bed.number}` : f.label || t(`types.${f.type}`)}</h2>
        <span className="muted" style={{ fontSize: 13 }}>{t(`panel.shape.${s.kind}`, { count: poly?.points.length ?? 0 })}</span>
      </div>
      <button className="ed-chip" aria-pressed={!!f.locked} title={`${t(f.locked ? "panel.unlock" : "panel.lock")} (Ctrl+Shift+L)`} onClick={onLock}>
        {f.locked ? `🔒 ${t("panel.unlock")}` : t("panel.lock")}
      </button>
      {f.locked && <p className="muted" style={{ margin: 0, fontSize: 13 }}>{t("panel.lockedHelp")}</p>}

      {/* a disabled fieldset disables every control inside: a locked object can't be changed */}
      <fieldset className="ed-lockable" disabled={!!f.locked}>

      {(a > 0 || p > 0) && (
        <div className="ed-stats">
          {a > 0 && <div className="ed-stat">{t("panel.area")}<b>{num(a)} m²</b></div>}
          <div className="ed-stat">{t("panel.perimeter")}<b>{num(p)} m</b></div>
        </div>
      )}

      <div className="stack" style={{ gap: 8 }}>
        <span className="ed-sub">{t("panel.type")}</span>
        <div className="ed-chips">
          {typesFor(s.kind).map((k) => <button key={k} className="ed-chip" aria-pressed={f.type === k} onClick={() => onType(k)}>{t(`types.${k}`)}</button>)}
        </div>
      </div>

      {f.bed ? (
        <>
          <div className="ed-field">
            <label htmlFor="bed-number">{t("panel.number")}</label>
            <input id="bed-number" className="input" maxLength={10} value={f.bed.number} onChange={(e) => onUpdate((o) => ({ ...o, bed: { ...o.bed!, number: e.target.value.trim().toUpperCase() } }))} />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <span className="ed-sub">{t("panel.kind")}</span>
            <div className="ed-chips">
              {BED_KINDS.map((k) => <button key={k} className="ed-chip" aria-pressed={f.bed!.kind === k} onClick={() => onUpdate((o) => ({ ...o, bed: { ...o.bed!, kind: k } }))}>{t(`kinds.${k}`)}</button>)}
            </div>
          </div>
        </>
      ) : (
        <div className="ed-field">
          <label htmlFor="feature-label">{t("panel.label")}</label>
          <input id="feature-label" className="input" maxLength={80} value={f.label ?? ""} onChange={(e) => onUpdate((o) => ({ ...o, label: e.target.value || undefined }))} />
        </div>
      )}

      {s.kind === "circle" && <label className="ed-edge">{t("panel.radius")}<NumField value={s.r} label={t("panel.radius")} onCommit={(r) => onShape({ ...s, r })} /></label>}
      {s.kind === "line" && <label className="ed-edge">{t("panel.width")}<NumField value={s.width} label={t("panel.width")} onCommit={(width) => onShape({ ...s, width })} /></label>}

      {poly && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="ed-sub">{t("panel.edges")}</span>
          <div className="ed-chips">
            {Array.from({ length: edgeCount(poly.points, s.kind === "polygon") }, (_, i) => {
              const b = poly.points[(i + 1) % poly.points.length];
              return (
                <label key={i} className="ed-edge">{edgeName(i)}
                  <NumField value={distance(poly.points[i], b)} label={t("panel.edge", { name: edgeName(i) })} onCommit={(len) => edit(setEdgeLength(poly.points, i, len))} />
                </label>
              );
            })}
          </div>
          <div className="ed-chips">
            <button className="ed-chip" onClick={() => { edit(insertMidpoint(poly.points, Math.min(at, edgeCount(poly.points, s.kind === "polygon") - 1))); onVtx(null); }}>{t("panel.addPoint")}</button>
            <button className="ed-chip" disabled={vtx === null || poly.points.length <= min} onClick={() => { edit(removePoint(poly.points, vtx!, min)); onVtx(null); }}>{t("panel.removePoint")}</button>
          </div>
        </div>
      )}

      <div style={{ flex: 1 }} />
      <button className="btn" onClick={onRemove}>{t("panel.delete")}</button>
      </fieldset>
      {/* gardeners and neighbours live on the server, not in the map document, so a lock doesn't cover them */}
      {f.bed && <><BedGardeners bedId={f.id} /><BedNeighbours bedId={f.id} /></>}
    </>
  );
}

function UnderlayPanel({ u, onUpload, onChange, onRemove }: { u?: Underlay; onUpload: (f: File) => void; onChange: (p: Partial<Underlay>) => void; onRemove: () => void }) {
  const t = useTranslations("mapEditor");
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="ed-sub">{t("underlay.title")}</span>
      {!u ? (
        <>
          <span className="muted" style={{ fontSize: 13 }}>{t("underlay.help")}</span>
          <label className="btn" style={{ display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            {t("underlay.upload")}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) onUpload(file); e.target.value = ""; }} />
          </label>
        </>
      ) : (
        <>
          <div className="ed-chips">
            {([["width", "width", 0.01], ["x", "x", -10000], ["y", "y", -10000]] as const).map(([key, name, min]) => (
              <label key={key} className="ed-edge">{t(`underlay.${name}`)}<NumField value={u[key]} label={t(`underlay.${name}`)} min={min} onCommit={(n) => onChange({ [key]: n })} /></label>
            ))}
          </div>
          <label className="ed-field">{t("underlay.opacity")}
            <input type="range" min={0.1} max={1} step={0.05} value={u.opacity} onChange={(e) => onChange({ opacity: Number(e.target.value) })} />
          </label>
          <button className="btn" onClick={onRemove}>{t("underlay.remove")}</button>
        </>
      )}
    </div>
  );
}

