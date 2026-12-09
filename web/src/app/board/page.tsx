import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { boardPosts, displayNameOf } from "@/lib/board/board";
import { CATEGORIES, isCategory } from "@/lib/board/parse";
import { DisplayNameForm, NewPost, CommentForm, PinButton } from "./Forms";

const tint: Record<string, [string, string]> = { operations: ["#E2ECF5", "#24507A"], community: ["#E3EEDF", "#245632"], exchange: ["#EFE7D8", "#5E4520"] };

// Board: posts by category, pinned first, comments. Authors by display name (ADR-0007, ADR-0027).
export default async function Page({ searchParams }: PageProps<"/board">) {
  const user = await requireUser();
  const q = await searchParams;
  const t = await getTranslations("board");
  const fmt = await getFormatter();
  const category = isCategory(q.category) ? q.category : undefined;
  const [list, name] = await Promise.all([boardPosts(category), displayNameOf(user.id!)]);
  const chip = (active: boolean) => ({ display: "inline-flex", alignItems: "center", height: 34, padding: "0 14px", borderRadius: 999, fontSize: 13, textDecoration: "none", border: "1px solid var(--line)", background: active ? "var(--ink)" : "var(--surface)", color: active ? "#fff" : "var(--ink)" });
  const badge = { fontSize: 12, fontWeight: 600, padding: "4px 8px", borderRadius: 6 };

  return (
    <main className="page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/pests" data-testid="pests-link">{t("pests")}</Link>
      </div>
      {name ? <NewPost /> : <DisplayNameForm />}
      <nav className="row" style={{ gap: 8 }} aria-label={t("filters")}>
        <Link style={chip(!category)} href="/board">{t("all")}</Link>
        {CATEGORIES.map((c) => <Link key={c} style={chip(category === c)} href={`/board?category=${c}`}>{t(`categories.${c}`)}</Link>)}
      </nav>
      {!list.length && <p className="muted">{t("empty")}</p>}
      <div data-testid="posts" className="stack">
        {list.map((p) => (
          <article key={p.id} data-testid="post" className="card stack" style={{ gap: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              {p.pinned && <span style={{ ...badge, background: "#1B2620", color: "#fff" }}>{t("pinned")}</span>}
              <span style={{ ...badge, background: tint[p.category][0], color: tint[p.category][1] }}>{t(`categories.${p.category}`)}</span>
              <span className="muted" style={{ fontSize: 13 }} data-testid="post-author">{p.author ?? t("former")} · {fmt.dateTime(p.createdAt, { dateStyle: "medium" })}</span>
            </div>
            <h2 style={{ fontSize: 22 }}>{p.title}</h2>
            {p.body && <p style={{ margin: 0, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{p.body}</p>}
            {user.role === "admin" && <PinButton id={p.id} pinned={p.pinned} />}
            <div className="stack" style={{ gap: 6 }} aria-label={t("comments")}>
              {p.comments.map((c) => (
                <div key={c.id} data-testid="comment" style={{ fontSize: 14, borderTop: "1px solid var(--line)", paddingTop: 6 }}>
                  <span className="muted" style={{ fontSize: 12 }}>{c.author ?? t("former")} · {fmt.dateTime(c.createdAt, { dateStyle: "medium" })}</span>
                  <div style={{ whiteSpace: "pre-wrap" }}>{c.body}</div>
                </div>
              ))}
            </div>
            {name && <CommentForm id={p.id} />}
          </article>
        ))}
      </div>
    </main>
  );
}
