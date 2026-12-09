// Built-in message templates; the admin can override each per language (ADR-0024). Placeholders: {bed} {beds} {count} {title} {url}.
export const LOCALES = ["sk", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const TEMPLATE_KEYS = ["signin", "pest", "pestgarden", "task", "pinned", "digest", "waitlist", "waitlistverify", "waitlistreminder"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];
export type Template = { subject: string; body: string };

export const DEFAULT_TEMPLATES: Record<TemplateKey, Record<Locale, Template>> = {
  signin: {
    sk: { subject: "Prihlásenie do Hriadky", body: "Na prihlásenie otvorte tento odkaz:\n{url}\n\nAk ste o prihlásenie nežiadali, správu ignorujte." },
    en: { subject: "Sign in to Hriadka", body: "Open this link to sign in:\n{url}\n\nIf you did not ask for it, ignore this message." },
  },
  pest: {
    sk: { subject: "Škodca pri hriadke {bed}", body: "V hriadke {bed} bol nahlásený škodca, ktorý je vo vašom okolí." },
    en: { subject: "Pest near bed {bed}", body: "A pest was reported in bed {bed}, within your radius." },
  },
  pestgarden: {
    sk: { subject: "Škodca v záhrade: {title}", body: "V záhrade bol nahlásený škodca: {title}. Podrobnosti nájdete v zozname škodcov v aplikácii." },
    en: { subject: "Pest in the garden: {title}", body: "A pest was reported in the garden: {title}. See the pest list in the app." },
  },
  task: {
    sk: { subject: "Nová úloha", body: "Bola vám pridelená alebo je splatná úloha." },
    en: { subject: "New task", body: "A task was assigned to you or is due." },
  },
  pinned: {
    sk: { subject: "Nový pripnutý príspevok", body: "Na nástenke je nový pripnutý príspevok." },
    en: { subject: "New pinned post", body: "There is a new pinned post on the board." },
  },
  digest: {
    sk: { subject: "Týždenný prehľad z Hriadky", body: "Za posledný týždeň pribudlo {count} záznamov od spolupestovateľov v hriadkach: {beds}." },
    en: { subject: "Your weekly Hriadka digest", body: "This week co-gardeners added {count} field-book entries in beds: {beds}." },
  },
  waitlistverify: {
    sk: { subject: "Potvrďte e-mail pre čakaciu listinu", body: "Ďakujeme za záujem o hriadku. E-mail potvrdíte otvorením tohto odkazu:\n{url}\n\nAk ste sa neprihlasovali, správu ignorujte." },
    en: { subject: "Confirm your e-mail for the waitlist", body: "Thanks for your interest in a bed. Open this link to confirm your e-mail:\n{url}\n\nIf you did not apply, ignore this message." },
  },
  waitlist: {
    sk: { subject: "Uvoľnila sa hriadka {bed}", body: "Pre vás sa uvoľnila hriadka {bed}. Prijmete ju jedným kliknutím, vytvorí sa vám účet:\n{url}" },
    en: { subject: "Bed {bed} is free for you", body: "Bed {bed} is free for you. Accept it with one click and your account is created:\n{url}" },
  },
  waitlistreminder: {
    sk: { subject: "Ponuka hriadky čaká na odpoveď", body: "Počet ponúk bez odpovede viac ako 7 dní: {count}. Pozrite čakaciu listinu v administrácii." },
    en: { subject: "A bed offer is waiting for an answer", body: "Offers unanswered for over 7 days: {count}. See the waitlist in the admin area." },
  },
};

/** Replaces {name} with vars[name]; unknown placeholders become empty. */
export const render = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

/** Admin override if present, else the built-in text. */
export function pickTemplate(key: TemplateKey, locale: Locale, overrides: { key: string; locale: string; subject: string; body: string }[]): Template {
  return overrides.find((o) => o.key === key && o.locale === locale) ?? DEFAULT_TEMPLATES[key][locale];
}

export const isLocale = (v: unknown): v is Locale => (LOCALES as readonly unknown[]).includes(v);
export const isTemplateKey = (v: unknown): v is TemplateKey => (TEMPLATE_KEYS as readonly unknown[]).includes(v);
