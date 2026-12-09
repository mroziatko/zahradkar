import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { postComments, posts, users } from "@/db/schema";
import type { Category } from "./parse.ts";

// The board is the one place authors are named, by self-chosen display name (ADR-0007, ADR-0027). null = "former gardener".

/** Posts, pinned first then newest, with their comments. Capped like the field book. */
export async function boardPosts(category?: Category) {
  const rows = await db.select({
    id: posts.id, category: posts.category, title: posts.title, body: posts.body, pinned: posts.pinned, createdAt: posts.createdAt,
    author: users.displayName,
  }).from(posts).leftJoin(users, eq(users.id, posts.authorId))
    .where(category ? eq(posts.category, category) : undefined)
    .orderBy(desc(posts.pinned), desc(posts.createdAt)).limit(100); // shortcut: newest 100, add paging when the board grows
  const ids = rows.map((r) => r.id);
  const comments = ids.length ? await db.select({
    id: postComments.id, postId: postComments.postId, body: postComments.body, createdAt: postComments.createdAt, author: users.displayName,
  }).from(postComments).leftJoin(users, eq(users.id, postComments.authorId)).where(inArray(postComments.postId, ids)).orderBy(asc(postComments.createdAt)) : [];
  return rows.map((p) => ({ ...p, comments: comments.filter((c) => c.postId === p.id) }));
}

export async function displayNameOf(userId: string) {
  const [u] = await db.select({ n: users.displayName }).from(users).where(eq(users.id, userId));
  return u?.n ?? null;
}

export const setDisplayName = (userId: string, displayName: string) => db.update(users).set({ displayName }).where(eq(users.id, userId));

export async function addPost(userId: string, p: { category: Category; title: string; body: string }) {
  await db.insert(posts).values({ authorId: userId, ...p });
}

/** False when the post does not exist. */
export async function addComment(userId: string, postId: string, body: string) {
  const [p] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, postId));
  if (!p) return false;
  await db.insert(postComments).values({ postId, authorId: userId, body });
  return true;
}

export async function setPinned(postId: string, pinned: boolean) {
  return (await db.update(posts).set({ pinned }).where(eq(posts.id, postId)).returning({ id: posts.id })).length > 0;
}
