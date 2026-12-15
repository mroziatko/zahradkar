import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth, googleEnabled } from "@/auth";
import { devLoginEnabled, devTestGardeners } from "@/lib/dev-login";
import { devSignIn, emailSignIn, googleSignIn } from "../actions";
import LocaleSwitch from "../LocaleSwitch";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await auth()) redirect("/");
  // Auth.js lands here with ?type=email after sending the link.
  const { type, error } = await searchParams;
  const sent = type === "email";
  const t = await getTranslations("login");

  return (
    <main className="page">
      <div className="stack">
        <h1 style={{ fontSize: 40 }}>Hriadka</h1>
        <p className="muted" style={{ margin: 0 }}>{t("tagline")}</p>
      </div>

      {sent ? (
        <div className="card stack">
          <h2>{t("sentTitle")}</h2>
          <p className="muted" style={{ margin: 0 }}>{t("sentBody")}</p>
          <Link href="/login">{t("otherWay")}</Link>
        </div>
      ) : (
        <div className="stack">
          {error && <p className="notice error" role="alert">{t(error === "AccessDenied" ? "notInvited" : "error")}</p>}
          {googleEnabled() && (
            <form action={googleSignIn} className="stack">
              <button className="btn">{t("google")}</button>
            </form>
          )}
          <form action={emailSignIn} className="stack">
            <label htmlFor="email">{t("email")}</label>
            <input id="email" name="email" type="email" required autoComplete="email" placeholder="meno@priklad.sk" className="input" />
            <button className="btn primary">{t("sendLink")}</button>
          </form>
          {devLoginEnabled() && (
            <form action={devSignIn} className="card stack" aria-label={t("devAccounts")}>
              <strong>{t("devAccounts")}</strong>
              {[process.env.ADMIN_EMAIL, ...devTestGardeners].map((email, i) => (
                <button key={i} name="email" value={email} className="btn">
                  {i ? t("devGardener", { n: i }) : t("devAdmin")} · {email}
                </button>
              ))}
            </form>
          )}
          {devLoginEnabled() && (
            <form action={devSignIn} className="card stack">
              <label htmlFor="dev-email">{t("devTitle")}</label>
              <input id="dev-email" name="email" type="email" required defaultValue={process.env.ADMIN_EMAIL} className="input" />
              <button className="btn">{t("devSignIn")}</button>
            </form>
          )}
        </div>
      )}

      <div className="notice stack" style={{ gap: 4 }}>
        <strong>{t("noBedTitle")}</strong>
        <span className="muted">{t("noBedBody")}</span>
        <Link href="/waitlist">{t("waitlistLink")}</Link>
      </div>
      <LocaleSwitch />
    </main>
  );
}
