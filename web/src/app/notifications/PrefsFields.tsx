import { getTranslations } from "next-intl/server";
import { CATEGORIES, CHANNEL_IDS, type Prefs } from "@/lib/notify/prefs";

// Category, channel and pest-radius inputs, shared by the gardener's settings and the admin's defaults.
export default async function PrefsFields({ value }: { value: Prefs }) {
  const t = await getTranslations("notifications");
  return (
    <>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend>{t("categories")}</legend>
        {CATEGORIES.map((c) => (
          <label key={c} className="row" style={{ gap: 8 }}>
            <input type="checkbox" name="categories" value={c} defaultChecked={value.categories.includes(c)} /> {t(`category.${c}`)}
          </label>
        ))}
      </fieldset>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend>{t("channels")}</legend>
        {CHANNEL_IDS.map((c) => (
          <label key={c} className="row" style={{ gap: 8 }}>
            <input type="checkbox" name="channels" value={c} defaultChecked={value.channels.includes(c)} /> {t(`channel.${c}`)}
          </label>
        ))}
      </fieldset>
      <label htmlFor="radius">{t("radius")}</label>
      <input id="radius" name="radius" type="number" min={0} max={1000} step="0.5" defaultValue={value.pestRadiusM} required className="input" style={{ maxWidth: 140 }} />
      <span className="muted">{t("radiusHint")}</span>
    </>
  );
}
