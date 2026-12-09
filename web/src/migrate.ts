import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "@/db";
import { seedPlants } from "@/lib/plants/store";
import { ensureBucket } from "@/lib/storage";

// shortcut: concurrent cold starts may race on migrate; move to a release step if that ever bites.
await migrate(db, { migrationsFolder: "./drizzle" });

await seedPlants();

// Local Docker creates its own bucket; hosted S3 buckets are created by the deployer.
if (process.env.S3_CREATE_BUCKET === "true") {
  for (let attempt = 1; ; attempt++) {
    try {
      await ensureBucket();
      break;
    } catch (err) {
      // Storage may start slower than the app; uploads fail until it's up, the rest of the app works.
      if (attempt === 15) { console.error("Could not create the S3 bucket:", err); break; }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}
