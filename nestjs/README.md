# Catalog & Orders API

REST API for a product catalog and orders, built with NestJS, Prisma and PostgreSQL.

## Stack

- NestJS 11 + TypeScript 6
- PostgreSQL + Prisma 7 (pg driver adapter)
- Redis (analytics cache)
- JWT auth (passport-jwt)
- class-validator for request validation
- Jest for unit tests

## Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

This starts PostgreSQL, Redis and the API. Migrations are applied automatically
on container start. The API listens on `http://localhost:3000` with the global
prefix `/api`.

Optional seed data (one user and a few products):

```bash
npm install
npm run db:seed   # uses DATABASE_URL from the environment
```

## Local run (without Docker for the app)

```bash
npm install
docker compose up -d postgres redis   # or point DATABASE_URL/REDIS_URL elsewhere
npx prisma migrate deploy
npm run db:seed
npm run start:dev
```

## Configuration

All settings come from environment variables (see `.env.example`):

| Variable | Description |
| --- | --- |
| `PORT` | HTTP port (default 3000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | JWT signing |
| `WEBHOOK_URL` | Endpoint notified on order status change (optional) |
| `WEBHOOK_RETRIES`, `WEBHOOK_RETRY_DELAY_MS` | Retry policy |
| `ANALYTICS_CACHE_TTL` | Analytics cache TTL in seconds |

## API

Base path: `/api`. Endpoints marked 🔒 require a `Bearer` token.

### Auth

| Method | Path | Body |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, password }` |
| POST | `/auth/login` | `{ email, password }` → `{ accessToken }` |

### Products

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/products` | create |
| GET | `/products` | `?category=&page=&limit=` |
| GET | `/products/:id` | |
| PATCH | `/products/:id` | partial update |
| DELETE | `/products/:id` | |

### Orders

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/orders` | 🔒 create, reserves stock |
| GET | `/orders` | list |
| GET | `/orders/:id` | |
| PATCH | `/orders/:id/status` | 🔒 `{ status }`, also used to cancel |

### Analytics

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/analytics/top-products` | top 5 by order count, last 30 days, cached |

Example:

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"password123"}' | jq -r .accessToken)

curl -X POST localhost:3000/api/orders \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"<id>","quantity":2}]}'
```

## Reservation model

Each product carries two counters:

- `stock` — physical units in the warehouse;
- `reserved` — units held by orders that are still `pending`.

Available to sell is `stock - reserved`. Status transitions drive stock:

| Transition | Effect |
| --- | --- |
| create order → `pending` | `reserved += qty` |
| `pending` → `confirmed` | `stock -= qty`, `reserved -= qty` (final write-off) |
| `pending` → `cancelled` | `reserved -= qty` (release) |
| `confirmed` → `cancelled` | `stock += qty` (return written-off units) |
| `confirmed` → `shipped` → `done` | no stock movement |

Reservation runs inside a transaction. Validation builds the order from a
current snapshot, and the actual reserve is a conditional
`UPDATE ... WHERE stock - reserved >= qty`: if it matches no row (a parallel
order took the units first) the transaction is rolled back with `409`. This
keeps two concurrent orders from overselling the same stock.

## Webhook

On every status change a `POST` is sent to `WEBHOOK_URL` with
`{ orderId, oldStatus, newStatus, timestamp }`. Delivery runs in the background
with up to `WEBHOOK_RETRIES` attempts and an increasing delay. Failures are
logged and never block or roll back the status change.

## Tests

```bash
npm test
```

Unit tests cover the reservation logic and the status state machine
(`test/*.spec.ts`): availability checks, duplicate-line merging, the concurrent
oversell guard, allowed/forbidden transitions and the stock effect of each one.

## Notes and assumptions

- Order **cancellation** is done through `PATCH /orders/:id/status` with
  `status: cancelled` rather than a separate endpoint — the state machine
  handles it in one place. Cancellation is allowed from `pending` and
  `confirmed` only; once `shipped` the goods have left the warehouse.
- "Top products by order count" is read as the number of distinct
  (non-cancelled) orders containing the product in the last 30 days; ties are
  broken by total quantity.
- The analytics cache is TTL-based and not invalidated on writes, so a new
  order is reflected within `ANALYTICS_CACHE_TTL` seconds. Redis is treated as
  optional: if it is down the endpoint still answers, just without caching.
- Monetary values use SQL `DECIMAL` and are serialized as strings to avoid
  floating-point drift.
