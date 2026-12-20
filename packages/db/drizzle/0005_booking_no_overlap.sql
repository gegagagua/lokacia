-- One resource cannot hold two overlapping bookings, whatever the application does (concurrent requests included).
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA extensions;--> statement-breakpoint
ALTER TABLE "place_bookings" ADD CONSTRAINT "place_bookings_time_order" CHECK (ends_at > starts_at);--> statement-breakpoint
ALTER TABLE "place_bookings" ADD CONSTRAINT "place_bookings_no_overlap" EXCLUDE USING gist (resource_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status <> 'cancelled' AND deleted_at IS NULL);
