import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { beds, fieldEntries, files, pestConfirmations, pestReports } from "@/db/schema";
import { shapeDistance } from "@/lib/map/geometry";
import type { Shape } from "@/lib/map/types";
import { alertPest } from "@/lib/notify/notify";
import type { ParsedReport } from "./parse.ts";

/** Newest 200 reports, open ones first. The reporter is never named (ADR-0007, ADR-0028); `mine` only tells the viewer they may resolve. */
export async function listReports(userId: string) {
  const rows = await db.select({
    id: pestReports.id, scope: pestReports.scope, bedNumber: beds.number, x: pestReports.x, y: pestReports.y, title: pestReports.title, note: pestReports.note,
    fileId: pestReports.fileId, createdAt: pestReports.createdAt, resolvedAt: pestReports.resolvedAt, authorId: pestReports.authorId,
  }).from(pestReports).leftJoin(beds, eq(beds.id, pestReports.bedId))
    .orderBy(sql`${pestReports.resolvedAt} is not null`, desc(pestReports.createdAt)).limit(200); // shortcut: newest 200, add paging when the list grows
  const conf = rows.length ? await db.select().from(pestConfirmations).where(inArray(pestConfirmations.reportId, rows.map((r) => r.id))) : [];
  return rows.map(({ authorId, ...r }) => ({
    ...r, resolved: !!r.resolvedAt, mine: authorId === userId,
    confirmations: conf.filter((c) => c.reportId === r.id).length, confirmedByMe: conf.some((c) => c.reportId === r.id && c.userId === userId),
  }));
}

export const activeBeds = () => db.select({ id: beds.id, number: beds.number }).from(beds).where(eq(beds.active, true)).then((r) => r.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })));

/** True when the photo is the user's own upload that no field entry or report uses yet. */
export async function freeOwnFile(userId: string, fileId: string) {
  const [f] = await db.select({ by: files.uploadedBy }).from(files).where(eq(files.id, fileId));
  const [e] = await db.select({ id: fieldEntries.id }).from(fieldEntries).where(eq(fieldEntries.fileId, fileId));
  const [r] = await db.select({ id: pestReports.id }).from(pestReports).where(eq(pestReports.fileId, fileId));
  return f?.by === userId && !e && !r;
}

/** Photos of pest reports may be read by every signed-in user (ADR-0028). */
export async function isReportFile(fileId: string) {
  const [r] = await db.select({ id: pestReports.id }).from(pestReports).where(eq(pestReports.fileId, fileId));
  return !!r;
}

/**
 * Saves a report and alerts by its scope (bed or point: gardeners within their radius, garden: everyone).
 * `fromEntry`: published from a pest field-book entry, which already alerted (ADR-0024) and already checked and holds the photo.
 * "invalid" for an unknown bed or a photo that is not the author's own unused upload.
 */
export async function createReport(userId: string, r: ParsedReport, fromEntry = false) {
  const [bed] = r.bedId ? await db.select({ number: beds.number, shape: beds.shape }).from(beds).where(and(eq(beds.id, r.bedId), eq(beds.active, true))) : [];
  if (r.scope === "bed" && !bed) return "invalid" as const;
  if (r.fileId && !fromEntry && !(await freeOwnFile(userId, r.fileId))) return "invalid" as const;
  const saved = await db.insert(pestReports).values({ authorId: userId, ...r }).onConflictDoNothing().returning({ id: pestReports.id });
  if (!saved.length) return "invalid" as const;
  if (!fromEntry) await alertFor(userId, r, bed).catch((e) => console.error("pest notification failed", e));
  return "ok" as const;
}

async function alertFor(userId: string, r: ParsedReport, bed?: { number: string; shape: Shape }) {
  if (r.scope === "garden") return alertPest(null, userId, { title: r.title });
  if (r.scope === "bed") return alertPest(bed!.shape, userId, { bed: bed!.number, title: r.title });
  const at = { x: r.x!, y: r.y! };
  const all = await db.select({ number: beds.number, shape: beds.shape }).from(beds).where(eq(beds.active, true));
  const here = { kind: "circle" as const, center: at, r: 0 };
  const nearest = all.map((b) => ({ n: b.number, d: shapeDistance(here, b.shape) })).sort((a, b) => a.d - b.d)[0];
  return alertPest(here, userId, { bed: nearest?.n, title: r.title });
}

/** "ok" (also when already confirmed), "not-found", or "refused" for your own report or a resolved one. */
export async function confirmReport(userId: string, id: string) {
  const [r] = await db.select({ author: pestReports.authorId, resolvedAt: pestReports.resolvedAt }).from(pestReports).where(eq(pestReports.id, id));
  if (!r) return "not-found" as const;
  if (r.author === userId || r.resolvedAt) return "refused" as const;
  await db.insert(pestConfirmations).values({ reportId: id, userId }).onConflictDoNothing();
  return "ok" as const;
}

/** The reporter or an admin closes the report. "forbidden" for anyone else. */
export async function resolveReport(userId: string, isAdmin: boolean, id: string) {
  const [r] = await db.select({ author: pestReports.authorId }).from(pestReports).where(eq(pestReports.id, id));
  if (!r) return "not-found" as const;
  if (!isAdmin && r.author !== userId) return "forbidden" as const;
  await db.update(pestReports).set({ resolvedAt: new Date() }).where(and(eq(pestReports.id, id), sql`${pestReports.resolvedAt} is null`));
  return "ok" as const;
}
