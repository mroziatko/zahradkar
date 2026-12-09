"use client";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };

// Registers the service worker (ADR-0025) and offers "install" when the browser says the app is installable.
export default function Pwa({ label }: { label: string }) {
  const [ev, setEv] = useState<InstallEvent | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const on = (e: Event) => { e.preventDefault(); setEv(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", on);
    const done = () => setEv(null);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);
  if (!ev) return null;
  return <button type="button" className="btn" data-testid="install" onClick={() => ev.prompt().then(() => setEv(null))}>{label}</button>;
}
