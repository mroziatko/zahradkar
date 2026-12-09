import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { taskCompletions, tasks, users } from "@/db/schema";
import { periodKey } from "./period.ts";

// Gardeners see only their own and unassigned tasks, never who holds the others (ADR-0007, ADR-0029).
// shortcut: periods are computed in UTC, make the garden time zone configurable when a deployment is far from UTC.
const now = () => new Date();

async function withDone<T extends { id: string; recurrence: Parameters<typeof periodKey>[0] }>(rows: T[]) {
  if (!rows.length) return [];
  const done = await db.select({ taskId: taskCompletions.taskId, period: taskCompletions.period }).from(taskCompletions)
    .where(inArray(taskCompletions.taskId, rows.map((r) => r.id)));
  const keys = new Set(done.map((d) => `${d.taskId}|${d.period}`));
  return rows.map((r) => ({ ...r, done: keys.has(`${r.id}|${periodKey(r.recurrence, now())}`) }));
}

export async function listForUser(userId: string) {
  const rows = await db.select({ id: tasks.id, title: tasks.title, note: tasks.note, recurrence: tasks.recurrence, assigneeId: tasks.assigneeId })
    .from(tasks).where(or(eq(tasks.assigneeId, userId), isNull(tasks.assigneeId))).orderBy(asc(tasks.title));
  const all = await withDone(rows);
  return { mine: all.filter((t) => t.assigneeId === userId), open: all.filter((t) => t.assigneeId === null) };
}

/** Admin view: everything, with the assignee's name or e-mail. */
export async function listAll() {
  const rows = await db.select({ id: tasks.id, title: tasks.title, note: tasks.note, recurrence: tasks.recurrence, assigneeId: tasks.assigneeId, assignee: users.email })
    .from(tasks).leftJoin(users, eq(users.id, tasks.assigneeId)).orderBy(asc(tasks.title));
  return withDone(rows);
}

export async function createTask(t: { title: string; note: string; recurrence: "daily" | "weekly" | "monthly" | "seasonal" }) {
  await db.insert(tasks).values(t);
}

export const deleteTask = async (id: string) => (await db.delete(tasks).where(eq(tasks.id, id)).returning({ id: tasks.id })).length > 0;

/** "Assign" by admin: userId or null. Returns false when the task or user does not exist. */
export async function assignTask(id: string, userId: string | null) {
  if (userId && !(await db.select({ id: users.id }).from(users).where(eq(users.id, userId))).length) return false;
  return (await db.update(tasks).set({ assigneeId: userId }).where(eq(tasks.id, id)).returning({ id: tasks.id })).length > 0;
}

/** Claim an unassigned task, or release your own. "conflict" = somebody holds it. */
export async function claimTask(id: string, userId: string): Promise<"ok" | "missing" | "conflict"> {
  const r = await db.update(tasks).set({ assigneeId: userId }).where(and(eq(tasks.id, id), isNull(tasks.assigneeId))).returning({ id: tasks.id });
  if (r.length) return "ok";
  return (await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id))).length ? "conflict" : "missing";
}

export async function releaseTask(id: string, userId: string) {
  return (await db.update(tasks).set({ assigneeId: null }).where(and(eq(tasks.id, id), eq(tasks.assigneeId, userId))).returning({ id: tasks.id })).length > 0;
}

/** Complete this occurrence. Allowed for the assignee, or anyone when unassigned. */
export async function completeTask(id: string, userId: string): Promise<"ok" | "missing" | "forbidden" | "done"> {
  const [t] = await db.select().from(tasks).where(eq(tasks.id, id));
  if (!t) return "missing";
  if (t.assigneeId && t.assigneeId !== userId) return "forbidden";
  const r = await db.insert(taskCompletions).values({ taskId: id, period: periodKey(t.recurrence, now()), userId }).onConflictDoNothing().returning({ p: taskCompletions.period });
  return r.length ? "ok" : "done";
}
