import NextAuth, { type DefaultSession } from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sendSignInMail } from "@/lib/notify/signin";
import { users, accounts, sessions, verificationTokens } from "@/db/schema";

type Role = "admin" | "gardener";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

const adminEmail = () => process.env.ADMIN_EMAIL?.trim().toLowerCase();

// Google is optional: enabled only when the deployer configured it.
export const googleEnabled = () => !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

// Lazy config: env is read per request at runtime, not at `next build`.
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
  providers: [
    Nodemailer({ server: process.env.EMAIL_SERVER, from: process.env.EMAIL_FROM, sendVerificationRequest: sendSignInMail }),
    ...(googleEnabled() ? [Google] : []),
  ],
  pages: { signIn: "/login", verifyRequest: "/login", error: "/login" },
  callbacks: {
    // Invite-only: an admin adds people first; ADMIN_EMAIL bootstraps the first admin.
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      if (email === adminEmail()) return true;
      const found = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true } });
      return !!found;
    },
    session({ session, user }) {
      session.user.id = user.id;
      session.user.role = (user as unknown as { role: Role }).role;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id && user.email?.toLowerCase() === adminEmail()) {
        await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
      }
    },
  },
}));
