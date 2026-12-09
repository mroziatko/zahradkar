"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export type PlantingRow = { id: string; sectionId: string; season: number; status: "planned" | "planted"; name: string };

export default function Plantings({ bedId, sectionId, year, rows, plants }: { bedId: string; sectionId: string; year: number; rows: PlantingRow[]; plants: { id: string; name: string }[] }) {
  const t = useTranslations("plantings");
  const router = useRouter();
  const [error, setError] = useState(false);
  const url = `/api/beds/${bedId}/plantings`;

  async function call(res: Response) {
    setError(!res.ok);
    if (res.ok) router.refresh();
  }
  const json = (method: string, body: unknown) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  return (
    <div className="stack" style={{ gap: 8 }}>
      {[year, year + 1].map((season) => {
        const list = rows.filter((r) => r.season === season);
        return (
          <div key={season}>
            <strong>{season === year ? t("current", { year }) : t("next", { year: season })}</strong>
            {!list.length && <p className="muted" style={{ margin: "2px 0" }}>{t("empty")}</p>}
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {list.map((r) => (
                <li key={r.id} data-testid="planting">
                  {r.name} · <span className="muted">{t(r.status)}</span>{" "}
                  {r.status === "planned" && r.season === year && <button className="btn" onClick={async () => call(await fetch(url, json("PATCH", { id: r.id })))}>{t("confirm")}</button>}{" "}
                  <button className="btn" aria-label={t("remove", { name: r.name })} onClick={async () => call(await fetch(`${url}?id=${r.id}`, { method: "DELETE" }))}>×</button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <form className="row" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        await call(await fetch(url, json("POST", { sectionId, plantId: f.get("plantId"), season: Number(f.get("season")), status: Number(f.get("season")) === year ? f.get("status") : "planned" })));
      }}>
        <select name="plantId" className="input" required aria-label={t("plant")} defaultValue="">
          <option value="" disabled>{t("choose")}</option>
          {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select name="season" className="input" aria-label={t("season")}>
          <option value={year}>{year}</option><option value={year + 1}>{year + 1}</option>
        </select>
        <select name="status" className="input" aria-label={t("status")}>
          <option value="planned">{t("planned")}</option><option value="planted">{t("planted")}</option>
        </select>
        <button className="btn primary">{t("add")}</button>
      </form>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </div>
  );
}
