import Link from "next/link";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { parsePrefs } from "@/lib/notify/prefs";
import { allTemplates, getDefaults, saveTemplate, setDefaults } from "@/lib/notify/store";
import { LOCALES, TEMPLATE_KEYS, pickTemplate } from "@/lib/notify/templates";
import PrefsFields from "@/app/notifications/PrefsFields";

async function saveDefaults(formData: FormData) {
  "use server";
  await requireAdmin();
  const p = parsePrefs(formData.getAll("categories"), formData.getAll("channels"), formData.get("radius"));
  if (p) await setDefaults(p);
  revalidatePath("/admin/notifications");
}

async function saveTemplates(formData: FormData) {
  "use server";
  await requireAdmin();
  const key = formData.get("key");
  for (const l of LOCALES) await saveTemplate(key, l, String(formData.get(`subject_${l}`) ?? ""), String(formData.get(`body_${l}`) ?? ""));
  revalidatePath("/admin/notifications");
}

// Admin: defaults for gardeners who never saved settings, and message templates per language (ADR-0024). Empty fields restore the built-in text.
export default async function AdminNotificationsPage() {
  await requireAdmin();
  const t = await getTranslations("notifications");
  const [defaults, overrides] = await Promise.all([getDefaults(), allTemplates()]);
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("adminTitle")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>
      <form action={saveDefaults} className="card stack" data-testid="defaults">
        <strong>{t("defaults")}</strong>
        <PrefsFields value={defaults} />
        <button className="btn primary" style={{ alignSelf: "start" }}>{t("save")}</button>
      </form>
      <p className="muted">{t("placeholders")}</p>
      {TEMPLATE_KEYS.map((key) => (
        <form key={key} action={saveTemplates} className="card stack" data-testid={`tpl-${key}`}>
          <input type="hidden" name="key" value={key} />
          <strong>{t(`template.${key}`)}</strong>
          {LOCALES.map((l) => {
            const v = pickTemplate(key, l, overrides);
            return (
              <div key={l} className="stack">
                <label htmlFor={`s-${key}-${l}`}>{l.toUpperCase()}</label>
                <input id={`s-${key}-${l}`} name={`subject_${l}`} defaultValue={v.subject} className="input" />
                <textarea name={`body_${l}`} defaultValue={v.body} rows={3} className="input" aria-label={`${l} body`} style={{ height: "auto" }} />
              </div>
            );
          })}
          <button className="btn" style={{ alignSelf: "start" }}>{t("save")}</button>
        </form>
      ))}
    </main>
  );
}
