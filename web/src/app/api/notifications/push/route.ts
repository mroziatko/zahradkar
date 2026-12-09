import { auth } from "@/auth";
import { addSubscription, removeSubscription } from "@/lib/notify/store";

// POST { endpoint, keys: { p256dh, auth } } stores this browser's Web Push subscription; DELETE { endpoint } removes it.
export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (!(await addSubscription(user.id, { endpoint: b?.endpoint, p256dh: b?.keys?.p256dh, auth: b?.keys?.auth }))) return Response.json({ error: "invalid subscription" }, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (typeof b?.endpoint !== "string") return Response.json({ error: "endpoint required" }, { status: 400 });
  await removeSubscription(user.id, b.endpoint);
  return Response.json({ ok: true });
}
