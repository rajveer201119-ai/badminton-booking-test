import json
import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier
from urllib.error import HTTPError
from urllib.request import Request, urlopen


BOOKINGS_URL = os.environ.get("BOOKING_TEST_URL", "http://localhost:3000/api/bookings")


def request(url: str, booking: dict | None = None) -> tuple[int, dict]:
    data = json.dumps(booking).encode() if booking is not None else None
    http_request = Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        response = urlopen(http_request, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        return response.status, json.load(response)


def main() -> None:
    test_date = (date(2200, 1, 1) + timedelta(days=secrets.randbelow(365_000))).isoformat()
    schedule_url = f"{BOOKINGS_URL}?date={test_date}"
    booking = {"date": test_date, "time": "09:00"}

    status, schedule = request(schedule_url)
    assert status == 200 and "09:00" in schedule["slots"] and schedule["bookings"] == []

    start = Barrier(2, timeout=5)

    def submit():
        start.wait()
        return request(BOOKINGS_URL, booking)

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = [executor.submit(submit), executor.submit(submit)]
        results = sorted(result.result() for result in responses)

    assert [code for code, _ in results] == [201, 409], results
    assert results[0][1] == booking
    assert request(BOOKINGS_URL, booking)[0] == 409
    assert request(BOOKINGS_URL, {**booking, "time": "09:30"})[0] == 422

    status, schedule = request(schedule_url)
    assert status == 200 and schedule["bookings"] == [booking]
    print("Passed: booking, concurrent and repeated duplicate rejection, slot validation, persisted read.")


if __name__ == "__main__":
    main()
