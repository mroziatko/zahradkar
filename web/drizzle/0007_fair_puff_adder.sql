ALTER TABLE "bed_section" DROP CONSTRAINT "bed_section_pkey";--> statement-breakpoint
ALTER TABLE "bed_section" ADD CONSTRAINT "bed_section_bed_id_id_pk" PRIMARY KEY("bed_id","id");
