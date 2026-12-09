import { auth } from "@/auth";
import { publish } from "@/lib/map/store";

// POST → publishes the draft (admin).
export async function POST() {
  const session = await auth();
  if (session?.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  try {
    const result = await publish();
    return Response.json({ publishedAt: result.publishedAt.toISOString(), beds: result.beds });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
