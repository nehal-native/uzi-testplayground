# uzi-testplayground

A base Express + TypeScript API, with a `GET /health` endpoint and tests.

## Prerequisites

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`
- npm

## Setup

```sh
npm ci
```

This installs the dependencies from the committed `package-lock.json`.

## Run

```sh
npm start
```

This builds the project to `dist/` and then starts the server. The server listens on the `PORT` environment variable (default `3000`) and logs `Server listening on http://localhost:<PORT>`.

```sh
PORT=4000 npm start
```

Check that it is up:

```sh
curl http://localhost:3000/health
# {"status":"ok"}
```

## Artist free slots

```sh
curl "http://localhost:3000/artists/ana/slots?date=2026-12-28&duration=50"
# {"artist":"ana","date":"2026-12-28","duration":50,"slots":["09:00","09:15", ... ,"16:00"]}
```

`GET /artists/:id/slots?date=YYYY-MM-DD&duration=<minutes>`

- Sample artists (in-memory): `ana` (Mon-Fri 09:00-17:00), `ben` (Tue-Sat 10:00-18:00), `caro` (Mon/Wed/Fri 08:00-14:00).
- `duration` is the service length: any whole number of minutes from 1 to 1440.
- `slots` are start times (`HH:MM`) every 15 minutes from opening. A service may finish exactly at closing but not after it.
- A day off (or a service longer than the working day) returns `200` with `"slots": []`.
- Unknown artist: `404`. Invalid or missing `date` or `duration`: `400`.
- Times are the artist's local wall-clock time; bookings and holidays are not considered.

## Bookings

`POST /bookings` creates a booking. Body: `artistId`, `date` (`YYYY-MM-DD`),
`start` (`HH:MM`, must be an available start within working hours),
`duration` (number of minutes, 1 to 1440) and `clientName`.
Responses: `201` with the booking, `400` for invalid input or a start outside
working hours, `404` for an unknown artist, `409` if it overlaps an existing
booking for that artist and date (back-to-back bookings are allowed).

```sh
curl -X POST localhost:3000/bookings -H 'content-type: application/json' \
  -d '{"artistId":"ana","date":"2026-12-28","start":"10:00","duration":60,"clientName":"Sam"}'
```

`GET /bookings` lists bookings sorted by date and start, optionally filtered
with `?artistId=` and `?date=`:

```sh
curl 'localhost:3000/bookings?artistId=ana&date=2026-12-28'
```

Booked times no longer appear in `GET /artists/:id/slots`. Bookings are kept
in memory and lost on restart.

## Development

```sh
npm run dev
```

Runs the server from `src/server.ts` in watch mode (`tsx watch`).

## Tests

```sh
npm test
```

Runs the tests in `test/` with vitest and supertest.

## Typecheck

```sh
npm run typecheck
```

## Project layout

- `src/app.ts`: Express app (`GET /health`, `GET /artists/:id/slots`, `POST`/`GET /bookings`)
- `src/artists.ts`: in-memory sample artists and working hours
- `src/bookings.ts`: in-memory booking store
- `src/slots.ts`: free-slot calculation
- `src/server.ts`: entrypoint that starts the HTTP server
- `test/`: tests
- `dist/`: build output
