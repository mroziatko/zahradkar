import { auth } from "@/auth";
import { db } from "@/db";
import { files } from "@/db/schema";
import { putObject } from "@/lib/storage";
import { detectImageType, MAX_UPLOAD_BYTES } from "@/lib/upload";

// POST multipart/form-data with field "file" → { id, url }. Any signed-in user may upload images.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "too_large" }, { status: 413 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "too_large" }, { status: 413 });

  const bytes = await file.arrayBuffer();
  const type = detectImageType(new Uint8Array(bytes));
  if (!type) return Response.json({ error: "unsupported_type" }, { status: 415 });

  const id = crypto.randomUUID();
  const key = `files/${id}`;
  await putObject(key, bytes, type);
  await db.insert(files).values({ id, key, contentType: type, size: file.size, uploadedBy: session.user.id });
  return Response.json({ id, url: `/files/${id}` }, { status: 201 });
}
