import { auth } from "@/auth";
import { neighbourOverview, setNeighbour, setThreshold } from "@/lib/beds/neighbours";

async function isAdmin() {
  return (await auth())?.user.role === "admin";
}

// GET → threshold, active beds and neighbour pairs (admin).
export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  return Response.json(await neighbourOverview());
}

// PUT { threshold } sets the garden setting; POST { a, b, neighbour } adds or removes a pair by hand (admin).
export async function PUT(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  return (await setThreshold(b?.threshold)) ? Response.json({ ok: true }) : Response.json({ error: "threshold must be 0-20 m" }, { status: 400 });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (typeof b?.a !== "string" || typeof b?.b !== "string" || typeof b?.neighbour !== "boolean") return Response.json({ error: "a, b and neighbour required" }, { status: 400 });
  return (await setNeighbour(b.a, b.b, b.neighbour)) ? Response.json({ ok: true }) : Response.json({ error: "unknown beds" }, { status: 404 });
}
