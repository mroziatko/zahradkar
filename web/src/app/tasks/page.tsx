import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { listForUser } from "@/lib/tasks/tasks";
import { TaskButtons } from "./Forms";

type Row = Awaited<ReturnType<typeof listForUser>>["mine"][number];

// Tasks: "Mine" and "Open" lists for gardeners; the admin manages on /admin/tasks (ADR-0029).
export default async function Page() {
  const user = await requireUser();
  const t = await getTranslations("tasks");
  const { mine, open } = await listForUser(user.id!);
  const list = (rows: Row[], isMine: boolean, id: string, empty: string) => (
    <section className="stack" data-testid={id} aria-label={t(id)}>
      <h2 style={{ fontSize: 20 }}>{t(id)}</h2>
      {!rows.length && <p className="muted">{empty}</p>}
      {rows.map((r) => (
        <article key={r.id} data-testid="task" className="card stack" style={{ gap: 6, opacity: r.done ? 0.6 : 1 }}>
          <strong>{r.title}</strong>
          <span className="muted" style={{ fontSize: 13 }}>{t(`recurrences.${r.recurrence}`)}{r.done ? ` · ${t("done")}` : ""}</span>
          {r.note && <span>{r.note}</span>}
          <TaskButtons id={r.id} mine={isMine} done={r.done} />
        </article>
      ))}
    </section>
  );
  return (
    <main className="page">
      <h1>{t("title")}</h1>
      {user.role === "admin" && <a href="/admin/tasks">{t("manage")}</a>}
      {list(mine, true, "mine", t("noneMine"))}
      {list(open, false, "open", t("noneOpen"))}
    </main>
  );
}
