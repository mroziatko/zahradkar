import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { bedFor } from "@/lib/beds/gardener";
import { suggestionsFor } from "@/lib/beds/suggest";

const COLORS = { good: ["#E3EEDF", "#245632"], bad: ["#FBEBDD", "#7A3810"], neutral: ["#ECEFEA", "#3F4B43"], unknown: ["#ECEFEA", "#3F4B43"] } as const;
const MARK = { good: "✓", bad: "✗", neutral: "–", unknown: "?" } as const;

// Planting suggestions: plants ranked by fit with the neighbouring beds' crops (ADR-0022).
export default async function SuggestPage({ params, searchParams }: PageProps<"/bed/[id]/suggest">) {
  const user = await requireUser();
  const { id } = await params;
  const found = await bedFor(user.id!, user.role === "admin", id);
  if (!found) notFound();
  const t = await getTranslations("suggest");
  const locale = await getLocale();
  const year = new Date().getFullYear();
  const sp = await searchParams;
  const season = Number(Array.isArray(sp.season) ? sp.season[0] : sp.season) === year + 1 ? year + 1 : year;
  const { plants, neighbours, ranked } = await suggestionsFor(id, season);
  const byId = new Map(plants.map((p) => [p.id, p]));
  const name = (pid: string) => { const p = byId.get(pid); if (!p) return pid; return (locale === "sk" ? p.nameSk || p.nameEn : p.nameEn || p.nameSk) || p.latin; };
  return (
    <main className="page">
      <h1>{t("title")}</h1>
      <p className="muted" style={{ margin: 0 }}>{t("sub", { bed: found.bed.number, year: season })}</p>
      <div className="row">
        {[year, year + 1].map((y) => y === season ? <strong key={y}>{y}</strong> : <Link key={y} href={`?season=${y}`}>{y}</Link>)}
      </div>
      <div className="card stack" style={{ gap: 8 }} data-testid="neighbour-list">
        <strong style={{ fontSize: 12, letterSpacing: 0.4 }}>{t("neighbours")}</strong>
        {neighbours.length ? neighbours.map((n) => (
          <span key={n.number} data-testid="neighbour" style={{ fontSize: 13 }}>
            {n.number} · {n.crops.length ? n.crops.map(name).join(", ") : <em data-testid="unknown-neighbour">{t("unknownNeighbour")}</em>}
          </span>
        )) : <span className="muted">{t("none")}</span>}
      </div>
      <div className="stack">
        {ranked.map((s) => {
          const [bg, fg] = s.verdict === "conflict" ? COLORS.bad : s.verdict === "fit" ? COLORS.good : COLORS.neutral;
          return (
            <div key={s.plantId} className="card stack" style={{ gap: 8 }} data-testid="suggestion" data-verdict={s.verdict}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>{name(s.plantId)}</strong>
                <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 8px", borderRadius: 999, background: bg, color: fg }}>{t(`verdict.${s.verdict}`)}</span>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {s.fits.map((f) => <span key={f.number} style={{ fontSize: 12, padding: "3px 8px", borderRadius: 6, background: COLORS[f.fit][0], color: COLORS[f.fit][1] }}>{MARK[f.fit]} {f.number}{f.fit === "unknown" ? ` (${t("unknown")})` : ""}</span>)}
              </div>
            </div>
          );
        })}
      </div>
      <Link href={`/bed/${id}`}>{t("back")}</Link>
    </main>
  );
}
