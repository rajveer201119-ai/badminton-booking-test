"use client";

import { useEffect, useState } from "react";

function initialDate() {
  const date = new URLSearchParams(window.location.search).get("date");
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !date.startsWith("0000")) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)) {
      return date;
    }
  }

  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export default function BookingPage() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(60);
  const [dailyResult, setDailyResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const currentResult = dailyResult?.date === date ? dailyResult : null;
  const schedule = currentResult?.schedule;
  const loadError = currentResult?.error;

  useEffect(() => {
    setDate(initialDate());
  }, []);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();

    async function loadSchedule() {
      try {
        const response = await fetch(`/api/bookings?date=${encodeURIComponent(date)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Schedule request failed.");

        const schedule = await response.json();
        if (!controller.signal.aborted) setDailyResult({ date, schedule });
      } catch {
        if (!controller.signal.aborted) setDailyResult({ date, error: true });
      }
    }

    loadSchedule();
    return () => controller.abort();
  }, [date, attempt]);

  function changeDate(event) {
    const nextDate = event.target.validity.valid ? event.target.value : "";
    if (nextDate === date) return;

    const url = new URL(window.location.href);
    if (nextDate) url.searchParams.set("date", nextDate);
    else url.searchParams.delete("date");
    window.history.replaceState(null, "", url);

    setDate(nextDate);
    setTime("");
    setDailyResult(null);
    setNotice(null);
  }

  async function bookCourt(event) {
    event.preventDefault();
    if (!date || !time || !schedule || saving) return;

    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time, duration }),
      });
      if (response.status !== 201 && response.status !== 409) {
        throw new Error("Booking request failed.");
      }

      const saved = response.status === 201 ? await response.json() : null;
      if (saved && (saved.date !== date || saved.time !== time || (saved.duration ?? 60) !== duration)) {
        throw new Error("Booking response did not confirm the requested duration.");
      }
      if (response.status === 409) {
        setDailyResult(null);
        setAttempt((previous) => previous + 1);
        setTime("");
        setNotice({ text: "That time overlaps another booking. Choose another time.", error: true });
        return;
      }
      setDailyResult({
        date,
        schedule: { ...schedule, bookings: [...schedule.bookings, saved] },
      });
      setTime("");
      setNotice(response.status === 201
        ? { text: `Court 1 is booked for ${time}.` }
        : { text: "That time is already booked. Choose another time.", error: true });
    } catch {
      setNotice({ text: "The booking could not be confirmed. Please try again.", error: true });
    } finally {
      setSaving(false);
    }
  }

  const bookings = (schedule?.bookings ?? []).slice().sort((a, b) => a.time.localeCompare(b.time));
  const supportsDuration = schedule?.durations?.includes(duration) || duration === 60;
  const isUnavailable = (slot) => {
    const start = Number(slot.slice(0, 2)) * 60;
    return start + duration > 22 * 60 || bookings.some((booking) => {
      const existing = Number(booking.time.slice(0, 2)) * 60;
      return start < existing + (booking.duration ?? 60) && existing < start + duration;
    });
  };
  const fullyBooked = schedule && schedule.slots.every(isUnavailable);

  return (
    <main className="page">
      <header className="page-header">
        <h1>Book a badminton court</h1>
        <p>Court 1 · 60 or 90 minutes</p>
      </header>

      <div className="booking-layout">
        <form className="panel" onSubmit={bookCourt}>
          <label className="field-label" htmlFor="booking-date">Booking date</label>
          <input
            id="booking-date"
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={date}
            onChange={changeDate}
            disabled={saving}
            required
          />

          <fieldset disabled={saving}>
            <legend>Duration</legend>
            {[60, 90].map((minutes) => (
              <label key={minutes} style={{ marginRight: "1rem" }}>
                <input type="radio" name="duration" checked={duration === minutes}
                  onChange={() => { setDuration(minutes); setTime(""); setNotice(null); }} /> {minutes} minutes
              </label>
            ))}
            {!supportsDuration && <p role="alert">90-minute bookings are unavailable until the booking service is updated.</p>}
          </fieldset>
          <fieldset disabled={saving || !supportsDuration}>
            <legend>Start time</legend>
            {date && !schedule && !loadError && <p role="status">Loading times…</p>}
            {loadError && (
              <div className="load-error">
                <p role="alert">Times could not be loaded.</p>
                <button type="button" className="retry" onClick={() => {
                  setDailyResult(null);
                  setAttempt((previous) => previous + 1);
                }}>Retry</button>
              </div>
            )}
            {fullyBooked && <p>All times are booked for this date.</p>}
            {schedule && (
              <div className="time-grid">
                {schedule.slots.map((slot) => {
                  const booked = isUnavailable(slot);
                  return (
                    <label className="time-option" key={slot}>
                      <input
                        type="radio"
                        name="time"
                        value={slot}
                        checked={time === slot}
                        disabled={booked}
                        onChange={() => setTime(slot)}
                      />
                      <span>{slot}{booked && <small>Booked</small>}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          <button className="book-button" type="submit" disabled={!time || saving}>
            {saving ? "Booking…" : "Book Court 1"}
          </button>
          {notice && <p className={notice.error ? "error" : "success"} role={notice.error ? "alert" : "status"}>
            {notice.text}
          </p>}
        </form>

        <section className="panel saved" aria-labelledby="saved-heading">
          <h2 id="saved-heading">Booked times</h2>
          {!schedule && <p>{loadError ? "Bookings unavailable." : date ? "Loading bookings…" : "Choose a date."}</p>}
          {schedule && bookings.length === 0 && <p>No bookings for this date.</p>}
          {bookings.length > 0 && (
            <ul>
              {bookings.map((booking) => <li key={booking.time}><time>{booking.time}</time><span>{booking.duration ?? 60} minutes · Court 1</span></li>)}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
