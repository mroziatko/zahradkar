import { createTransport } from "nodemailer";
import { eq } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { allTemplates } from "./store";
import { isLocale, pickTemplate, render, type Locale } from "./templates.ts";

/** Sign-in e-mail in the user's stored language, else the language of the current request (cookie, browser, instance default). */
export async function sendSignInMail({ identifier, url, provider }: { identifier: string; url: string; provider: { server?: unknown; from?: string } }) {
  const [u] = await db.select({ locale: users.locale }).from(users).where(eq(users.email, identifier.toLowerCase()));
  const locale: Locale = isLocale(u?.locale) ? u.locale : await getLocale().then((l) => (isLocale(l) ? l : "sk")).catch(() => "sk" as const);
  const t = pickTemplate("signin", locale, await allTemplates());
  const res = await createTransport(provider.server as string).sendMail({ to: identifier, from: provider.from, subject: render(t.subject, { url }), text: render(t.body, { url }) });
  const failed = [...(res.rejected ?? []), ...(res.pending ?? [])].filter(Boolean);
  if (failed.length) throw new Error(`Email (${failed.join(", ")}) could not be sent`);
}
