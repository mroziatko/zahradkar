import { createHash, randomBytes } from "node:crypto";
import { createTransport } from "nodemailer";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { db } from "@/db";
import { waitlist } from "@/db/schema";
import { allTemplates } from "@/lib/notify/store";
import { isLocale, pickTemplate, render } from "@/lib/notify/templates.ts";
import type { Application } from "./parse.ts";

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Stores the application (or refreshes an unverified one) and mails the verification link. A verified open address is left
 * untouched and nothing is sent, so the response never reveals whether an e-mail is already on the list.
 */
export async function apply(a: Application, origin: string) {
  const token = randomBytes(32).toString("base64url");
  const values = { ...a, tokenHash: sha(token), consentAt: new Date() };
  const rows = await db.insert(waitlist).values(values).onConflictDoUpdate({ target: waitlist.email, set: { ...values, verifiedAt: null, closedAt: null }, setWhere: or(isNull(waitlist.verifiedAt), isNotNull(waitlist.closedAt)) }).returning({ id: waitlist.id });
  if (!rows.length) return;
  await sendTemplated("waitlistverify", a.email, { url: `${origin}/waitlist/verify?token=${token}` });
}

/** Mails a template to a person who has no account, in the language of the current request; a failure is logged, not thrown. */
export async function sendTemplated(key: "waitlistverify" | "waitlist", to: string, vars: Record<string, string>) {
  const locale = await getLocale().then((l) => (isLocale(l) ? l : "sk" as const));
  const t = pickTemplate(key, locale, await allTemplates());
  try {
    await createTransport(process.env.EMAIL_SERVER).sendMail({ from: process.env.EMAIL_FROM, to, subject: render(t.subject, vars), text: render(t.body, vars) });
    return true;
  } catch (e) {
    console.error(`waitlist: ${key} mail failed`, e);
    return false;
  }
}

/** Marks the application behind this link verified; false for an unknown token. Reopening a used link stays true. */
export async function verify(token: string) {
  const hash = sha(token);
  const rows = await db.update(waitlist).set({ verifiedAt: new Date() }).where(and(eq(waitlist.tokenHash, hash), isNull(waitlist.verifiedAt), isNull(waitlist.closedAt))).returning({ id: waitlist.id });
  if (rows.length) return true;
  const [r] = await db.select({ id: waitlist.id }).from(waitlist).where(eq(waitlist.tokenHash, hash));
  return !!r;
}
