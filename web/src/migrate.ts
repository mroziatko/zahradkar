import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "@/db";

// shortcut: concurrent cold starts may race on migrate; move to a release step if that ever bites.
await migrate(db, { migrationsFolder: "./drizzle" });
