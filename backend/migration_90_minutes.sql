BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE court_booking.bookings ADD COLUMN IF NOT EXISTS duration INTEGER NOT NULL DEFAULT 60;
ALTER TABLE court_booking.bookings DROP CONSTRAINT IF EXISTS bookings_duration_check;
ALTER TABLE court_booking.bookings ADD CONSTRAINT bookings_duration_check CHECK (duration IN (60, 90) AND EXTRACT(HOUR FROM slot_time) * 60 + duration <= 1320);
ALTER TABLE court_booking.bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap;
ALTER TABLE court_booking.bookings ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    booking_date WITH =,
    int4range((EXTRACT(HOUR FROM slot_time) * 60)::integer, (EXTRACT(HOUR FROM slot_time) * 60)::integer + duration, '[)') WITH &&
);
COMMIT;
