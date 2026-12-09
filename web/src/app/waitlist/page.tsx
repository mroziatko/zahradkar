import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PREFERENCES } from "@/lib/waitlist/parse";
import LocaleSwitch from "../LocaleSwitch";

// Public page: no session needed (ADR-0030).
export default async function WaitlistPage({ searchParams }: PageProps<"/waitlist">) {
  const { sent, verified, accepted, error, offer } = await searchParams;
  const t = await getTranslations("waitlist");
  const done = sent ? "sent" : verified ? "verified" : accepted ? "accepted" : null;

  return (
    <main className="page">
      <div className="stack">
        <h1 style={{ fontSize: 40 }}>Hriadka</h1>
        <p className="muted" style={{ margin: 0 }}>{t("intro")}</p>
      </div>

      {typeof offer === "string" && !done ? (
        <form action="/waitlist/accept" method="post" className="card stack" data-testid="waitlist-confirm">
          <h2>{t("confirmTitle")}</h2>
          <p className="muted" style={{ margin: 0 }}>{t("confirmBody")}</p>
          <input type="hidden" name="token" value={offer} />
          <button className="btn primary">{t("confirm")}</button>
        </form>
      ) : done ? (
        <div className="card stack" data-testid={`waitlist-${done}`}>
          <h2>{t(`${done}Title`)}</h2>
          <p className="muted" style={{ margin: 0 }}>{t(`${done}Body`)}</p>
        </div>
      ) : (
        <form action="/api/waitlist" method="post" className="stack">
          {error && <p className="notice error" role="alert">{t(`error.${error === "rate" || error === "token" || error === "offer" ? error : "invalid"}`)}</p>}
          <label htmlFor="name">{t("name")}</label>
          <input id="name" name="name" required maxLength={100} autoComplete="name" className="input" />
          <label htmlFor="email">{t("email")}</label>
          <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="input" />
          <label htmlFor="preference">{t("preference")}</label>
          <select id="preference" name="preference" defaultValue="any" className="input">
            {PREFERENCES.map((p) => <option key={p} value={p}>{t(`pref.${p}`)}</option>)}
          </select>
          <label htmlFor="note">{t("note")}</label>
          <textarea id="note" name="note" rows={3} maxLength={1000} className="input" style={{ height: "auto", padding: 14 }} />
          {/* Honeypot: hidden from people, filled in by bots. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>
            <label htmlFor="website">Website</label>
            <input id="website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <label className="row" style={{ fontWeight: 400, alignItems: "start", flexWrap: "nowrap" }}>
            <input type="checkbox" name="consent" required style={{ marginTop: 4 }} />
            <span>{t("consent")}</span>
          </label>
          <button className="btn primary">{t("submit")}</button>
        </form>
      )}

      <Link href="/login">{t("backToLogin")}</Link>
      <LocaleSwitch />
    </main>
  );
}
