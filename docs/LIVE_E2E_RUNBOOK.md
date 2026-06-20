# Live Local E2E Runbook

Operator guide for a real end-to-end verification of the ApplyPilot MVP on a
machine with **Docker available**. It brings up the backing services, the API, the
worker, and the frontend, then walks the full product flow and the automated e2e
suite.

> If you only need the demo steps, see [`apps/frontend/DEMO_FLOW.md`](../apps/frontend/DEMO_FLOW.md).
> For the release sign-off, see [`RELEASE_PREP_CHECKLIST.md`](RELEASE_PREP_CHECKLIST.md).

---

## 1. Prerequisites

- Node.js ≥ 20.11, pnpm 9 (`corepack enable`)
- **Docker Desktop running** (Compose v2+)
- Free host ports: `3000` (API), `5173` (frontend), `5433` (Postgres),
  `6379` (Redis), `9000`/`9001` (MinIO API/console), `8080` (Adminer)
- A small sample resume file (`.pdf` or `.docx`) for the upload step

---

## 2. Terminals to keep open

| Terminal | Process            | Command                              | URL                              |
| -------- | ------------------ | ------------------------------------ | -------------------------------- |
| A        | API (NestJS)       | `pnpm --filter backend dev`          | http://localhost:3000/api/v1     |
| B        | Worker (jobs)      | `pnpm --filter backend worker:dev`   | —                                |
| C        | Frontend (Vite)    | `pnpm --filter frontend dev`         | http://localhost:5173            |

Docker services run detached (`-d`), so they don't need a dedicated terminal.

---

## 3. One-time setup

```bash
pnpm install
cp .env.example .env                                   # root env (first time only)
cp apps/frontend/.env.example apps/frontend/.env       # optional; has a dev fallback
```

---

## 4. Start Docker services

```bash
docker compose up -d
docker compose ps
```

Expected: `postgres`, `redis`, `minio` show `(healthy)`; `minio-init` shows
`Exited (0)`; `adminer` is `running`.

Quick service checks:

```bash
docker compose exec postgres pg_isready -U applypilot -d applypilot   # → accepting connections
docker compose exec redis redis-cli ping                             # → PONG
docker compose run --rm minio-init mc ls local                       # → applypilot/
```

---

## 5. Run migrations

```bash
pnpm --filter @applypilot/prisma exec prisma generate
pnpm --filter @applypilot/prisma exec prisma migrate dev             # apply schema
pnpm --filter @applypilot/prisma run seed                            # optional dev user
```

### Reset the local dev database

When you want a clean slate (drops data, re-applies all migrations, re-seeds):

```bash
pnpm --filter @applypilot/prisma exec prisma migrate reset           # interactive confirm
```

Full wipe including volumes (Postgres/Redis/MinIO data):

```bash
docker compose down -v && docker compose up -d
pnpm --filter @applypilot/prisma exec prisma migrate deploy
```

---

## 6. Build shared packages

```bash
pnpm turbo run build      # backend runtime consumes packages' dist
```

---

## 7. Start API, worker, frontend

```bash
# Terminal A
pnpm --filter backend dev
# Terminal B
pnpm --filter backend worker:dev
# Terminal C
pnpm --filter frontend dev
```

Sanity check the API:

```bash
curl -s http://localhost:3000/api/v1/health     # → { "status": "ok", ... }
```

The **worker (Terminal B) is required** — resume parsing, requirement extraction,
and match analysis run as queued jobs and will stay pending without it.

---

## 8. Automated test gates

```bash
pnpm turbo run lint typecheck test build         # full static + unit gate
pnpm format:check
pnpm check:boundaries
docker compose config --quiet
```

### Backend e2e (needs Postgres + Redis up)

```bash
pnpm --filter backend test:e2e
```

The e2e suite boots its own in-process worker and uses an **isolated BullMQ
keyspace prefix** (`BULLMQ_PREFIX=applypilot-e2e`), so it is hermetic: a separate
`worker:dev` process on the same Redis (default `bull` prefix) will neither be
required nor interfere with it. You do **not** need to stop `worker:dev` to run
the e2e suite, and it will not steal the e2e failure-path jobs.

### Frontend tests

```bash
pnpm --filter frontend test
```

---

## 9. Manual demo flow

Open http://localhost:5173 and complete, with a **fresh user**:

1. Register / login → land on `/app/overview`.
2. Complete profile (headline, location, summary, a skill/experience).
3. Upload a PDF/DOCX resume, then **Parse** it (UPLOADED → PARSING → PARSED).
4. Import a vacancy (paste text), then **Extract requirements**.
5. Run **match analysis**; review score, coverage, missing requirements, recommendations.
6. Generate → approve → render (DOCX) → download the **resume** document.
7. Generate → approve → render → download the **cover letter**.
8. Create an application linking the approved resume (+ optional cover) versions.
9. Move the application to **SUBMITTED** (manual tracking only — nothing is sent externally).
10. Verify `appliedAt`, the `submissionSnapshot` (version ids + hashes), and the
    event timeline (CREATED / DOCUMENTS_LINKED / SUBMITTED).
11. Log out; confirm `/app/*` redirects to `/login`.

---

## 10. Expected success indicators

- `docker compose ps` → services `(healthy)`, `minio-init` `Exited (0)`.
- `GET /api/v1/health` → `{ "status": "ok" }`.
- Worker logs show jobs moving to `COMPLETED` for parse/extract/match/generate.
- Resume reaches `PARSED`; vacancy shows a normalized requirements summary.
- Match shows a numeric score with coverage and recommendations.
- Document versions can be approved only when verified; render then download opens a DOCX.
- Application shows `appliedAt`, a `submissionSnapshot`, and an ordered timeline.
- `pnpm turbo run lint typecheck test build` → all tasks pass.
- `pnpm --filter backend test:e2e` → green.

---

## 11. Common failures and fixes

| Symptom                                             | Likely cause / fix                                                                              |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `docker compose` cannot connect / pipe not found    | Docker Desktop engine not running — start Docker Desktop, retry.                                 |
| API fails to start, DB connection refused           | Services not up or wrong port. `docker compose ps`; Postgres is on host **5433**. Check `.env`. |
| Jobs stuck `queued`/`PENDING`, resume never parses  | Worker (Terminal B) not running — start `pnpm --filter backend worker:dev`.                      |
| `prisma migrate` errors about drift                 | Run `prisma migrate reset` (dev) or wipe volumes: `docker compose down -v && up -d`.            |
| Upload fails / network error to storage             | MinIO not healthy or bucket missing. `docker compose run --rm minio-init mc ls local`.          |
| Download does nothing                               | Render the version first (DOCX); download is blocked until `fileKey` exists.                    |
| Frontend can't reach API (CORS/404)                 | Check `VITE_API_BASE_URL` in `apps/frontend/.env` points to `http://localhost:3000/api/v1`.     |
| `test:e2e` fails immediately                        | Postgres/Redis not up; bring the stack up first.                                                |
| Port already in use (3000/5173/5433)                | Stop the conflicting process or remap via env (`POSTGRES_PORT`, Vite `--port`).                 |

---

## 12. Shutdown

```bash
# Ctrl-C terminals A, B, C
docker compose down            # stop services, keep data
docker compose down -v         # stop services and delete all data volumes
```
