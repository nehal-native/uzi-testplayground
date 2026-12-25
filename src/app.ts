import express, { type Express } from "express";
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
  const n = Number(value);
  return n <= MAX_DURATION_MINUTES ? n : undefined;
}

export function createApp(): Express {
  const app = express();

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
      slots: getSlots(artist.workingHours[weekday], duration),
    });
  });

  return app;
}
