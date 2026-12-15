"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { auth, signIn, signOut } from "@/auth";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { devLoginEnabled, devTestGardeners } from "@/lib/dev-login";
import { locales } from "@/i18n/request";

export async function emailSignIn(formData: FormData) {
  await signIn("nodemailer", { email: String(formData.get("email") ?? ""), redirectTo: "/" });
}

export async function googleSignIn() {
  await signIn("google", { redirectTo: "/" });
}

// Local test sign-in: same invite rule as the e-mail link, but the session is created directly (ADR-0034).
export async function devSignIn(formData: FormData) {
  if (!devLoginEnabled()) redirect("/login");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const isAdmin = !!email && email === process.env.ADMIN_EMAIL?.trim().toLowerCase();
  let user = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true } });
  if (!user && (isAdmin || devTestGardeners.includes(email)))
    [user] = await db.insert(users).values({ email, role: isAdmin ? "admin" : "gardener" }).returning({ id: users.id });
  if (!user) redirect("/login?error=AccessDenied");
  const sessionToken = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // Auth.js default session age
  await db.insert(sessions).values({ sessionToken, userId: user.id, expires });
  // devLoginEnabled() guarantees http, so Auth.js reads the cookie name without the __Secure- prefix.
  (await cookies()).set("authjs.session-token", sessionToken, { expires, httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/");
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function setLocale(formData: FormData) {
  const locale = String(formData.get("locale"));
  if (!(locales as readonly string[]).includes(locale)) return;
  (await cookies()).set("locale", locale, { maxAge: 60 * 60 * 24 * 365, path: "/" });
  const id = (await auth())?.user?.id;
  if (id) await db.update(users).set({ locale }).where(eq(users.id, id)); // e-mails and push follow the chosen language (ADR-0024)
  revalidatePath("/", "layout");
}
