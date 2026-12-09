import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { activeBeds, listReports } from "@/lib/pests/pests";
import { getMapRow } from "@/lib/map/store";
import { fitView } from "@/lib/map/editor";
import { NewReport, ReportActions } from "./Forms";

// Pest reports: everyone sees and files them, the reporter is never named (ADR-0007, ADR-0028).
export default async function Page() {
  const user = await requireUser();
  const t = await getTranslations("pests");
  const fmt = await getFormatter();
  const [reports, beds, { published }] = await Promise.all([listReports(user.id!), activeBeds(), getMapRow()]);
  const badge = { fontSize: 12, fontWeight: 600, padding: "4px 8px", borderRadius: 6, background: "#F6E3D6", color: "#9A4614" };

  return (
    <main className="page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/board">{t("board")}</Link>
      </div>
      <NewReport beds={beds} features={published?.features ?? []} view={fitView(published ?? { version: 1, features: [] })} />
      {!reports.length && <p className="muted">{t("empty")}</p>}
      <div data-testid="reports" className="stack">
        {reports.map((r) => (
          <article key={r.id} data-testid="report" data-resolved={r.resolved} className="card stack" style={{ gap: 8, opacity: r.resolved ? 0.6 : 1 }}>
            <div className="row" style={{ gap: 8 }}>
              <span style={badge}>{r.scope === "bed" ? t("bedOption", { bed: r.bedNumber ?? "" }) : r.scope === "point" ? t("pointAt", { x: r.x ?? 0, y: r.y ?? 0 }) : t("scopes.garden")}</span>
              <span className="muted" style={{ fontSize: 13 }}>{fmt.dateTime(r.createdAt, { dateStyle: "medium" })}{r.resolved ? ` · ${t("resolved")}` : ""}</span>
            </div>
            <h2 style={{ fontSize: 22 }}>{r.title}</h2>
            {r.note && <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{r.note}</p>}
            {r.fileId && (
              // eslint-disable-next-line @next/next/no-img-element -- access-checked route; next/image would proxy without our cookie check
              <img src={`/files/${r.fileId}`} alt={r.title} style={{ maxWidth: "100%", borderRadius: 8 }} />
            )}
            <span className="muted" style={{ fontSize: 13 }} data-testid="confirmations">{t("confirmations", { count: r.confirmations })}</span>
            {!r.resolved && <ReportActions id={r.id} canConfirm={!r.mine && !r.confirmedByMe} canResolve={r.mine || user.role === "admin"} />}
          </article>
        ))}
      </div>
    </main>
  );
}
