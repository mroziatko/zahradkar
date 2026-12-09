import Link from "next/link";
import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { listAll } from "@/lib/tasks/tasks";
import { AdminRow, NewTask } from "../../tasks/Forms";

// Admin: create, assign and delete recurring tasks (ADR-0029).
export default async function Page() {
  await requireAdmin();
  const t = await getTranslations("tasks");
  const [rows, people] = await Promise.all([listAll(), db.select({ id: users.id, email: users.email }).from(users).orderBy(asc(users.email))]);
  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("manageTitle")}</h1>
        <Link href="/tasks">{t("title")}</Link>
      </div>
      <NewTask />
      <div className="stack" data-testid="all-tasks">
        {rows.map((r) => (
          <article key={r.id} data-testid="task" className="card stack" style={{ gap: 6 }}>
            <strong>{r.title}</strong>
            <span className="muted" style={{ fontSize: 13 }}>{t(`recurrences.${r.recurrence}`)} · {r.assignee ?? t("unassigned")}{r.done ? ` · ${t("done")}` : ""}</span>
            <AdminRow id={r.id} assigneeId={r.assigneeId} people={people} />
          </article>
        ))}
      </div>
    </main>
  );
}
