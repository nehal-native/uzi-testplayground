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

- `src/app.ts`: Express app (`GET /health`)
- `src/server.ts`: entrypoint that starts the HTTP server
- `test/`: tests
- `dist/`: build output
