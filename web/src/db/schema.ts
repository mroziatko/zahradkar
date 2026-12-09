import { pgTable, text, timestamp, integer, primaryKey, pgEnum, jsonb, real, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";
import { BED_KINDS, type GardenMap, type Shape } from "../lib/map/types.ts";
import type { SectionShape } from "../lib/map/sections.ts";

export const roleEnum = pgEnum("role", ["admin", "gardener"]);

// Auth.js tables (shape required by @auth/drizzle-adapter) + our columns on users.
export const users = pgTable("user", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  role: roleEnum("role").notNull().default("gardener"),
  // Shown only on the board (GDPR decision); elsewhere users appear as their bed number.
  displayName: text("display_name"),
  // Language of e-mails and push; set when the user switches language or saves notification settings (ADR-0024).
  locale: text("locale"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// Uploaded files live in S3 under `key`; the app serves them at /files/:id after an access check.
export const files = pgTable("file", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  key: text("key").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// The garden map is one document (single row, id 1): the admin edits `draft`, gardeners see `published`.
export const gardenMap = pgTable("garden_map", {
  id: integer("id").primaryKey().default(1),
  draft: jsonb("draft").$type<GardenMap>().notNull(),
  published: jsonb("published").$type<GardenMap>(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { mode: "date" }),
});

export const bedKindEnum = pgEnum("bed_kind", BED_KINDS);

// One row per bed ever published; id = the map feature id. Beds removed from the map turn inactive so their
// field book and history survive (ADR-0009).
export const beds = pgTable(
  "bed",
  {
    id: text("id").primaryKey(),
    number: text("number").notNull(),
    kind: bedKindEnum("kind").notNull(),
    shape: jsonb("shape").$type<Shape>().notNull(),
    areaM2: real("area_m2").notNull(),
    active: boolean("active").notNull().default(true),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bed_active_number").on(sql`upper(${t.number})`).where(sql`${t.active}`)],
);

// Who tends a bed. Removing a row never touches the bed (its field book stays with it, ADR-0009).
export const bedGardeners = pgTable(
  "bed_gardener",
  {
    bedId: text("bed_id").notNull().references(() => beds.id),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.bedId, t.userId] })],
);

export const accounts = pgTable(
  "account",
  {
    userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// Garden-wide settings, single row (id 1). Beds whose edges are within this many metres are neighbours (ADR-0016).
export const gardenSettings = pgTable("garden_settings", {
  id: integer("id").primaryKey().default(1),
  neighbourThresholdM: real("neighbour_threshold_m").notNull().default(1.5),
  // A bed counts as unmaintained after this many days without a field-book entry; days in winterMonths (1-12) do not count (ADR-0023).
  unmaintainedDays: integer("unmaintained_days").notNull().default(14),
  winterMonths: integer("winter_months").array().notNull().default(sql`'{12,1,2}'`),
  // Notification defaults for users who never saved settings; pest radius 0 = whole garden (ADR-0024).
  defaultCategories: text("default_categories").array().notNull().default(sql`'{pest,task,pinned,digest}'`),
  defaultChannels: text("default_channels").array().notNull().default(sql`'{email,push}'`),
  defaultPestRadiusM: real("default_pest_radius_m").notNull().default(5),
  lastDigestAt: timestamp("last_digest_at", { mode: "date" }),
});

// Admin's manual correction of the automatic neighbours; (bed_a < bed_b). neighbour=false removes an automatic pair.
export const bedNeighbourOverrides = pgTable(
  "bed_neighbour_override",
  {
    bedA: text("bed_a").notNull().references(() => beds.id),
    bedB: text("bed_b").notNull().references(() => beds.id),
    neighbour: boolean("neighbour").notNull(),
  },
  (t) => [primaryKey({ columns: [t.bedA, t.bedB] })],
);

export const plantStatusEnum = pgEnum("plant_status", ["approved", "proposed"]);
export const relationEnum = pgEnum("plant_relation", ["good", "bad", "neutral"]);

// Admin-curated plants keyed by Latin name; gardeners propose, the admin approves (ADR-0018).
export const plants = pgTable(
  "plant",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    latin: text("latin").notNull(),
    nameSk: text("name_sk").notNull().default(""),
    nameEn: text("name_en").notNull().default(""),
    sowMonths: integer("sow_months").array().notNull().default(sql`'{}'`),
    plantMonths: integer("plant_months").array().notNull().default(sql`'{}'`),
    status: plantStatusEnum("status").notNull().default("approved"),
    proposedBy: text("proposed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("plant_latin").on(sql`lower(${t.latin})`)],
);

// One row per pair, plant_a < plant_b; a missing pair means unknown.
export const plantCompanions = pgTable(
  "plant_companion",
  {
    plantA: text("plant_a").notNull().references(() => plants.id, { onDelete: "cascade" }),
    plantB: text("plant_b").notNull().references(() => plants.id, { onDelete: "cascade" }),
    relation: relationEnum("relation").notNull(),
  },
  (t) => [primaryKey({ columns: [t.plantA, t.plantB] })],
);

// A bed is split into free-form sections, lettered by `position` (ADR-0009, ADR-0019). Shapes are in map metres.
export const bedSections = pgTable("bed_section", {
  id: text("id").notNull(),
  bedId: text("bed_id").notNull().references(() => beds.id),
  position: integer("position").notNull(),
  shape: jsonb("shape").$type<SectionShape>().notNull(),
  areaM2: real("area_m2").notNull(),
}, (t) => [primaryKey({ columns: [t.bedId, t.id] })]);

export const plantingStatusEnum = pgEnum("planting_status", ["planned", "planted"]);

// A crop in a bed section for a season (calendar year) that is planned or already planted (ADR-0009, ADR-0020).
// sectionId has no foreign key: a never-split bed has a virtual whole-bed section (see lib/beds/sections.ts).
export const plantings = pgTable("planting", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  bedId: text("bed_id").notNull().references(() => beds.id),
  sectionId: text("section_id").notNull(),
  plantId: text("plant_id").notNull().references(() => plants.id, { onDelete: "cascade" }),
  season: integer("season").notNull(),
  status: plantingStatusEnum("status").notNull().default("planned"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const fieldEntryTypeEnum = pgEnum("field_entry_type", ["planting", "care", "harvest", "pests"]);

// The bed's field book (ADR-0021). sectionId has no foreign key (virtual whole-bed section, like plantings).
// author_id becomes null when the account is deleted: shown as "former gardener" (ADR-0007).
export const fieldEntries = pgTable("field_entry", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  bedId: text("bed_id").notNull().references(() => beds.id),
  sectionId: text("section_id"),
  type: fieldEntryTypeEnum("type").notNull(),
  title: text("title").notNull(),
  note: text("note").notNull().default(""),
  fileId: text("file_id").unique().references(() => files.id, { onDelete: "set null" }),
  authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const bedAlertKindEnum = pgEnum("bed_alert_kind", ["remind", "admin"]);

// A neighbour's reminder to a bed's gardeners or report to the admin (ADR-0023). senderId is for rate limiting only and is never shown.
export const bedAlerts = pgTable("bed_alert", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  bedId: text("bed_id").notNull().references(() => beds.id),
  kind: bedAlertKindEnum("kind").notNull(),
  senderId: text("sender_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { mode: "date" }),
});

// A user's own notification choices (ADR-0024). No row = the garden defaults.
export const notificationPrefs = pgTable("notification_pref", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  categories: text("categories").array().notNull(),
  channels: text("channels").array().notNull(),
  pestRadiusM: real("pest_radius_m").notNull(),
});

// Web Push subscriptions, one per browser.
export const pushSubscriptions = pgTable("push_subscription", {
  endpoint: text("endpoint").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
});

// Admin overrides of the built-in message templates, per template key and language (ADR-0024).
export const notificationTemplates = pgTable("notification_template", {
  key: text("key").notNull(),
  locale: text("locale").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
}, (t) => [primaryKey({ columns: [t.key, t.locale] })]);

export const postCategoryEnum = pgEnum("post_category", ["operations", "community", "exchange"]);

// Board post (ADR-0027). The author is shown by display name only; null author = "former gardener" (ADR-0007).
export const posts = pgTable("post", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
  category: postCategoryEnum("category").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  pinned: boolean("pinned").notNull().default(false),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const postComments = pgTable("post_comment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  postId: text("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const pestScopeEnum = pgEnum("pest_scope", ["bed", "point", "garden"]);

// A pest report on a bed, a map point (x, y in metres) or the whole garden (ADR-0028). Visible to every signed-in user;
// authorId is used only to let the reporter resolve it and is never shown (ADR-0007).
export const pestReports = pgTable("pest_report", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
  scope: pestScopeEnum("scope").notNull(),
  bedId: text("bed_id").references(() => beds.id),
  x: real("x"),
  y: real("y"),
  title: text("title").notNull(),
  note: text("note").notNull().default(""),
  fileId: text("file_id").unique().references(() => files.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { mode: "date" }),
});

// "I see it too": one row per gardener and report.
export const pestConfirmations = pgTable("pest_confirmation", {
  reportId: text("report_id").notNull().references(() => pestReports.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.reportId, t.userId] })]);

export const taskRecurrenceEnum = pgEnum("task_recurrence", ["daily", "weekly", "monthly", "seasonal"]);

// A recurring garden task with one assignee or none; anyone can claim an unassigned one (ADR-0029).
export const tasks = pgTable("task", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  note: text("note").notNull().default(""),
  recurrence: taskRecurrenceEnum("recurrence").notNull(),
  assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// One row per task and occurrence; `period` is the key from lib/tasks/period.ts (e.g. 2026-W50).
export const taskCompletions = pgTable("task_completion", {
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  period: text("period").notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  doneAt: timestamp("done_at", { mode: "date" }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.taskId, t.period] })]);

export const bedPreferenceEnum = pgEnum("bed_preference", ["raised", "ground", "shared", "any"]);

// Public waitlist (ADR-0030). `email` is lowercase; `verifiedAt` is set when the applicant opens the mailed link,
// and only the SHA-256 of that link's token is stored. `consentAt` records the GDPR consent given in the form.
export const waitlist = pgTable("waitlist", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  preference: bedPreferenceEnum("preference").notNull(),
  note: text("note").notNull().default(""),
  tokenHash: text("token_hash").notNull(),
  verifiedAt: timestamp("verified_at", { mode: "date" }),
  consentAt: timestamp("consent_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  // Open offer (ADR-0031): one bed, one-click accept link (only its hash is stored); `reminderAt` once the admin was reminded.
  offerBedId: text("offer_bed_id").unique().references(() => beds.id, { onDelete: "set null" }), // unique: one open offer per bed
  offerTokenHash: text("offer_token_hash"),
  offeredAt: timestamp("offered_at", { mode: "date" }),
  reminderAt: timestamp("reminder_at", { mode: "date" }),
  // Set when the entry was assigned or withdrawn; the row is deleted N months later (ADR-0032). Closed rows are not on the list.
  closedAt: timestamp("closed_at", { mode: "date" }),
});
