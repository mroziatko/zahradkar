import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { files } from "@/db/schema";
import { getObject } from "@/lib/storage";

// shortcut: any signed-in gardener can read any file; field-book photos (#11) need a per-bed check.
export async function GET(_request: Request, ctx: RouteContext<"/files/[id]">) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const file = await db.query.files.findFirst({ where: eq(files.id, id) });
  if (!file) return new Response("Not found", { status: 404 });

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
