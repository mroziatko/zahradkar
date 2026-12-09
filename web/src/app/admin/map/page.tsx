import { requireAdmin } from "@/lib/session";
import { getMapRow } from "@/lib/map/store";
import MapEditor from "./MapEditor";

export default async function MapPage() {
  await requireAdmin();
  const row = await getMapRow();
  return <MapEditor initial={row.draft} updatedAt={row.updatedAt.toISOString()} />;
}
