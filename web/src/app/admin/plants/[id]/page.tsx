import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { getPlant, listCompanions, listPlants } from "@/lib/plants/store";
import { RELATIONS } from "@/lib/plants/parse";
import { PlantFields } from "@/app/plants/PlantFields";

export default async function EditPlantPage({ params, searchParams }: PageProps<"/admin/plants/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const p = await getPlant(id);
  if (!p) notFound();
  const t = await getTranslations("plants");
  const err = !!(await searchParams).err;
  const next = `/admin/plants/${id}`;
  const [all, pairs] = await Promise.all([listPlants(), listCompanions()]);
  const mine = pairs.filter((c) => c.plantA === id || c.plantB === id).map((c) => ({ other: all.find((x) => x.id === (c.plantA === id ? c.plantB : c.plantA))!, relation: c.relation }));
  const hidden = (action: string) => (<><input type="hidden" name="action" value={action} /><input type="hidden" name="id" value={id} /><input type="hidden" name="next" value={next} /></>);
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}><h1>{p.nameSk || p.nameEn || p.latin}</h1><Link href="/admin/plants">{t("back")}</Link></div>
      {err && <p role="alert" className="muted">{t("error")}</p>}
      <form method="post" action="/api/plants" className="card stack">
        {hidden("update")}
        <PlantFields p={p} />
        <div className="row"><button className="btn primary">{t("save")}</button></div>
      </form>
      <form method="post" action="/api/plants">{hidden("delete")}<input type="hidden" name="next" value="/admin/plants" /><button className="btn">{t("delete")}</button></form>

      <div className="card stack"><h2>{t("companions")}</h2>
        {mine.map((m) => (
          <form key={m.other?.id} method="post" action="/api/plants" className="row">
            {hidden("uncompanion")}<input type="hidden" name="other" value={m.other?.id} />
            <span style={{ flex: 1 }}>{m.other?.nameSk || m.other?.latin} · {t(m.relation)}</span><button className="btn" style={{ height: 36 }}>{t("remove")}</button>
          </form>
        ))}
        <form method="post" action="/api/plants" className="row">
          {hidden("companion")}
          <select name="other" aria-label={t("companions")} className="input" style={{ width: "auto" }}>{all.filter((x) => x.id !== id).map((x) => <option key={x.id} value={x.id}>{x.nameSk || x.latin}</option>)}</select>
          <select name="relation" aria-label={t("relation")} className="input" style={{ width: "auto" }}>{RELATIONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}</select>
          <button className="btn">{t("set")}</button>
        </form>
      </div>
    </main>
  );
}
