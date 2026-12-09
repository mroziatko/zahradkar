import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { listPlants } from "@/lib/plants/store";
import { PlantFields } from "@/app/plants/PlantFields";

const Post = ({ id, action, label }: { id: string; action: string; label: string }) => (
  <form method="post" action="/api/plants">
    <input type="hidden" name="action" value={action} /><input type="hidden" name="id" value={id} /><input type="hidden" name="next" value="/admin/plants" />
    <button className="btn" style={{ height: 36 }}>{label}</button>
  </form>
);

export default async function AdminPlantsPage({ searchParams }: PageProps<"/admin/plants">) {
  await requireAdmin();
  const t = await getTranslations("plants");
  const err = !!(await searchParams).err;
  const all = await listPlants();
  const proposed = all.filter((p) => p.status === "proposed");
  const approved = all.filter((p) => p.status === "approved");
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}><h1>{t("manage")}</h1><Link href="/plants">{t("back")}</Link></div>
      {err && <p role="alert" className="muted">{t("error")}</p>}

      {proposed.length > 0 && (
        <div className="card stack"><h2>{t("proposals")}</h2>
          {proposed.map((p) => (
            <div key={p.id} className="row"><span style={{ flex: 1 }}>{p.nameSk || p.nameEn} · <i>{p.latin}</i></span>
              <Post id={p.id} action="approve" label={t("approve")} /><Post id={p.id} action="delete" label={t("reject")} /></div>
          ))}
        </div>
      )}

      <form method="post" action="/api/plants" className="card stack">
        <h2>{t("add")}</h2>
        <input type="hidden" name="action" value="create" /><input type="hidden" name="next" value="/admin/plants" />
        <PlantFields />
        <button className="btn primary" style={{ alignSelf: "flex-start" }}>{t("addBtn")}</button>
      </form>

      <div className="card"><table><thead><tr><th>{t("latin")}</th><th>{t("nameSk")}</th><th>{t("nameEn")}</th><th /></tr></thead>
        <tbody>{approved.map((p) => <tr key={p.id}><td><i>{p.latin}</i></td><td>{p.nameSk}</td><td>{p.nameEn}</td><td><Link href={`/admin/plants/${p.id}`}>{t("edit")}</Link></td></tr>)}</tbody></table></div>
    </main>
  );
}
