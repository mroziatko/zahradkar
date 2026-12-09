CREATE TYPE "public"."bed_kind" AS ENUM('raised', 'ground', 'flower');--> statement-breakpoint
CREATE TABLE "bed" (
	"id" text PRIMARY KEY NOT NULL,
	"number" text NOT NULL,
	"kind" "bed_kind" NOT NULL,
	"shape" jsonb NOT NULL,
	"area_m2" real NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "garden_map" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"draft" jsonb NOT NULL,
	"published" jsonb,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"published_at" timestamp
);
--> statement-breakpoint
CREATE UNIQUE INDEX "bed_active_number" ON "bed" USING btree (upper("number")) WHERE "bed"."active";