CREATE TYPE "public"."planting_status" AS ENUM('planned', 'planted');--> statement-breakpoint
CREATE TABLE "planting" (
	"id" text PRIMARY KEY NOT NULL,
	"bed_id" text NOT NULL,
	"section_id" text NOT NULL,
	"plant_id" text NOT NULL,
	"season" integer NOT NULL,
	"status" "planting_status" DEFAULT 'planned' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "planting" ADD CONSTRAINT "planting_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planting" ADD CONSTRAINT "planting_plant_id_plant_id_fk" FOREIGN KEY ("plant_id") REFERENCES "public"."plant"("id") ON DELETE cascade ON UPDATE no action;