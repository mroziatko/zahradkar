CREATE TABLE "bed_neighbour_override" (
	"bed_a" text NOT NULL,
	"bed_b" text NOT NULL,
	"neighbour" boolean NOT NULL,
	CONSTRAINT "bed_neighbour_override_bed_a_bed_b_pk" PRIMARY KEY("bed_a","bed_b")
);
--> statement-breakpoint
CREATE TABLE "garden_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"neighbour_threshold_m" real DEFAULT 1.5 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bed_neighbour_override" ADD CONSTRAINT "bed_neighbour_override_bed_a_bed_id_fk" FOREIGN KEY ("bed_a") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bed_neighbour_override" ADD CONSTRAINT "bed_neighbour_override_bed_b_bed_id_fk" FOREIGN KEY ("bed_b") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;