CREATE TYPE "public"."field_entry_type" AS ENUM('planting', 'care', 'harvest', 'pests');--> statement-breakpoint
CREATE TABLE "field_entry" (
	"id" text PRIMARY KEY NOT NULL,
	"bed_id" text NOT NULL,
	"section_id" text,
	"type" "field_entry_type" NOT NULL,
	"title" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"file_id" text,
	"author_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "field_entry_file_id_unique" UNIQUE("file_id")
);
--> statement-breakpoint
ALTER TABLE "field_entry" ADD CONSTRAINT "field_entry_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_entry" ADD CONSTRAINT "field_entry_file_id_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."file"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_entry" ADD CONSTRAINT "field_entry_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;