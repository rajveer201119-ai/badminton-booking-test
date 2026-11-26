from datetime import date as BookingDate, time as SlotTime

from fastapi import FastAPI, HTTPException, status
from fastapi.responses import JSONResponse
from psycopg import OperationalError
from pydantic import BaseModel, field_validator

from database import connect


SLOTS = tuple(f"{hour:02d}:00" for hour in range(8, 22))
app = FastAPI(title="Badminton Court Booking")


class Booking(BaseModel):
    date: BookingDate
    time: str

    @field_validator("time")
    @classmethod
    def validate_slot(cls, value: str) -> str:
        if value not in SLOTS:
            raise ValueError("Choose an hourly start time from 08:00 through 21:00.")
        return value


class DailySchedule(BaseModel):
    slots: tuple[str, ...]
    bookings: list[Booking]


@app.exception_handler(OperationalError)
def database_unavailable(_request, _error):
    return JSONResponse(status_code=503, content={"detail": "Database unavailable."})


@app.get("/bookings", response_model=DailySchedule)
def list_bookings(date: BookingDate) -> DailySchedule:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT slot_time FROM court_booking.bookings
            WHERE booking_date = %s ORDER BY slot_time
            """,
            (date,),
        ).fetchall()

    return DailySchedule(
        slots=SLOTS,
        bookings=[Booking(date=date, time=row[0].isoformat(timespec="minutes")) for row in rows],
    )


@app.post("/bookings", response_model=Booking, status_code=status.HTTP_201_CREATED)
def create_booking(booking: Booking) -> Booking:
    with connect() as connection:
        inserted = connection.execute(
            """
            INSERT INTO court_booking.bookings (booking_date, slot_time)
            VALUES (%s, %s)
            ON CONFLICT (booking_date, slot_time) DO NOTHING
            RETURNING booking_date
            """,
            (booking.date, SlotTime.fromisoformat(booking.time)),
        ).fetchone()

    if inserted is None:
        raise HTTPException(status_code=409, detail="This time is already booked.")
    return booking
