import { getLocale } from "next-intl/server";
import { setLocale } from "./actions";
import { locales } from "@/i18n/request";

export default async function LocaleSwitch() {
  const current = await getLocale();
  return (
    <form action={setLocale} className="row" aria-label="Language">
      {locales.map((l) => (
        <button key={l} name="locale" value={l} className="btn" aria-pressed={l === current} style={{ height: 36, fontWeight: l === current ? 700 : 400 }}>
          {l.toUpperCase()}
        </button>
      ))}
    </form>
  );
}
