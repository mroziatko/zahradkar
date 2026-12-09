"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

// One helper for every board form: send JSON, refresh the server page on success.
function useSend() {
  const router = useRouter();
  const [error, setError] = useState(false);
  async function send(url: string, method: string, body: unknown, form?: HTMLFormElement) {
    setError(false);
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return setError(true);
    form?.reset();
    router.refresh();
  }
  return { send, error };
}

export function DisplayNameForm() {
  const t = useTranslations("board");
  const { send, error } = useSend();
  return (
    <form className="card stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void send("/api/display-name", "PUT", { displayName: new FormData(e.currentTarget).get("displayName") }); }}>
      <strong>{t("nameTitle")}</strong>
      <span className="muted" style={{ fontSize: 13 }}>{t("nameHelp")}</span>
      <input className="input" name="displayName" required maxLength={40} placeholder={t("nameLabel")} aria-label={t("nameLabel")} />
      <button className="btn primary">{t("nameSave")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}

export function NewPost() {
  const t = useTranslations("board");
  const { send, error } = useSend();
  return (
    <form className="card stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void send("/api/board", "POST", { category: f.get("category"), title: f.get("title"), body: f.get("body") }, e.currentTarget); }}>
      <strong>{t("new")}</strong>
      <select className="input" name="category" aria-label={t("category")} defaultValue="community">
        {["operations", "community", "exchange"].map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
      </select>
      <input className="input" name="title" required maxLength={120} placeholder={t("postTitle")} aria-label={t("postTitle")} />
      <textarea className="input" name="body" maxLength={2000} rows={3} placeholder={t("postBody")} aria-label={t("postBody")} style={{ height: "auto", padding: 14 }} />
      <button className="btn primary">{t("publish")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}

export function CommentForm({ id }: { id: string }) {
  const t = useTranslations("board");
  const { send, error } = useSend();
  return (
    <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void send(`/api/board/${id}/comments`, "POST", { body: new FormData(e.currentTarget).get("body") }, e.currentTarget); }}>
      <input className="input" name="body" required maxLength={1000} placeholder={t("comment")} aria-label={t("comment")} style={{ flex: 1 }} />
      <button className="btn">{t("send")}</button>
      {error && <p role="alert" className="muted">{t("error")}</p>}
    </form>
  );
}

export function PinButton({ id, pinned }: { id: string; pinned: boolean }) {
  const t = useTranslations("board");
  const { send } = useSend();
  return <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => void send(`/api/board/${id}/pin`, "PUT", { pinned: !pinned })}>{pinned ? t("unpin") : t("pin")}</button>;
}
