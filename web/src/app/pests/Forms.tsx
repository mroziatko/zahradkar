"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Feature, Point } from "@/lib/map/types";
import type { View } from "@/lib/map/editor";

const pts = (p: Point[]) => p.map((q) => `${q.x},${q.y}`).join(" ");

// Plain map to tap a spot on; only shapes, no labels.
function PointPicker({ features, view, value, onPick }: { features: Feature[]; view: View; value: Point | null; onPick: (p: Point) => void }) {
  const t = useTranslations("pests");
  return (
    <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={t("pickPoint")} data-testid="point-picker" style={{ width: "100%", background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, touchAction: "manipulation" }}
      onClick={(e) => {
        const svg = e.currentTarget, m = svg.getScreenCTM();
        if (!m) return;
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        onPick({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
      }}>
      {features.map((f) => {
        const s = f.shape, common = { fill: f.type === "bed" ? "#d3d6cf" : "#e6efd8", stroke: "#8a9283", strokeWidth: view.w * 0.003 };
        if (s.kind === "polygon") return <polygon key={f.id} points={pts(s.points)} {...common} />;
        if (s.kind === "circle") return <circle key={f.id} cx={s.center.x} cy={s.center.y} r={s.r} {...common} />;
        return null;
      })}
      {value && <circle cx={value.x} cy={value.y} r={view.w * 0.015} fill="#B8421A" stroke="#fff" strokeWidth={view.w * 0.004} />}
    </svg>
  );
}

export function NewReport({ beds, features, view }: { beds: { id: string; number: string }[]; features: Feature[]; view: View }) {
  const t = useTranslations("pests");
  const router = useRouter();
  const [scope, setScope] = useState("bed");
  const [point, setPoint] = useState<Point | null>(null);
  const [error, setError] = useState(false);

  async function submit(form: HTMLFormElement) {
    const f = new FormData(form);
    setError(false);
    let fileId = "";
    const photo = f.get("photo");
    if (photo instanceof File && photo.size) {
      const up = new FormData();
      up.append("file", photo);
      const res = await fetch("/api/files", { method: "POST", body: up });
      if (!res.ok) return setError(true);
      fileId = (await res.json()).id;
    }
    const res = await fetch("/api/pests", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ scope, title: f.get("title"), note: f.get("note"), bedId: f.get("bedId"), x: point?.x, y: point?.y, fileId }),
    });
    if (!res.ok) return setError(true);
    form.reset();
    setPoint(null);
    router.refresh();
  }

  return (
    <form className="card stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void submit(e.currentTarget); }}>
      <strong>{t("new")}</strong>
      <select className="input" aria-label={t("scope")} value={scope} onChange={(e) => setScope(e.target.value)}>
        {["bed", "point", "garden"].map((s) => <option key={s} value={s}>{t(`scopes.${s}`)}</option>)}
      </select>
      {scope === "bed" && (
        <select className="input" name="bedId" required aria-label={t("bed")}>
          {beds.map((b) => <option key={b.id} value={b.id}>{t("bedOption", { bed: b.number })}</option>)}
        </select>
      )}
      {scope === "point" && (
        <>
          <PointPicker features={features} view={view} value={point} onPick={setPoint} />
          <span className="muted" style={{ fontSize: 13 }}>{point ? t("pointAt", { x: point.x, y: point.y }) : t("pickPoint")}</span>
        </>
      )}
      <input className="input" name="title" required maxLength={120} placeholder={t("title")} aria-label={t("title")} />
      <textarea className="input" name="note" maxLength={1000} rows={3} placeholder={t("note")} aria-label={t("note")} style={{ height: "auto", padding: 14 }} />
      <input className="input" type="file" name="photo" accept="image/jpeg,image/png,image/webp" aria-label={t("photo")} style={{ paddingTop: 10 }} />
      <button className="btn primary" disabled={scope === "point" && !point}>{t("send")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}

// Confirm ("I see it too") and resolve buttons of one report.
export function ReportActions({ id, canConfirm, canResolve }: { id: string; canConfirm: boolean; canResolve: boolean }) {
  const t = useTranslations("pests");
  const router = useRouter();
  const act = async (url: string, method: string) => { await fetch(url, { method }); router.refresh(); };
  return (
    <div className="row" style={{ gap: 8 }}>
      {canConfirm && <button className="btn" onClick={() => void act(`/api/pests/${id}/confirm`, "POST")}>{t("confirm")}</button>}
      {canResolve && <button className="btn" onClick={() => void act(`/api/pests/${id}/resolve`, "PUT")}>{t("resolve")}</button>}
    </div>
  );
}
