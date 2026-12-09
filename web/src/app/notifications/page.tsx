import Link from "next/link";
import { revalidatePath } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { parsePrefs } from "@/lib/notify/prefs";
import { pushAvailable } from "@/lib/notify/channels";
import { prefsOf, savePrefs } from "@/lib/notify/store";
import { isLocale } from "@/lib/notify/templates";
import PrefsFields from "./PrefsFields";
import PushToggle from "./PushToggle";

async function save(formData: FormData) {
  "use server";
  const user = await requireUser();
  const p = parsePrefs(formData.getAll("categories"), formData.getAll("channels"), formData.get("radius"));
  const locale = await getLocale();
  if (p) await savePrefs(user.id, p, isLocale(locale) ? locale : "sk");
  revalidatePath("/notifications");
}

// A gardener's own notification choices: categories, channels, pest radius, and Web Push on this device (ADR-0024).
export default async function NotificationsPage() {
  const user = await requireUser();
  const t = await getTranslations("notifications");
  const prefs = await prefsOf(user.id);
  return (
    <main className="page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>
      <form action={save} className="card stack">
        <PrefsFields value={prefs} />
        <button className="btn primary" style={{ alignSelf: "start" }}>{t("save")}</button>
      </form>
      {pushAvailable() && (
        <div className="card stack">
          <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY!} labels={{ on: t("pushOn"), off: t("pushOff"), unsupported: t("pushUnsupported"), denied: t("pushDenied") }} />
        </div>
      )}
    </main>
  );
}
