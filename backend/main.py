from datetime import date as BookingDate, datetime, time as SlotTime, timezone
import os

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg import OperationalError, errors
from pydantic import BaseModel, field_validator

from database import connect


SLOTS = tuple(f"{hour:02d}:00" for hour in range(8, 22))
app = FastAPI(title="Badminton Court Booking")
frontend_origin = os.environ.get("BOOKING_FRONTEND_ORIGIN")
if frontend_origin:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin],
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )


class Booking(BaseModel):
    date: BookingDate
    time: str
    duration: int = 60

    @field_validator("duration")
    @classmethod
    def validate_duration(cls, value: int) -> int:
        if value not in (60, 90):
            raise ValueError("Duration must be 60 or 90 minutes.")
        return value

    @field_validator("time")
    @classmethod
    def validate_slot(cls, value: str) -> str:
        if value not in SLOTS:
            raise ValueError("Choose an hourly start time from 08:00 through 21:00.")
        return value


class DailySchedule(BaseModel):
    slots: tuple[str, ...]
    bookings: list[Booking]
    durations: tuple[int, ...] = (60, 90)


@app.exception_handler(OperationalError)
def database_unavailable(_request, _error):
    return JSONResponse(status_code=503, content={"detail": "Database unavailable."})


@app.get("/bookings", response_model=DailySchedule)
def list_bookings(date: BookingDate) -> DailySchedule:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT slot_time, duration FROM court_booking.bookings
            WHERE booking_date = %s ORDER BY slot_time
            """,
            (date,),
        ).fetchall()

    return DailySchedule(
        slots=SLOTS,
        bookings=[Booking(date=date, time=row[0].isoformat(timespec="minutes"), duration=row[1]) for row in rows],
    )


@app.post("/bookings", response_model=Booking, status_code=status.HTTP_201_CREATED)
def create_booking(booking: Booking) -> Booking:
    if booking.date < datetime.now(timezone.utc).date():
        raise HTTPException(status_code=422, detail="Booking date cannot be in the past.")
    if int(booking.time[:2]) * 60 + booking.duration > 22 * 60:
        raise HTTPException(status_code=422, detail="Booking must end by 22:00.")
    try:
        with connect() as connection:
            connection.execute(
            """
            INSERT INTO court_booking.bookings (booking_date, slot_time, duration)
            VALUES (%s, %s, %s)
            """,
            (booking.date, SlotTime.fromisoformat(booking.time), booking.duration),
        )
    except (errors.UniqueViolation, errors.ExclusionViolation):
        raise HTTPException(status_code=409, detail="This time is already booked.")
    return booking
