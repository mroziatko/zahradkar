import { eq } from "drizzle-orm";
import { db } from "@/db";
import { files, users, verificationTokens, waitlist } from "@/db/schema";
import { deleteObject } from "@/lib/storage";

/**
 * Deletes an account (ADR-0032, ADR-0007): the user's photos go from S3 and the database, the user row goes and
 * foreign keys null out authorship, so field-book entries, board posts and pest reports stay as "former gardener".
 * Admins are refused (demote first), so the garden never loses its last admin and the admin's map files stay.
 */
export async function deleteAccount(userId: string) {
  const [u] = await db.select({ email: users.email, role: users.role }).from(users).where(eq(users.id, userId));
  if (!u || u.role === "admin") return false;
  const mine = await db.select({ id: files.id, key: files.key }).from(files).where(eq(files.uploadedBy, userId));
  // Objects first: a failure leaves the account intact so the deletion can be retried; deleting an object twice is harmless.
  for (const f of mine) await deleteObject(f.key);
  await db.transaction(async (tx) => {
    await tx.delete(files).where(eq(files.uploadedBy, userId)); // field entries and pest reports keep their text, file_id becomes null
    await tx.delete(verificationTokens).where(eq(verificationTokens.identifier, u.email));
    await tx.delete(waitlist).where(eq(waitlist.email, u.email));
    await tx.delete(users).where(eq(users.id, userId));
  });
  return true;
}
