import { randomUUID } from "node:crypto";

export interface Booking {
  id: string;
  artistId: string;
  date: string;
  start: string;
  end: string;
  clientName: string;
}

export interface Interval {
  start: number;
  end: number;
}

export type NewBooking = Omit<Booking, "id">;

let bookings: Booking[] = [];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h as number) * 60 + (m as number);
}

/** Busy intervals (minutes since midnight) for an artist on a date. */
export function busyIntervals(artistId: string, date: string): Interval[] {
  return bookings
    .filter((b) => b.artistId === artistId && b.date === date)
    .map((b) => ({ start: toMinutes(b.start), end: toMinutes(b.end) }));
}

/**
 * Inserts the booking unless it overlaps an existing one for the same
 * artist and date. The check and insert are synchronous (no await between),
 * so concurrent requests cannot both succeed for the same slot.
 */
export function createBooking(input: NewBooking): Booking | undefined {
  const s = toMinutes(input.start);
  const e = toMinutes(input.end);
  const conflict = busyIntervals(input.artistId, input.date).some((b) => s < b.end && b.start < e);
  if (conflict) return undefined;
  const booking: Booking = { id: randomUUID(), ...input };
  bookings.push(booking);
  return booking;
}

export function listBookings(artistId?: string, date?: string): Booking[] {
  return bookings
    .filter((b) => (artistId === undefined || b.artistId === artistId) && (date === undefined || b.date === date))
    .sort((a, b) => (a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date)));
}

export function resetBookings(): void {
  bookings = [];
}
