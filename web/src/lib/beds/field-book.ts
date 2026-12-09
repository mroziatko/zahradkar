import { and, desc, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { bedGardeners, fieldEntries, files, users } from "@/db/schema";
import { reportPest } from "@/lib/notify/notify";
import { confirmPlanting } from "./plantings";
import type { EntryType, parseEntry } from "./field-book-parse.ts";

/** Entries of a bed, newest first. `author` is a name only while that person still tends the bed; else null = "former gardener" (ADR-0007, ADR-0021). */
export async function entriesOf(bedId: string, filter: { type?: EntryType; sectionId?: string } = {}) {
  const where: SQL[] = [eq(fieldEntries.bedId, bedId)];
  if (filter.type) where.push(eq(fieldEntries.type, filter.type));
  if (filter.sectionId) where.push(eq(fieldEntries.sectionId, filter.sectionId));
  const rows = await db.select({
    id: fieldEntries.id, type: fieldEntries.type, title: fieldEntries.title, note: fieldEntries.note, sectionId: fieldEntries.sectionId,
    fileId: fieldEntries.fileId, createdAt: fieldEntries.createdAt, tends: bedGardeners.userId, displayName: users.displayName, name: users.name,
  }).from(fieldEntries).leftJoin(users, eq(users.id, fieldEntries.authorId))
    .leftJoin(bedGardeners, and(eq(bedGardeners.bedId, fieldEntries.bedId), eq(bedGardeners.userId, fieldEntries.authorId)))
    .where(and(...where)).orderBy(desc(fieldEntries.createdAt)).limit(200); // shortcut: newest 200, add "older" paging when a bed needs it
  return rows.map(({ tends, displayName, name, ...e }) => ({ ...e, author: tends ? displayName ?? name ?? "" : null }));
}

/** False when the photo is not the author's own unused upload or the plan can't be confirmed (nothing is saved then). */
export async function addEntry(bedId: string, userId: string, e: NonNullable<ReturnType<typeof parseEntry>>, year: number) {
  if (e.fileId) {
    const [f] = await db.select({ by: files.uploadedBy }).from(files).where(eq(files.id, e.fileId));
    const [used] = await db.select({ id: fieldEntries.id }).from(fieldEntries).where(eq(fieldEntries.fileId, e.fileId));
    if (f?.by !== userId || used) return false;
  }
  // one transaction: a failed insert (photo used in parallel, unique file_id) must not leave the plan planted
  const saved = await db.transaction(async (tx) => {
    if (e.plantingId && !(await confirmPlanting(bedId, e.plantingId, year, tx))) return false;
    await tx.insert(fieldEntries).values({ bedId, authorId: userId, type: e.type, title: e.title, note: e.note, sectionId: e.sectionId, fileId: e.fileId });
    return true;
  }).catch(() => false);
  // a pest entry alerts gardeners within their radius (ADR-0024); a failed alert never undoes the entry
  if (saved && e.type === "pests") await reportPest(bedId, userId).catch((err) => console.error("pest notification failed", err));
  return saved;
}

/** The bed a stored photo belongs to; null for files outside the field book. */
export async function bedOfFile(fileId: string) {
  const [r] = await db.select({ bedId: fieldEntries.bedId }).from(fieldEntries).where(eq(fieldEntries.fileId, fileId));
  return r?.bedId ?? null;
}
