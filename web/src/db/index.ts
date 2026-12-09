import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// postgres-js connects lazily, so importing this during `next build` needs no database.
export const sql = postgres(process.env.DATABASE_URL ?? "postgres://localhost/unset", { max: 5, onnotice: () => {} });
export const db = drizzle(sql, { schema });
