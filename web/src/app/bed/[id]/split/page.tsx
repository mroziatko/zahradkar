import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { editableBed, sectionsOf } from "@/lib/beds/sections";
import SplitEditor from "./SplitEditor";

export default async function SplitPage({ params }: PageProps<"/bed/[id]/split">) {
  const user = await requireUser();
  const bed = await editableBed(user.id!, user.role === "admin", (await params).id);
  if (!bed) notFound();
  return <SplitEditor bed={{ id: bed.id, number: bed.number, shape: bed.shape }} initial={await sectionsOf(bed)} />;
}
