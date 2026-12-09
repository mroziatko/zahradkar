import { getTranslations } from "next-intl/server";

type P = { latin?: string; nameSk?: string; nameEn?: string; sowMonths?: number[]; plantMonths?: number[] };
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export async function PlantFields({ p = {} }: { p?: P }) {
  const t = await getTranslations("plants");
  return (
    <>
      <div className="row">
        <div className="stack" style={{ flex: "1 1 200px", gap: 4 }}><label>{t("latin")}<input name="latin" required defaultValue={p.latin} className="input" /></label></div>
        <div className="stack" style={{ flex: "1 1 200px", gap: 4 }}><label>{t("nameSk")}<input name="nameSk" defaultValue={p.nameSk} className="input" /></label></div>
        <div className="stack" style={{ flex: "1 1 200px", gap: 4 }}><label>{t("nameEn")}<input name="nameEn" defaultValue={p.nameEn} className="input" /></label></div>
      </div>
      {(["sow", "plant"] as const).map((k) => (
        <fieldset key={k} className="row" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
          <legend style={{ fontSize: 14, fontWeight: 600 }}>{t(k === "sow" ? "sowMonths" : "plantMonths")}</legend>
          {MONTHS.map((m) => (
            <label key={m} style={{ fontWeight: 400 }}><input type="checkbox" name={k} value={m} defaultChecked={(k === "sow" ? p.sowMonths : p.plantMonths)?.includes(m)} /> {m}</label>
          ))}
        </fieldset>
      ))}
    </>
  );
}
