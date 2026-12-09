import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

export const locales = ["sk", "en"] as const;
type Locale = (typeof locales)[number];
const isLocale = (v: string | undefined): v is Locale => !!v && (locales as readonly string[]).includes(v);

// No locale in the URL: cookie, then the browser's language, then the instance default.
export default getRequestConfig(async () => {
  const fromCookie = (await cookies()).get("locale")?.value;
  const fromBrowser = (await headers()).get("accept-language")?.slice(0, 2);
  const fallback = process.env.DEFAULT_LOCALE;
  const locale: Locale = isLocale(fromCookie) ? fromCookie : isLocale(fromBrowser) ? fromBrowser : isLocale(fallback) ? fallback : "sk";
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
