"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

type Row = { id: string; number: string; days: number; over: boolean };

// Neighbour beds with days without an entry; over the threshold, anonymous "remind" and "tell the admin" (ADR-0023).
export default function NeighbourAlerts({ rows, canAct }: { rows: Row[]; canAct: boolean }) {
  const t = useTranslations("alerts");
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; key: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(id: string, kind: "remind" | "admin") {
    setBusy(true);
    const res = await fetch(`/api/beds/${id}/alerts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }) }).finally(() => setBusy(false));
    setMsg({ ok: res.ok, key: res.ok ? kind : res.status === 429 ? "repeat" : "failed" });
    if (res.ok) router.refresh();
  }

  if (!rows.length) return null;
  return (
    <section className="card stack" style={{ gap: 8 }} data-testid="neighbour-alerts">
      <strong>{t("title")}</strong>
      {rows.map((r) => (
        <div key={r.id} className="row" style={{ justifyContent: "space-between" }} data-testid={`nb-${r.number}`}>
          <span>{t("bed", { bed: r.number })} · <span className={r.over ? undefined : "muted"}>{t("days", { n: r.days })}</span></span>
          {r.over && canAct && (
            <span className="row" style={{ gap: 6 }}>
              <button disabled={busy} className="btn" style={{ height: 36 }} onClick={() => send(r.id, "remind")}>{t("remind")}</button>
              <button disabled={busy} className="btn" style={{ height: 36 }} onClick={() => send(r.id, "admin")}>{t("tellAdmin")}</button>
            </span>
          )}
        </div>
      ))}
      {msg && <p role="status" className={msg.ok ? "notice" : "notice error"} style={{ margin: 0 }}>{t(`result.${msg.key}`)}</p>}
    </section>
  );
}
