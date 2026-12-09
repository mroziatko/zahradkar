import { auth } from "@/auth";
import { isRelation, parsePlant } from "@/lib/plants/parse";
import { addPlant, approvePlant, deletePlant, listCompanions, listPlants, removeCompanion, setCompanion, updatePlant } from "@/lib/plants/store";

// GET → approved plants and companion pairs (any signed-in user).
export async function GET() {
  if (!(await auth())?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const approved = (await listPlants("approved")).map(({ id, latin, nameSk, nameEn, sowMonths, plantMonths, status }) => ({ id, latin, nameSk, nameEn, sowMonths, plantMonths, status }));
  return Response.json({ plants: approved, companions: await listCompanions() });
}

// POST form fields, `action` = propose | create | update | approve | delete | companion | uncompanion; redirects to `next`.
// Admin-only except `propose`. The session cookie is SameSite=Lax, so cross-site form posts carry no session.
export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const f = await request.formData();
  const action = String(f.get("action"));
  if (action !== "propose" && user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });

  const id = String(f.get("id") ?? "");
  const other = String(f.get("other") ?? "");
  const input = parsePlant(f);
  let ok = true;
  switch (action) {
    case "propose": ok = !!input && (await addPlant(input, "proposed", user.id!)); break;
    case "create": ok = !!input && (await addPlant(input, "approved", user.id!)); break;
    case "update": ok = !!input && (await updatePlant(id, input)); break;
    case "approve": await approvePlant(id); break;
    case "delete": await deletePlant(id); break;
    case "companion": { const r = f.get("relation"); ok = isRelation(r) && (await setCompanion(id, other, r)); break; }
    case "uncompanion": await removeCompanion(id, other); break;
    default: return Response.json({ error: "unknown action" }, { status: 400 });
  }
  const next = String(f.get("next") ?? "");
  // Only local paths, so the redirect can't leave the site.
  const local = /^\/(admin\/)?plants[\w/-]*$/.test(next);
  if (!ok && !local) return Response.json({ error: "invalid or duplicate" }, { status: 400 });
  return new Response(null, { status: 303, headers: { location: local ? next + (ok ? "" : "?err=1") : "/plants" } });
}
