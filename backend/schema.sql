CREATE SCHEMA IF NOT EXISTS court_booking;

CREATE TABLE IF NOT EXISTS court_booking.bookings (
    booking_date DATE NOT NULL,
    slot_time TIME WITHOUT TIME ZONE NOT NULL,
    PRIMARY KEY (booking_date, slot_time),
    CHECK (
        slot_time >= TIME '08:00' AND slot_time < TIME '22:00'
        AND EXTRACT(MINUTE FROM slot_time) = 0
        AND EXTRACT(SECOND FROM slot_time) = 0
    )
);
