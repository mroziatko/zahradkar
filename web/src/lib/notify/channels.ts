import { createTransport } from "nodemailer";
import { sendNotification } from "web-push";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";

export type Recipient = { id: string; email: string };
export type Message = { subject: string; body: string };

/** A way to reach a user. A new channel (Telegram, WhatsApp) only has to implement this and join `channels` (ADR-0010). */
export interface Channel {
  id: string;
  available(): boolean;
  send(to: Recipient, m: Message): Promise<void>;
}

export const emailChannel: Channel = {
  id: "email",
  available: () => !!process.env.EMAIL_SERVER,
  async send(to, m) {
    await createTransport(process.env.EMAIL_SERVER).sendMail({ from: process.env.EMAIL_FROM, to: to.email, subject: m.subject, text: m.body });
  },
};

export const pushAvailable = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export const pushChannel: Channel = {
  id: "push",
  available: pushAvailable,
  async send(to, m) {
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, to.id));
    if (!subs.length) return;
    const vapid = { subject: `mailto:${process.env.ADMIN_EMAIL ?? "admin@localhost"}`, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! };
    const payload = JSON.stringify({ title: m.subject, body: m.body });
    await Promise.all(subs.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { vapidDetails: vapid });
      } catch (e) {
        // 404/410: the browser dropped the subscription.
        if ((e as { statusCode?: number }).statusCode === 404 || (e as { statusCode?: number }).statusCode === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, s.endpoint));
        else throw e;
      }
    }));
  },
};

export const channels: Channel[] = [emailChannel, pushChannel];
