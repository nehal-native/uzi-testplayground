export interface WorkingHours {
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

export interface Artist {
  id: string;
  name: string;
  /** Keyed by weekday, 0 = Sunday .. 6 = Saturday. A missing weekday is a day off. */
  workingHours: Partial<Record<number, WorkingHours>>;
}

const weekdays = (days: number[], hours: WorkingHours): Partial<Record<number, WorkingHours>> =>
  Object.fromEntries(days.map((d) => [d, hours]));

export const artists: readonly Artist[] = [
  { id: "ana", name: "Ana", workingHours: weekdays([1, 2, 3, 4, 5], { start: "09:00", end: "17:00" }) },
  { id: "ben", name: "Ben", workingHours: weekdays([2, 3, 4, 5, 6], { start: "10:00", end: "18:00" }) },
  { id: "caro", name: "Caro", workingHours: weekdays([1, 3, 5], { start: "08:00", end: "14:00" }) },
];

export function findArtist(id: string): Artist | undefined {
  return artists.find((a) => a.id === id);
}
