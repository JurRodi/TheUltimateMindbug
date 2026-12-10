CREATE TABLE "seasons" (
	"id" serial PRIMARY KEY NOT NULL,
	"number" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seasons_number_unique" UNIQUE("number"),
	CONSTRAINT "seasons_starts_at_unique" UNIQUE("starts_at")
);

--> statement-breakpoint
INSERT INTO seasons (number, starts_at) VALUES
	(1, TIMESTAMP '2026-08-01 00:00' AT TIME ZONE 'Europe/Amsterdam'),
	(2, TIMESTAMP '2027-01-01 00:00' AT TIME ZONE 'Europe/Amsterdam');
