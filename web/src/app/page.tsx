import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { logout } from "./actions";
import LocaleSwitch from "./LocaleSwitch";

export default async function Home() {
  const user = await requireUser();
  const t = await getTranslations("home");

  return (
    <main className="page">
      <h1>{t("title")}</h1>
      <p className="muted" style={{ margin: 0 }}>{t("signedInAs", { email: user.email ?? "" })} · {t(`role.${user.role}`)}</p>
      <Link href="/map">{t("gardenMap")}</Link>
      <Link href="/plants">{t("plants")}</Link>
      <Link href="/notifications">{t("notifications")}</Link>
      <Link href="/account">{t("deleteAccount")}</Link>
      {user.role === "admin" && <Link href="/admin/notifications">{t("adminNotifications")}</Link>}
      {user.role === "admin" && <Link href="/admin/people">{t("people")}</Link>}
      {user.role === "admin" && <Link href="/admin/waitlist">{t("adminWaitlist")}</Link>}
      {user.role === "admin" && <Link href="/admin/unmaintained">{t("unmaintained")}</Link>}
      {user.role === "admin" && <Link href="/admin/tasks">{t("adminTasks")}</Link>}
      {user.role === "admin" && <Link href="/admin/map">{t("map")}</Link>}
      <form action={logout}><button className="btn">{t("logout")}</button></form>
      <LocaleSwitch />
    </main>
  );
}
