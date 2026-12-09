import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import Plantings from "./Plantings";
import NeighbourAlerts from "./NeighbourAlerts";
import { neighbourCounters } from "@/lib/beds/unmaintained";
import { requireUser } from "@/lib/session";
import { bedFor } from "@/lib/beds/gardener";
import { sectionsOf } from "@/lib/beds/sections";
import { sectionLetter } from "@/lib/map/sections";
import { plantingsOf } from "@/lib/beds/plantings";
import { listPlants } from "@/lib/plants/store";
import { area } from "@/lib/map/geometry";

// Bed screen: sections with their plantings, link to the field book.
export default async function BedPage({ params }: PageProps<"/bed/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const found = await bedFor(user.id!, user.role === "admin", id);
  if (!found) notFound();
  const t = await getTranslations("bed");
  const { bed, neighbours } = found;
  const sections = await sectionsOf(bed);
  const locale = await getLocale();
  const name = (p: { latin: string; nameSk: string; nameEn: string }) => (locale === "sk" ? p.nameSk || p.nameEn : p.nameEn || p.nameSk) || p.latin;
  const [rows, plants] = await Promise.all([plantingsOf(bed.id), listPlants("approved")]);
  const year = new Date().getFullYear();
  const counters = await neighbourCounters(bed.id);
  return (
    <main className="page">
      <h1>{t("title", { bed: bed.number })}</h1>
      <p className="muted" style={{ margin: 0 }}>{t(`kind.${bed.kind}`)} · {bed.areaM2.toFixed(1)} m²</p>
      <p style={{ margin: 0 }}>{neighbours.length ? t("neighbours", { beds: neighbours.join(", ") }) : t("noNeighbours")}</p>
      <NeighbourAlerts rows={counters} canAct={user.role !== "admin" || found.mine} />
      <div data-testid="sections" className="stack">
        {sections.map((s, i) => (
          <section key={s.id} className="card stack" style={{ gap: 8 }}>
            <strong>{t("section", { letter: sectionLetter(i), area: area(s.shape).toFixed(1) })}</strong>
            <Plantings bedId={bed.id} sectionId={s.id} year={year} plants={plants.map((p) => ({ id: p.id, name: name(p) }))}
              rows={rows.filter((r) => r.sectionId === s.id).map((r) => ({ id: r.id, sectionId: r.sectionId, season: r.season, status: r.status, name: name(r) }))} />
          </section>
        ))}
      </div>
      <Link className="btn primary" data-testid="book-link" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href={`/bed/${bed.id}/book`}>{t("book")}</Link>
      <Link className="btn" data-testid="suggest-link" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href={`/bed/${bed.id}/suggest`}>{t("suggest")}</Link>
      <Link className="btn" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href={`/bed/${bed.id}/split`}>{t("split")}</Link>
      <Link href="/map">{t("back")}</Link>
    </main>
  );
}
