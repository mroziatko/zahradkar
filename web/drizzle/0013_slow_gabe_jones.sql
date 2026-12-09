CREATE TYPE "public"."pest_scope" AS ENUM('bed', 'point', 'garden');--> statement-breakpoint
CREATE TABLE "pest_confirmation" (
	"report_id" text NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "pest_confirmation_report_id_user_id_pk" PRIMARY KEY("report_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "pest_report" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text,
	"scope" "pest_scope" NOT NULL,
	"bed_id" text,
	"x" real,
	"y" real,
	"title" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"file_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "pest_report_file_id_unique" UNIQUE("file_id")
);
--> statement-breakpoint
ALTER TABLE "pest_confirmation" ADD CONSTRAINT "pest_confirmation_report_id_pest_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."pest_report"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pest_confirmation" ADD CONSTRAINT "pest_confirmation_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pest_report" ADD CONSTRAINT "pest_report_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pest_report" ADD CONSTRAINT "pest_report_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pest_report" ADD CONSTRAINT "pest_report_file_id_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."file"("id") ON DELETE set null ON UPDATE no action;