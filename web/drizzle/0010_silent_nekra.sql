CREATE TYPE "public"."bed_alert_kind" AS ENUM('remind', 'admin');--> statement-breakpoint
CREATE TABLE "bed_alert" (
	"id" text PRIMARY KEY NOT NULL,
	"bed_id" text NOT NULL,
	"kind" "bed_alert_kind" NOT NULL,
	"sender_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "unmaintained_days" integer DEFAULT 14 NOT NULL;--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "winter_months" integer[] DEFAULT '{12,1,2}' NOT NULL;--> statement-breakpoint
ALTER TABLE "bed_alert" ADD CONSTRAINT "bed_alert_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bed_alert" ADD CONSTRAINT "bed_alert_sender_id_user_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;