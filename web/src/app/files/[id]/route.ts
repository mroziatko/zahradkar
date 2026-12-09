import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { files, users } from "@/db/schema";
import { editableBed } from "@/lib/beds/sections";
import { bedOfFile } from "@/lib/beds/field-book";
import { isReportFile } from "@/lib/pests/pests";
import { getObject } from "@/lib/storage";

async function uploadedByAdmin(userId: string | null) {
  if (!userId) return false;
  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId));
  return u?.role === "admin";
}

// A photo of a pest report is readable by any signed-in user (ADR-0028); a photo in a field book needs the bed's gardener or the admin; one a gardener uploaded and did not attach yet only that gardener or the admin; files the admin uploaded (map underlay) are readable by any signed-in user (ADR-0021).
export async function GET(_request: Request, ctx: RouteContext<"/files/[id]">) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const file = await db.query.files.findFirst({ where: eq(files.id, id) });
  if (!file) return new Response("Not found", { status: 404 });

  const bedId = await bedOfFile(id);
  const isAdmin = session.user.role === "admin";
  const allowed = (await isReportFile(id)) || (bedId ? await editableBed(session.user.id!, isAdmin, bedId) : isAdmin || file.uploadedBy === session.user.id || (await uploadedByAdmin(file.uploadedBy)));
  if (!allowed) return new Response("Not found", { status: 404 });

  const object = await getObject(file.key);
  return new Response(object.body, {
    headers: {
      "content-type": file.contentType,
      "content-length": String(file.size),
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
