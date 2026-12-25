import type { WorkingHours } from "./artists.js";

export const SLOT_STEP_MINUTES = 15;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h as number) * 60 + (m as number);
}

function toHHMM(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Start times every 15 minutes from opening, such that the service
 * (durationMin minutes) finishes at or before closing, skipping starts
 * whose service would overlap a busy interval (minutes since midnight).
 */
export function getSlots(
  hours: WorkingHours | undefined,
  durationMin: number,
  busy: ReadonlyArray<{ start: number; end: number }> = [],
): string[] {
  if (!hours) return [];
  const open = toMinutes(hours.start);
  const close = toMinutes(hours.end);
  const slots: string[] = [];
  for (let t = open; t + durationMin <= close; t += SLOT_STEP_MINUTES) {
    if (busy.some((b) => t < b.end && b.start < t + durationMin)) continue;
    slots.push(toHHMM(t));
  }
  return slots;
}
