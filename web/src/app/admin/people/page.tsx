import Link from "next/link";
import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { deleteAccount } from "@/lib/account";
import { assign, assignmentOverview, unassign } from "@/lib/beds/assignments";

const ROLES = ["gardener", "admin"] as const;
const isRole = (v: unknown): v is (typeof ROLES)[number] => ROLES.includes(v as never);

async function addPerson(formData: FormData) {
  "use server";
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isRole(role)) return;
  await db.insert(users).values({ email, role }).onConflictDoNothing();
  revalidatePath("/admin/people");
}

async function changeRole(formData: FormData) {
  "use server";
  const me = await requireAdmin();
  const id = String(formData.get("id"));
  const role = formData.get("role");
  // Admins can't change their own role, so the garden never loses its last admin by accident.
  if (id === me.id || !isRole(role)) return;
  await db.update(users).set({ role }).where(eq(users.id, id));
  revalidatePath("/admin/people");
}

async function assignBed(formData: FormData) {
  "use server";
  await requireAdmin();
  await assign(String(formData.get("bedId")), String(formData.get("userId")));
  revalidatePath("/admin/people");
}

async function removeBed(formData: FormData) {
  "use server";
  await requireAdmin();
  await unassign(String(formData.get("bedId")), String(formData.get("userId")));
  revalidatePath("/admin/people");
}

async function deletePerson(formData: FormData) {
  "use server";
  await requireAdmin();
  await deleteAccount(String(formData.get("id")));
  revalidatePath("/admin/people");
}

export default async function PeoplePage() {
  const me = await requireAdmin();
  const t = await getTranslations("people");
  const people = await db.select({ id: users.id, email: users.email, role: users.role, verified: users.emailVerified }).from(users).orderBy(asc(users.email));
  const { beds, links } = await assignmentOverview();
  const number = new Map(beds.map((b) => [b.id, b.number]));

  return (
    <main className="page wide">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>

      <form action={addPerson} className="card row" style={{ alignItems: "end" }}>
        <div className="stack" style={{ flex: "1 1 260px", gap: 4 }}>
          <label htmlFor="email">{t("email")}</label>
          <input id="email" name="email" type="email" required className="input" />
        </div>
        <div className="stack" style={{ flex: "0 1 180px", gap: 4 }}>
          <label htmlFor="role">{t("role")}</label>
          <select id="role" name="role" className="input" defaultValue="gardener">
            {ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
          </select>
        </div>
        <button className="btn primary">{t("add")}</button>
      </form>

      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>{t("email")}</th><th>{t("status")}</th><th>{t("role")}</th><th>{t("beds")}</th><th /></tr></thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td>{p.email}</td>
                <td className="muted">{p.verified ? t("active") : t("invited")}</td>
                <td>
                  {p.id === me.id ? t(`roles.${p.role}`) : (
                    <form action={changeRole} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={p.id} />
                      <select name="role" defaultValue={p.role} className="input" style={{ height: 36, width: "auto" }} aria-label={t("role")}>
                        {ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
                      </select>
                      <button className="btn" style={{ height: 36 }}>{t("save")}</button>
                    </form>
                  )}
                </td>
                <td>
                  <div className="row" style={{ gap: 6 }}>
                    {links.filter((l) => l.userId === p.id).map((l) => (
                      <form key={l.bedId} action={removeBed}>
                        <input type="hidden" name="bedId" value={l.bedId} />
                        <input type="hidden" name="userId" value={p.id} />
                        <button className="ed-chip" aria-label={t("removeBed", { email: p.email, bed: number.get(l.bedId)! })}>{number.get(l.bedId)} ×</button>
                      </form>
                    ))}
                    <form action={assignBed} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="userId" value={p.id} />
                      <select name="bedId" className="input" style={{ height: 36, width: "auto" }} aria-label={t("beds")} defaultValue="">
                        <option value="" disabled>{beds.length ? t("chooseBed") : t("noBeds")}</option>
                        {beds.filter((b) => !links.some((l) => l.userId === p.id && l.bedId === b.id)).map((b) => <option key={b.id} value={b.id}>{b.number}</option>)}
                      </select>
                      <button className="btn" style={{ height: 36 }}>{t("assign")}</button>
                    </form>
                  </div>
                </td>
                <td>
                  {p.role !== "admin" && (
                    <form action={deletePerson}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn" style={{ height: 36 }} aria-label={t("deleteAria", { email: p.email })}>{t("delete")}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
