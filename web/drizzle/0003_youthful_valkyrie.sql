CREATE TABLE "bed_gardener" (
	"bed_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bed_gardener_bed_id_user_id_pk" PRIMARY KEY("bed_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "bed_gardener" ADD CONSTRAINT "bed_gardener_bed_id_bed_id_fk" FOREIGN KEY ("bed_id") REFERENCES "public"."bed"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bed_gardener" ADD CONSTRAINT "bed_gardener_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;