import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { listCompanions, listPlants } from "@/lib/plants/store";
import { PlantFields } from "./PlantFields";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default async function PlantsPage({ searchParams }: PageProps<"/plants">) {
  const user = await requireUser();
  const t = await getTranslations("plants");
  const err = !!(await searchParams).err;
  const locale = await getLocale();
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().toLowerCase();
  const [approved, proposed, pairs] = await Promise.all([listPlants("approved"), listPlants("proposed"), listCompanions()]);
  const name = (p: { latin: string; nameSk: string; nameEn: string }) => (locale === "sk" ? p.nameSk || p.nameEn : p.nameEn || p.nameSk) || p.latin;
  const byId = new Map(approved.map((p) => [p.id, p]));
  const rel = (id: string, r: string) =>
    pairs.filter((c) => c.relation === r && (c.plantA === id || c.plantB === id)).map((c) => byId.get(c.plantA === id ? c.plantB : c.plantA)).filter((p) => !!p).map(name).join(", ");
  const shown = approved.filter((p) => `${p.latin} ${p.nameSk} ${p.nameEn}`.toLowerCase().includes(q));
  const mine = proposed.filter((p) => p.proposedBy === user.id);

  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <span className="row">{user.role === "admin" && <Link href="/admin/plants">{t("manage")}</Link>}<Link href="/">{t("back")}</Link></span>
      </div>
      {err && <p role="alert" className="muted">{t("error")}</p>}
      <form className="row"><input name="q" defaultValue={q} placeholder={t("search", { n: approved.length })} aria-label={t("search", { n: approved.length })} className="input" style={{ maxWidth: 400 }} /><button className="btn">{t("searchBtn")}</button></form>

      <div className="stack">
        {shown.map((p) => (
          <article key={p.id} className="card stack" style={{ gap: 6 }}>
            <strong style={{ fontFamily: "var(--font-display), sans-serif", fontSize: 20 }}>{name(p)}</strong>
            <span className="muted"><i>{p.latin}</i></span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", gap: 2 }} role="img" aria-label={t("calendar", { sow: p.sowMonths.join(", ") || "-", plant: p.plantMonths.join(", ") || "-" })}>
              {MONTHS.map((m) => <span key={m} style={{ height: 6, borderRadius: 3, background: p.sowMonths.includes(m) ? "#5E9B47" : p.plantMonths.includes(m) ? "#F2A15B" : "#E4E9E0" }} />)}
            </div>
            <span style={{ fontSize: 13 }}>{t("sowMonths")}: {p.sowMonths.join(", ") || "-"} · {t("plantMonths")}: {p.plantMonths.join(", ") || "-"}</span>
            {rel(p.id, "good") && <span style={{ color: "#245632", fontSize: 14 }}>✓ {t("good")}: {rel(p.id, "good")}</span>}
            {rel(p.id, "bad") && <span style={{ color: "#9A4614", fontSize: 14 }}>✗ {t("bad")}: {rel(p.id, "bad")}</span>}
          </article>
        ))}
        {!shown.length && <p className="muted">{t("none")}</p>}
      </div>

      {mine.length > 0 && (
        <div className="card stack"><h2>{t("myProposals")}</h2>{mine.map((p) => <span key={p.id}>{name(p)} · <i>{p.latin}</i> · <span className="muted">{t("waiting")}</span></span>)}</div>
      )}

      <form method="post" action="/api/plants" className="card stack">
        <h2>{t("propose")}</h2>
        <input type="hidden" name="action" value="propose" />
        <input type="hidden" name="next" value="/plants" />
        <PlantFields />
        <button className="btn primary" style={{ alignSelf: "flex-start" }}>{t("send")}</button>
      </form>
    </main>
  );
}
