CREATE TYPE "public"."task_recurrence" AS ENUM('daily', 'weekly', 'monthly', 'seasonal');--> statement-breakpoint
CREATE TABLE "task_completion" (
	"task_id" text NOT NULL,
	"period" text NOT NULL,
	"user_id" text,
	"done_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "task_completion_task_id_period_pk" PRIMARY KEY("task_id","period")
);
--> statement-breakpoint
CREATE TABLE "task" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"recurrence" "task_recurrence" NOT NULL,
	"assignee_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "task_completion" ADD CONSTRAINT "task_completion_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_completion" ADD CONSTRAINT "task_completion_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;