ALTER TABLE "waitlist" ADD COLUMN "offer_bed_id" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "offer_token_hash" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "offered_at" timestamp;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "reminder_at" timestamp;--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_offer_bed_id_bed_id_fk" FOREIGN KEY ("offer_bed_id") REFERENCES "public"."bed"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_offer_bed_id_unique" UNIQUE("offer_bed_id");