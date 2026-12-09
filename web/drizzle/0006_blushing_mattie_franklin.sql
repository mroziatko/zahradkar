CREATE TABLE "bed_section" (
	"id" text PRIMARY KEY NOT NULL,
	"bed_id" text NOT NULL,
	"position" integer NOT NULL,
	"shape" jsonb NOT NULL,
	"area_m2" real NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bed_section" ADD CONSTRAINT "bed_section_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;