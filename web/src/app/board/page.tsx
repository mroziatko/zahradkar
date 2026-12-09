import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";

// Placeholder behind the navigation tab until the feature itself is built (ADR-0026).
export default async function Page() {
  await requireUser();
  const t = await getTranslations("nav");
  return <main className="page"><h1>{t("board")}</h1><p className="notice">{t("soon")}</p></main>;
}
