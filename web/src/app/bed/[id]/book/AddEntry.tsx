"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

type Opt = { id: string; label: string };

export default function AddEntry({ bedId, sections, plans }: { bedId: string; sections: Opt[]; plans: Opt[] }) {
  const t = useTranslations("book");
  const router = useRouter();
  const [type, setType] = useState("care");
  const [error, setError] = useState(false);

  async function submit(form: HTMLFormElement) {
    const f = new FormData(form);
    setError(false);
    let fileId = "";
    const photo = f.get("photo");
    if (photo instanceof File && photo.size) {
      const up = new FormData();
      up.append("file", photo);
      const res = await fetch("/api/files", { method: "POST", body: up });
      if (!res.ok) return setError(true);
      fileId = (await res.json()).id;
    }
    const res = await fetch(`/api/beds/${bedId}/field-book`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ type, title: f.get("title"), note: f.get("note"), sectionId: f.get("sectionId"), plantingId: type === "planting" ? f.get("plantingId") : "", fileId, report: type === "pests" && f.get("report") === "on" }),
    });
    if (!res.ok) return setError(true);
    form.reset();
    router.refresh();
  }

  return (
    <form className="card stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void submit(e.currentTarget); }}>
      <strong>{t("add")}</strong>
      <select className="input" aria-label={t("type")} value={type} onChange={(e) => setType(e.target.value)}>
        {["planting", "care", "harvest", "pests"].map((k) => <option key={k} value={k}>{t(`types.${k}`)}</option>)}
      </select>
      <input className="input" name="title" required maxLength={120} placeholder={t("title")} aria-label={t("title")} />
      <textarea className="input" name="note" maxLength={1000} rows={3} placeholder={t("note")} aria-label={t("note")} style={{ height: "auto", padding: 14 }} />
      {sections.length > 1 && (
        <select className="input" name="sectionId" aria-label={t("section")} defaultValue="">
          <option value="">{t("wholeBed")}</option>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      )}
      {type === "planting" && plans.length > 0 && (
        <select className="input" name="plantingId" aria-label={t("confirms")} defaultValue="">
          <option value="">{t("confirmsNone")}</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      )}
      {type === "pests" && <label className="row" style={{ gap: 8 }}><input type="checkbox" name="report" /> {t("reportToGarden")}</label>}
      <input className="input" type="file" name="photo" accept="image/jpeg,image/png,image/webp" aria-label={t("photo")} style={{ paddingTop: 10 }} />
      <button className="btn primary">{t("save")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}
