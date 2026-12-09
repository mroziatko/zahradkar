import Link from "next/link";
import { revalidatePath } from "next/cache";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { freeBeds, offer, queue, remove, withdraw } from "@/lib/waitlist/offers";
import { offerOverdue } from "@/lib/waitlist/parse";

async function makeOffer(formData: FormData) {
  "use server";
  await requireAdmin();
  const { headers } = await import("next/headers");
  const h = await headers();
  await offer(String(formData.get("id")), String(formData.get("bedId")), process.env.AUTH_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`);
  revalidatePath("/admin/waitlist");
}

async function withdrawOffer(formData: FormData) {
  "use server";
  await requireAdmin();
  await withdraw(String(formData.get("id")));
  revalidatePath("/admin/waitlist");
}

async function removeEntry(formData: FormData) {
  "use server";
  await requireAdmin();
  await remove(String(formData.get("id")));
  revalidatePath("/admin/waitlist");
}

// Admin: applicants in queue order, offer a free bed, withdraw or remove (ADR-0031).
export default async function AdminWaitlistPage() {
  await requireAdmin();
  const t = await getTranslations("adminWaitlist");
  const tw = await getTranslations("waitlist");
  const fmt = await getFormatter();
  const [rows, free] = await Promise.all([queue(), freeBeds()]);
  const now = new Date();
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>
      {rows.length === 0 && <p className="muted">{t("empty")}</p>}
      {rows.length > 0 && (
        <div className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>#</th><th>{t("applicant")}</th><th>{t("preference")}</th><th>{t("status")}</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} data-testid="waitlist-row">
                  <td>{i + 1}</td>
                  <td>{r.name}<br /><span className="muted">{r.email}</span>{r.note && <><br /><span className="muted">{r.note}</span></>}</td>
                  <td>{tw(`pref.${r.preference}`)}</td>
                  <td>
                    {r.offeredAt ? <>{t("offered", { bed: r.bed ?? "?", date: fmt.dateTime(r.offeredAt, { dateStyle: "medium" }) })}{offerOverdue(r.offeredAt, now) && <strong className="notice error" style={{ display: "block" }}>{t("overdue")}</strong>}</> : r.verifiedAt ? t("verified") : t("unverified")}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {r.offeredAt ? (
                        <form action={withdrawOffer}><input type="hidden" name="id" value={r.id} /><button className="btn" style={{ height: 36 }}>{t("withdraw")}</button></form>
                      ) : r.verifiedAt && (
                        <form action={makeOffer} className="row" style={{ gap: 6 }}>
                          <input type="hidden" name="id" value={r.id} />
                          <select name="bedId" required defaultValue="" className="input" style={{ height: 36, width: "auto" }} aria-label={t("bed")}>
                            <option value="" disabled>{free.length ? t("chooseBed") : t("noFreeBed")}</option>
                            {free.map((b) => <option key={b.id} value={b.id}>{b.number}</option>)}
                          </select>
                          <button className="btn primary" style={{ height: 36 }}>{t("offer")}</button>
                        </form>
                      )}
                      <form action={removeEntry}><input type="hidden" name="id" value={r.id} /><button className="btn" style={{ height: 36 }}>{t("remove")}</button></form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
