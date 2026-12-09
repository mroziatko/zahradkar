"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

function useSend() {
  const router = useRouter();
  const [error, setError] = useState(false);
  async function send(url: string, method: string, body?: unknown, form?: HTMLFormElement) {
    setError(false);
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) return setError(true);
    form?.reset();
    router.refresh();
  }
  return { send, error };
}

/** Gardener buttons: complete, and claim (open task) or release (own task). */
export function TaskButtons({ id, mine, done }: { id: string; mine: boolean; done: boolean }) {
  const t = useTranslations("tasks");
  const { send, error } = useSend();
  return (
    <div className="row" style={{ gap: 8 }}>
      {!done && <button className="btn primary" onClick={() => void send(`/api/tasks/${id}/complete`, "POST")}>{t("complete")}</button>}
      {mine
        ? <button className="btn" onClick={() => void send(`/api/tasks/${id}/claim`, "DELETE")}>{t("release")}</button>
        : <button className="btn" onClick={() => void send(`/api/tasks/${id}/claim`, "POST")}>{t("claim")}</button>}
      {error && <span role="alert" className="muted">{t("error")}</span>}
    </div>
  );
}

export function NewTask() {
  const t = useTranslations("tasks");
  const { send, error } = useSend();
  return (
    <form className="card stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void send("/api/tasks", "POST", { title: f.get("title"), note: f.get("note"), recurrence: f.get("recurrence") }, e.currentTarget); }}>
      <strong>{t("new")}</strong>
      <input className="input" name="title" required maxLength={120} placeholder={t("taskTitle")} aria-label={t("taskTitle")} />
      <input className="input" name="note" maxLength={500} placeholder={t("note")} aria-label={t("note")} />
      <select className="input" name="recurrence" aria-label={t("recurrence")} defaultValue="weekly">
        {["daily", "weekly", "monthly", "seasonal"].map((r) => <option key={r} value={r}>{t(`recurrences.${r}`)}</option>)}
      </select>
      <button className="btn primary">{t("create")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}

export function AdminRow({ id, assigneeId, people }: { id: string; assigneeId: string | null; people: { id: string; email: string }[] }) {
  const t = useTranslations("tasks");
  const { send, error } = useSend();
  return (
    <div className="row" style={{ gap: 8 }}>
      <select className="input" aria-label={t("assignee")} defaultValue={assigneeId ?? ""} onChange={(e) => void send(`/api/tasks/${id}`, "PUT", { assigneeId: e.target.value || null })}>
        <option value="">{t("unassigned")}</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.email}</option>)}
      </select>
      <button className="btn" onClick={() => void send(`/api/tasks/${id}`, "DELETE")}>{t("delete")}</button>
      {error && <span role="alert" className="muted">{t("error")}</span>}
    </div>
  );
}
