import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { bedFor } from "@/lib/beds/gardener";

// Placeholder bed screen: the field book and plantings arrive with later issues.
export default async function BedPage({ params }: PageProps<"/bed/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const found = await bedFor(user.id!, user.role === "admin", id);
  if (!found) notFound();
  const t = await getTranslations("bed");
  const { bed, neighbours } = found;
  return (
    <main className="page">
      <h1>{t("title", { bed: bed.number })}</h1>
      <p className="muted" style={{ margin: 0 }}>{t(`kind.${bed.kind}`)} · {bed.areaM2.toFixed(1)} m²</p>
      <p style={{ margin: 0 }}>{neighbours.length ? t("neighbours", { beds: neighbours.join(", ") }) : t("noNeighbours")}</p>
      <Link href="/map">{t("back")}</Link>
    </main>
  );
}
