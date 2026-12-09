CREATE TABLE "notification_pref" (
	"user_id" text PRIMARY KEY NOT NULL,
	"categories" text[] NOT NULL,
	"channels" text[] NOT NULL,
	"pest_radius_m" real NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_template" (
	"key" text NOT NULL,
	"locale" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "notification_template_key_locale_pk" PRIMARY KEY("key","locale")
);
--> statement-breakpoint
CREATE TABLE "push_subscription" (
	"endpoint" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "default_categories" text[] DEFAULT '{pest,task,pinned,digest}' NOT NULL;--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "default_channels" text[] DEFAULT '{email,push}' NOT NULL;--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "default_pest_radius_m" real DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "garden_settings" ADD COLUMN "last_digest_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "locale" text;--> statement-breakpoint
ALTER TABLE "notification_pref" ADD CONSTRAINT "notification_pref_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;