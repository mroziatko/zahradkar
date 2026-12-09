import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { bedGardeners, beds } from "@/db/schema";
import { requireUser } from "@/lib/session";

// shortcut: beds.number is text, so "N10" sorts before "N2"; sort numerically if gardeners get many beds.
// "Bed" tab: opens the gardener's first bed (the bed screen links the field book), or explains there is none (ADR-0026).
export default async function MyBedPage() {
  const user = await requireUser();
  const [mine] = await db.select({ id: beds.id }).from(bedGardeners).innerJoin(beds, eq(beds.id, bedGardeners.bedId))
    .where(and(eq(bedGardeners.userId, user.id!), eq(beds.active, true))).orderBy(asc(beds.number)).limit(1);
  if (mine) redirect(`/bed/${mine.id}`);
  const t = await getTranslations("nav");
  return <main className="page"><h1>{t("noBedTitle")}</h1><p className="notice">{t("noBedBody")}</p><Link href="/map">{t("map")}</Link></main>;
}
