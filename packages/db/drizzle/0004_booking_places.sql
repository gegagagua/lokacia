CREATE TABLE "place_bookings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"place_id" uuid NOT NULL,
	"resource_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"service_id" uuid,
	"kind" text DEFAULT 'booking' NOT NULL,
	"source" text NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"service_name" text,
	"price_minor" integer,
	"customer_name" text,
	"customer_phone" text,
	"note" text,
	"token" text NOT NULL,
	"sms_enabled" boolean DEFAULT true NOT NULL,
	"reminded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "place_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"place_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"plan" text NOT NULL,
	"months" integer NOT NULL,
	"amount_minor" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"session_id" text,
	"payment_id" text,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "place_resources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"place_id" uuid NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "place_services" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"place_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"duration_min" integer NOT NULL,
	"price_minor" integer,
	"mode" text DEFAULT 'fixed' NOT NULL,
	"min_units" integer DEFAULT 1 NOT NULL,
	"max_units" integer DEFAULT 1 NOT NULL,
	"check_in_min" integer DEFAULT 840 NOT NULL,
	"check_out_min" integer DEFAULT 720 NOT NULL,
	"resource_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "place_sms" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"place_id" uuid NOT NULL,
	"booking_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"to" text NOT NULL,
	"segments" integer DEFAULT 1 NOT NULL,
	"status" text NOT NULL,
	"provider_id" text,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"owner_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"about" text,
	"phone" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"geom" geography(Point,4326) GENERATED ALWAYS AS (CASE WHEN lat IS NULL OR lng IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography END) STORED,
	"directions" text,
	"parking" text,
	"instagram" text,
	"photos" text[] DEFAULT '{}'::text[] NOT NULL,
	"hours" jsonb NOT NULL,
	"slot_step_min" integer DEFAULT 30 NOT NULL,
	"min_notice_min" integer DEFAULT 60 NOT NULL,
	"max_days_ahead" integer DEFAULT 30 NOT NULL,
	"remind_hours" integer DEFAULT 24 NOT NULL,
	"owner_sms" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"paid_until" timestamp with time zone,
	"trial_ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "place_bookings_token_uq" ON "place_bookings" USING btree ("token");--> statement-breakpoint
CREATE INDEX "place_bookings_place_idx" ON "place_bookings" USING btree ("place_id","starts_at");--> statement-breakpoint
CREATE INDEX "place_bookings_group_idx" ON "place_bookings" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "place_bookings_phone_idx" ON "place_bookings" USING btree ("place_id","customer_phone");--> statement-breakpoint
CREATE INDEX "place_bookings_remind_idx" ON "place_bookings" USING btree ("starts_at") WHERE reminded_at IS NULL AND status = 'confirmed';--> statement-breakpoint
CREATE INDEX "place_orders_place_idx" ON "place_orders" USING btree ("place_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "place_orders_payment_uq" ON "place_orders" USING btree ("payment_id") WHERE payment_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "place_resources_place_idx" ON "place_resources" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "place_services_place_idx" ON "place_services" USING btree ("place_id");--> statement-breakpoint
CREATE UNIQUE INDEX "place_sms_booking_kind_uq" ON "place_sms" USING btree ("booking_id","kind");--> statement-breakpoint
CREATE INDEX "place_sms_place_idx" ON "place_sms" USING btree ("place_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "places_slug_uq" ON "places" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "places_owner_idx" ON "places" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "places_category_idx" ON "places" USING btree ("category");