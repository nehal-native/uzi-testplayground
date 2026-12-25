import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const get = (path: string) => request(createApp()).get(path);

// 2026-12-27 is a Sunday, 12-28 Monday, 12-29 Tuesday.
describe("GET /artists/:id/slots", () => {
  it("returns 15-minute starts inside working hours", async () => {
    const res = await get("/artists/ana/slots?date=2026-12-28&duration=60");
    expect(res.status).toBe(200);
    expect(res.body.artist).toBe("ana");
    expect(res.body.date).toBe("2026-12-28");
    expect(res.body.duration).toBe(60);
    const slots: string[] = res.body.slots;
    expect(slots.slice(0, 5)).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00"]);
    expect(slots.at(-1)).toBe("16:00");
    expect(slots).toHaveLength(29);
  });

  it("supports a 50-minute service; last slot is the last start finishing by closing", async () => {
    const ana = await get("/artists/ana/slots?date=2026-12-28&duration=50");
    expect(ana.body.duration).toBe(50);
    expect(ana.body.slots.slice(0, 3)).toEqual(["09:00", "09:15", "09:30"]);
    expect(ana.body.slots.at(-1)).toBe("16:00"); // 16:15 would end 17:05

    const ben = await get("/artists/ben/slots?date=2026-12-29&duration=50");
    expect(ben.body.slots.at(-1)).toBe("17:00"); // 17:15 would end 18:05

    const caro = await get("/artists/caro/slots?date=2026-12-28&duration=50");
    expect(caro.body.slots.at(-1)).toBe("13:00"); // 13:15 would end 14:05
  });

  it("allows a service finishing exactly at closing, not later", async () => {
    const exact = await get("/artists/ana/slots?date=2026-12-28&duration=480");
    expect(exact.body.slots).toEqual(["09:00"]);
    const over = await get("/artists/ana/slots?date=2026-12-28&duration=481");
    expect(over.status).toBe(200);
    expect(over.body.slots).toEqual([]);
    const max = await get("/artists/ana/slots?date=2026-12-28&duration=1440");
    expect(max.status).toBe(200);
    expect(max.body.slots).toEqual([]);
  });

  it("returns no slots on a day off", async () => {
    const sun = await get("/artists/ana/slots?date=2026-12-27&duration=30");
    expect(sun.status).toBe(200);
    expect(sun.body.slots).toEqual([]);
    const ben = await get("/artists/ben/slots?date=2026-12-28&duration=30");
    expect(ben.status).toBe(200);
    expect(ben.body.slots).toEqual([]);
  });

  it("returns 404 for an unknown artist, before validating params", async () => {
    expect((await get("/artists/zed/slots?date=2026-12-28&duration=30")).status).toBe(404);
    expect((await get("/artists/zed/slots?duration=abc")).status).toBe(404);
  });

  it.each([
    ["duration=0"],
    ["duration=1441"],
    ["duration=abc"],
    ["duration=1.5"],
    ["duration=1e2"],
    ["duration=50abc"],
    ["duration="],
    ["duration=50&duration=60"],
  ])("returns 400 for bad duration (%s)", async (q) => {
    const res = await get(`/artists/ana/slots?date=2026-12-28&${q}`);
    expect(res.status).toBe(400);
  });

  it("returns 400 when duration is missing", async () => {
    expect((await get("/artists/ana/slots?date=2026-12-28")).status).toBe(400);
  });

  it.each([[""], ["date=2026-2-3"], ["date=2026-02-30"], ["date=2026-02-29"], ["date=abc"]])(
    "returns 400 for bad date (%s)",
    async (q) => {
      const res = await get(`/artists/ana/slots?${q}&duration=30`);
      expect(res.status).toBe(400);
    },
  );

  it("accepts a real leap day", async () => {
    // 2028-02-29 is a Tuesday
    const res = await get("/artists/ana/slots?date=2028-02-29&duration=30");
    expect(res.status).toBe(200);
    expect(res.body.slots[0]).toBe("09:00");
  });
});
