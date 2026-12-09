"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { signIn, signOut } from "@/auth";
import { locales } from "@/i18n/request";

export async function emailSignIn(formData: FormData) {
  await signIn("nodemailer", { email: String(formData.get("email") ?? ""), redirectTo: "/" });
}

export async function googleSignIn() {
  await signIn("google", { redirectTo: "/" });
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function setLocale(formData: FormData) {
  const locale = String(formData.get("locale"));
  if (!(locales as readonly string[]).includes(locale)) return;
  (await cookies()).set("locale", locale, { maxAge: 60 * 60 * 24 * 365, path: "/" });
  revalidatePath("/", "layout");
}
