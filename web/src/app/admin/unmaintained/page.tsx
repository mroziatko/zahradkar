import Link from "next/link";
import { revalidatePath } from "next/cache";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { bedCounters, getUnmaintained, openReports, resolveReport, setUnmaintained } from "@/lib/beds/unmaintained";

async function save(formData: FormData) {
  "use server";
  await requireAdmin();
  await setUnmaintained(Number(formData.get("days")), formData.getAll("months").map(Number));
  revalidatePath("/admin/unmaintained");
}

async function done(formData: FormData) {
  "use server";
  await requireAdmin();
  await resolveReport(String(formData.get("id")));
  revalidatePath("/admin/unmaintained");
}

// Admin: threshold and winter months for the unmaintained-bed counter, beds over the limit, neighbours' reports (ADR-0023).
export default async function UnmaintainedPage() {
  await requireAdmin();
  const t = await getTranslations("unmaintained");
  const fmt = await getFormatter();
  const [{ days, months }, counters, reports] = await Promise.all([getUnmaintained(), bedCounters(), openReports()]);
  const over = counters.filter((c) => c.over);
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>
      <form action={save} className="card stack">
        <label htmlFor="days">{t("days")}</label>
        <input id="days" name="days" type="number" min={1} max={365} defaultValue={days} required className="input" style={{ maxWidth: 140 }} />
        <fieldset className="row" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>{t("winter")}</legend>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <label key={m} className="row" style={{ gap: 4 }}>
              <input type="checkbox" name="months" value={m} defaultChecked={months.includes(m)} />
              {fmt.dateTime(new Date(Date.UTC(2000, m - 1, 1)), { month: "short", timeZone: "UTC" })}
            </label>
          ))}
        </fieldset>
        <button className="btn primary" style={{ alignSelf: "start" }}>{t("save")}</button>
      </form>
      <div className="card stack" data-testid="over">
        <strong>{t("over")}</strong>
        {over.length ? over.map((c) => <span key={c.id}>{t("bed")} {c.number} · {c.days}</span>) : <span className="muted">{t("none")}</span>}
      </div>
      <div className="card stack" data-testid="reports">
        <strong>{t("reports")}</strong>
        {reports.length ? reports.map((r) => (
          <form key={r.id} action={done} className="row" style={{ justifyContent: "space-between" }} data-testid="report">
            <input type="hidden" name="id" value={r.id} />
            <span>{t("bed")} {r.number} · {fmt.dateTime(r.createdAt, { dateStyle: "medium" })}</span>
            <button className="btn" style={{ height: 36 }}>{t("done")}</button>
          </form>
        )) : <span className="muted">{t("noReports")}</span>}
      </div>
    </main>
  );
}
