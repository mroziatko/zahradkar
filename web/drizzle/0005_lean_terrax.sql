CREATE TYPE "public"."plant_status" AS ENUM('approved', 'proposed');--> statement-breakpoint
CREATE TYPE "public"."plant_relation" AS ENUM('good', 'bad', 'neutral');--> statement-breakpoint
CREATE TABLE "plant_companion" (
	"plant_a" text NOT NULL,
	"plant_b" text NOT NULL,
	"relation" "plant_relation" NOT NULL,
	CONSTRAINT "plant_companion_plant_a_plant_b_pk" PRIMARY KEY("plant_a","plant_b")
);
--> statement-breakpoint
CREATE TABLE "plant" (
	"id" text PRIMARY KEY NOT NULL,
	"latin" text NOT NULL,
	"name_sk" text DEFAULT '' NOT NULL,
	"name_en" text DEFAULT '' NOT NULL,
	"sow_months" integer[] DEFAULT '{}' NOT NULL,
	"plant_months" integer[] DEFAULT '{}' NOT NULL,
	"status" "plant_status" DEFAULT 'approved' NOT NULL,
	"proposed_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plant_companion" ADD CONSTRAINT "plant_companion_plant_a_plant_id_fk" FOREIGN KEY ("plant_a") REFERENCES "public"."plant"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plant_companion" ADD CONSTRAINT "plant_companion_plant_b_plant_id_fk" FOREIGN KEY ("plant_b") REFERENCES "public"."plant"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plant" ADD CONSTRAINT "plant_proposed_by_user_id_fk" FOREIGN KEY ("proposed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plant_latin" ON "plant" USING btree (lower("latin"));