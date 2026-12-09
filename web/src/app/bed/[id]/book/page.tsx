import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import AddEntry from "./AddEntry";
import { requireUser } from "@/lib/session";
import { bedFor } from "@/lib/beds/gardener";
import { sectionsOf } from "@/lib/beds/sections";
import { sectionLetter } from "@/lib/map/sections";
import { plantingsOf } from "@/lib/beds/plantings";
import { entriesOf } from "@/lib/beds/field-book";
import { ENTRY_TYPES, isEntryType } from "@/lib/beds/field-book-parse";

const color = { planting: "#245632", care: "#24507A", harvest: "#6B5122", pests: "#9A4614" };

// Field book of a bed: timeline, filters and the add form. Only the bed's gardeners and the admin (ADR-0021).
export default async function BookPage({ params, searchParams }: PageProps<"/bed/[id]/book">) {
  const user = await requireUser();
  const { id } = await params;
  const q = await searchParams;
  const found = await bedFor(user.id!, user.role === "admin", id);
  if (!found) notFound();
  const t = await getTranslations("book");
  const fmt = await getFormatter();
  const locale = await getLocale();
  const { bed } = found;
  const sections = await sectionsOf(bed);
  const letters = new Map(sections.map((s, i) => [s.id, sectionLetter(i)]));
  const type = isEntryType(q.type) ? q.type : undefined;
  const section = typeof q.section === "string" && letters.has(q.section) ? q.section : undefined;
  const [entries, plantings] = await Promise.all([entriesOf(bed.id, { type, sectionId: section }), plantingsOf(bed.id)]);
  const year = new Date().getFullYear();
  const plans = plantings.filter((p) => p.status === "planned" && p.season === year).map((p) => ({
    id: p.id, label: `${letters.get(p.sectionId) ?? ""} ${(locale === "sk" ? p.nameSk || p.nameEn : p.nameEn || p.nameSk) || p.latin}`.trim(),
  }));
  const href = (next: { type?: string; section?: string }) => {
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/bed/${bed.id}/book${p ? `?${p}` : ""}`;
  };
  const chip = (active: boolean) => ({ display: "inline-flex", alignItems: "center", height: 34, padding: "0 14px", borderRadius: 999, fontSize: 13, textDecoration: "none", border: "1px solid var(--line)", background: active ? "var(--ink)" : "var(--surface)", color: active ? "#fff" : "var(--ink)" });

  return (
    <main className="page">
      <div className="stack" style={{ gap: 4 }}>
        <span className="muted" style={{ fontSize: 13 }}>{t("bed", { bed: bed.number })}</span>
        <h1>{t("title")}</h1>
      </div>
      <nav className="row" style={{ gap: 8 }} aria-label={t("filters")}>
        <Link style={chip(!type)} href={href({ section })}>{t("all")}</Link>
        {ENTRY_TYPES.map((k) => <Link key={k} style={chip(type === k)} href={href({ type: k, section })}>{t(`types.${k}`)}</Link>)}
      </nav>
      {sections.length > 1 && (
        <nav className="row" style={{ gap: 8 }} aria-label={t("section")}>
          <Link style={chip(!section)} href={href({ type })}>{t("wholeBed")}</Link>
          {sections.map((s) => <Link key={s.id} style={chip(section === s.id)} href={href({ type, section: s.id })}>{letters.get(s.id)}</Link>)}
        </nav>
      )}
      <div data-testid="entries">
        {!entries.length && <p className="muted">{t("empty")}</p>}
        {entries.map((e) => (
          <div key={e.id} data-testid="entry" className="card stack" style={{ gap: 3, padding: "10px 12px", marginBottom: 10, borderRadius: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: color[e.type] }}>{t(`types.${e.type}`)}{e.sectionId && letters.has(e.sectionId) ? ` · ${letters.get(e.sectionId)}` : ""}</span>
              <span className="muted" style={{ fontSize: 12 }}>{fmt.dateTime(e.createdAt, { dateStyle: "medium" })}</span>
            </div>
            <strong>{e.title}</strong>
            {e.note && <span className="muted" style={{ fontSize: 13 }}>{e.note}</span>}
            {e.fileId && (
              // eslint-disable-next-line @next/next/no-img-element -- private, access-checked route; next/image would proxy without our cookie check
              <img src={`/files/${e.fileId}`} alt={e.title} style={{ maxWidth: "100%", borderRadius: 8 }} />
            )}
            <span className="muted" data-testid="author" style={{ fontSize: 12 }}>{e.author === null ? t("former") : e.author || t("someone")}</span>
          </div>
        ))}
      </div>
      <AddEntry bedId={bed.id} sections={sections.map((s) => ({ id: s.id, label: t("sectionLabel", { letter: letters.get(s.id)! }) }))} plans={plans} />
      <Link href={`/bed/${bed.id}`}>{t("back")}</Link>
    </main>
  );
}
