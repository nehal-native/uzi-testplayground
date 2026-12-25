import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { resetBookings } from "../src/bookings.js";

const app = createApp();
// 2026-12-28 is a Monday (ana works 09:00-17:00), 12-27 is a Sunday.
const DATE = "2026-12-28";
const body = (o: Record<string, unknown> = {}) => ({
  artistId: "ana",
  date: DATE,
  start: "10:00",
  duration: 60,
  clientName: "Sam",
  ...o,
});
const post = (o: Record<string, unknown> = {}) => request(app).post("/bookings").send(body(o));

beforeEach(() => resetBookings());

describe("bookings", () => {
  it("creates and lists bookings sorted, with filters", async () => {
    const b = await post({ start: "13:00" });
    expect(b.status).toBe(201);
    expect(b.body).toMatchObject({ artistId: "ana", date: DATE, start: "13:00", end: "14:00", clientName: "Sam" });
    expect(typeof b.body.id).toBe("string");
    await post({ start: "09:00", duration: 30 });
    await post({ artistId: "ben", date: "2026-12-29", start: "10:00" });

    const all = await request(app).get("/bookings");
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(3);
    expect(all.body.map((x: { start: string }) => x.start)).toEqual(["09:00", "13:00", "10:00"]);
    const ana = await request(app).get("/bookings?artistId=ana");
    expect(ana.body).toHaveLength(2);
    const day = await request(app).get("/bookings?date=2026-12-29");
    expect(day.body).toHaveLength(1);
    expect(day.body[0].artistId).toBe("ben");
  });

  it.each([
    ["partial", { start: "10:30" }],
    ["partial before", { start: "09:30" }],
    ["containment", { start: "10:15", duration: 15 }],
    ["enclosing", { start: "09:00", duration: 180 }],
    ["identical", {}],
  ])("rejects overlap (%s) with 409", async (_n, o) => {
    expect((await post()).status).toBe(201);
    expect((await post(o)).status).toBe(409);
    expect((await request(app).get("/bookings")).body).toHaveLength(1);
  });

  it("allows back-to-back bookings", async () => {
    expect((await post({ start: "10:00" })).status).toBe(201);
    expect((await post({ start: "11:00" })).status).toBe(201);
    expect((await post({ start: "09:00" })).status).toBe(201);
  });

  it("removes booked times from slots only for that artist and date", async () => {
    await post();
    const slots = async (path: string) => (await request(app).get(path)).body.slots as string[];
    const ana = await slots(`/artists/ana/slots?date=${DATE}&duration=60`);
    expect(ana).not.toContain("09:15");
    expect(ana).not.toContain("10:00");
    expect(ana).not.toContain("10:45");
    expect(ana).toContain("09:00");
    expect(ana).toContain("11:00");
    expect(await slots(`/artists/caro/slots?date=${DATE}&duration=60`)).toContain("10:00");
    expect(await slots(`/artists/ana/slots?date=2026-12-29&duration=60`)).toContain("10:00");
  });

  it("returns 404 for unknown artist", async () => {
    expect((await post({ artistId: "nobody" })).status).toBe(404);
  });

  it.each([
    ["bad date", { date: "2026-02-30" }],
    ["missing date", { date: undefined }],
    ["bad start format", { start: "9:00" }],
    ["non-string start", { start: 900 }],
    ["zero duration", { duration: 0 }],
    ["string duration", { duration: "60" }],
    ["fractional duration", { duration: 1.5 }],
    ["huge duration", { duration: 1441 }],
    ["empty clientName", { clientName: "  " }],
    ["missing clientName", { clientName: undefined }],
    ["day off", { date: "2026-12-27" }],
    ["before opening", { start: "08:00" }],
    ["past closing", { start: "16:30" }],
    ["off-grid start", { start: "10:10" }],
  ])("returns 400 for %s", async (_n, o) => {
    expect((await post(o)).status).toBe(400);
  });

  it("returns 400 for malformed or non-object bodies", async () => {
    const bad = await request(app).post("/bookings").set("content-type", "application/json").send("{nope");
    expect(bad.status).toBe(400);
    expect((await request(app).post("/bookings").send([1])).status).toBe(400);
    expect((await request(app).post("/bookings")).status).toBe(400);
  });

  it("lets exactly one of 20 concurrent identical requests win", async () => {
    const res = await Promise.all(Array.from({ length: 20 }, () => post()));
    const codes = res.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(19);
    expect((await request(app).get("/bookings")).body).toHaveLength(1);
  });
});
