import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { busyIntervals, createBooking, listBookings } from "./bookings.js";
import { findArtist } from "./artists.js";
import { getSlots } from "./slots.js";

const MAX_DURATION_MINUTES = 1440;

/** Returns the weekday (0 = Sunday) of a real YYYY-MM-DD date, or undefined. */
function parseWeekday(date: unknown): number | undefined {
  if (typeof date !== "string") return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return undefined;
  }
  return dt.getUTCDay();
}

function parseDuration(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return undefined;
  return parseDurationNumber(Number(value));
}

function parseDurationNumber(n: unknown): number | undefined {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return undefined;
  return n <= MAX_DURATION_MINUTES ? n : undefined;
}

function toHHMM(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function createApp(): Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.get("/artists/:id/slots", (req, res) => {
    const artist = findArtist(req.params.id);
    if (!artist) {
      res.status(404).json({ error: "Artist not found" });
      return;
    }
    const weekday = parseWeekday(req.query.date);
    if (weekday === undefined) {
      res.status(400).json({ error: "date must be a valid YYYY-MM-DD date" });
      return;
    }
    const duration = parseDuration(req.query.duration);
    if (duration === undefined) {
      res.status(400).json({ error: `duration must be a whole number of minutes from 1 to ${MAX_DURATION_MINUTES}` });
      return;
    }
    res.status(200).json({
      artist: artist.id,
      date: req.query.date,
      duration,
      slots: getSlots(artist.workingHours[weekday], duration, busyIntervals(artist.id, req.query.date as string)),
    });
  });

  app.post("/bookings", (req, res) => {
    const body: unknown = req.body;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      res.status(400).json({ error: "body must be a JSON object" });
      return;
    }
    const { artistId, date, start, duration: rawDuration, clientName } = body as Record<string, unknown>;
    const artist = typeof artistId === "string" ? findArtist(artistId) : undefined;
    if (!artist) {
      res.status(404).json({ error: "Artist not found" });
      return;
    }
    const weekday = parseWeekday(date);
    if (weekday === undefined) {
      res.status(400).json({ error: "date must be a valid YYYY-MM-DD date" });
      return;
    }
    const duration = parseDurationNumber(rawDuration);
    if (duration === undefined) {
      res.status(400).json({ error: `duration must be a whole number of minutes from 1 to ${MAX_DURATION_MINUTES}` });
      return;
    }
    if (typeof start !== "string" || !/^\d{2}:\d{2}$/.test(start)) {
      res.status(400).json({ error: "start must be HH:MM" });
      return;
    }
    if (typeof clientName !== "string" || clientName.trim() === "") {
      res.status(400).json({ error: "clientName must be a non-empty string" });
      return;
    }
    if (!getSlots(artist.workingHours[weekday], duration).includes(start)) {
      res.status(400).json({ error: "start is outside the artist's working hours" });
      return;
    }
    const [h, m] = start.split(":").map(Number);
    const end = toHHMM((h as number) * 60 + (m as number) + duration);
    const booking = createBooking({ artistId: artist.id, date: date as string, start, end, clientName: clientName.trim() });
    if (!booking) {
      res.status(409).json({ error: "Time slot is already booked" });
      return;
    }
    res.status(201).json(booking);
  });

  app.get("/bookings", (req, res) => {
    const artistId = typeof req.query.artistId === "string" ? req.query.artistId : undefined;
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    res.status(200).json(listBookings(artistId, date));
  });

  // Malformed JSON bodies (and other body-parser errors) become JSON 4xx responses.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const status = (err as { status?: number }).status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      res.status(status).json({ error: "Invalid request body" });
      return;
    }
    next(err);
  });

  return app;
}
