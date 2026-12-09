import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { signOut } from "@/auth";
import { deleteAccount } from "@/lib/account";
import { requireUser } from "@/lib/session";

async function remove(formData: FormData) {
  "use server";
  const user = await requireUser();
  if (formData.get("confirm") !== "on" || !(await deleteAccount(user.id))) return;
  await signOut({ redirectTo: "/login" });
}

// Own account deletion (ADR-0032): photos are deleted, field-book entries stay as "former gardener" (ADR-0007).
export default async function AccountPage() {
  const user = await requireUser();
  const t = await getTranslations("account");
  return (
    <main className="page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{t("title")}</h1>
        <Link href="/">{t("back")}</Link>
      </div>
      <div className="card stack">
        <p style={{ margin: 0 }}>{t("what")}</p>
        {user.role === "admin" ? <p className="notice error" style={{ margin: 0 }}>{t("adminBlocked")}</p> : (
          <form action={remove} className="stack">
            <label className="row" style={{ gap: 8 }}><input type="checkbox" name="confirm" required />{t("confirm")}</label>
            <button className="btn primary" style={{ alignSelf: "start" }}>{t("delete")}</button>
          </form>
        )}
      </div>
    </main>
  );
}
