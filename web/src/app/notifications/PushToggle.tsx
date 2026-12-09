"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Turns Web Push on or off for this browser; the service worker lives at /sw.js (ADR-0024).
export default function PushToggle({ publicKey, labels }: { publicKey: string; labels: { on: string; off: string; unsupported: string; denied: string } }) {
  const [state, setState] = useState<"loading" | "unsupported" | "on" | "off" | "denied">("loading");
  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window;
    (ok ? navigator.serviceWorker.register("/sw.js").then((r) => r.pushManager.getSubscription()).then((x) => (x ? "on" : "off") as "on" | "off") : Promise.resolve("unsupported" as const))
      .catch(() => "unsupported" as const).then(setState);
  }, []);

  async function toggle() {
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      await fetch("/api/notifications/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: existing.endpoint }) });
      await existing.unsubscribe();
      return setState("off");
    }
    if ((await Notification.requestPermission()) !== "granted") return setState("denied");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
    await fetch("/api/notifications/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    setState("on");
  }

  if (state === "loading") return null;
  if (state === "unsupported" || state === "denied") return <span className="muted">{state === "denied" ? labels.denied : labels.unsupported}</span>;
  return <button type="button" className="btn" onClick={toggle} data-testid="push-toggle">{state === "on" ? labels.off : labels.on}</button>;
}
