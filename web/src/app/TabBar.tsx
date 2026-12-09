"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type Tab = { href: string; label: string };

// Dark five-tab bar for signed-in users (ADR-0026). Hidden where it would cover a full-screen tool.
export default function TabBar({ tabs, label }: { tabs: Tab[]; label: string }) {
  const path = usePathname();
  if (path.startsWith("/login") || path.startsWith("/admin/map")) return null;
  return (
    <nav className="tabbar" aria-label={label}>
      {tabs.map((t) => {
        const on = path === t.href || path.startsWith(t.href + "/");
        return <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={on ? "on" : undefined}>{t.label}</Link>;
      })}
    </nav>
  );
}
