# ApplyPilot

AI-powered job application platform. Monorepo managed with pnpm + Turbo.

## Prerequisites

- Node.js >= 20.11 (corepack-enabled)
- pnpm 9 (`corepack enable`)
- Docker Desktop (Compose v2+)

## Install

```bash
pnpm install
```

## Run locally (MVP)

End-to-end from a clean checkout. After the one-time setup you run four long-lived
pieces: Docker services, the API, the worker, and the frontend.

```bash
# 1. Install workspace deps
pnpm install

# 2. Start backing services (Postgres, Redis, MinIO + auto-created bucket)
cp .env.example .env                                           # first time only
docker compose up -d

# 3. Generate the Prisma client + apply migrations
pnpm --filter @applypilot/prisma exec prisma generate
pnpm --filter @applypilot/prisma exec prisma migrate deploy    # or: migrate dev --name <name>
pnpm --filter @applypilot/prisma run seed                      # optional dev user

# 4. Build shared packages (the backend runtime consumes their dist)
pnpm turbo run build

# 5. Start the API — terminal A — http://localhost:3000/api/v1
pnpm --filter backend dev

# 6. Start the worker — terminal B — runs parse/extract/match/generate jobs
pnpm --filter backend worker:dev

# 7. Start the frontend — terminal C — http://localhost:5173
cp apps/frontend/.env.example apps/frontend/.env               # optional; has a dev fallback
pnpm --filter frontend dev
```

The **worker (step 6) is required**: resume parsing, requirement extraction, and
match analysis run as queued jobs. With everything up, follow
[`apps/frontend/DEMO_FLOW.md`](apps/frontend/DEMO_FLOW.md) to exercise the full
flow with a fresh user.

### Test gates

```bash
pnpm turbo run lint typecheck test build   # full static + unit gate (frontend + backend)
pnpm --filter backend test:e2e             # backend e2e (needs Postgres + Redis running)
pnpm format:check                          # prettier
pnpm check:boundaries                      # dependency boundaries
docker compose config --quiet              # compose file is valid
```

### MVP / release docs

- [`docs/PHASE_1_HANDOFF.md`](docs/PHASE_1_HANDOFF.md) — **start here**: run, demo, and verify the MVP.
- [`docs/PHASE_1_COMPLETION_REPORT.md`](docs/PHASE_1_COMPLETION_REPORT.md) — what Phase 1 delivers and its status.
- [`apps/frontend/DEMO_FLOW.md`](apps/frontend/DEMO_FLOW.md) — manual demo path (fresh user).
- [`docs/LIVE_E2E_RUNBOOK.md`](docs/LIVE_E2E_RUNBOOK.md) — operator runbook for a live local end-to-end run (Docker required).
- [`docs/MVP_QA_CHECKLIST.md`](docs/MVP_QA_CHECKLIST.md) — QA checklist, screenshot list, known limitations.
- [`docs/RELEASE_PREP_CHECKLIST.md`](docs/RELEASE_PREP_CHECKLIST.md) — release sign-off checklist.

## Local infrastructure (Docker Compose)

All backing services run via Docker Compose. No backend/frontend containers yet — those are added in a later stage.

| Service    | Purpose                  | Host port    | Credentials / notes                  |
| ---------- | ------------------------ | ------------ | ------------------------------------ |
| postgres   | primary database (PG 16) | `5433`       | `applypilot` / `applypilot`          |
| redis      | queue + cache (Redis 7)  | `6379`       | —                                    |
| minio      | S3-compatible storage    | `9000` (API) | `minioadmin` / `minioadmin`          |
| minio      | MinIO console (web UI)   | `9001`       | open http://localhost:9001           |
| minio-init | creates the bucket       | —            | one-shot; exits after bucket created |
| adminer    | database web UI          | `8080`       | open http://localhost:8080           |

### Start

```bash
cp .env.example .env        # first time only
docker compose up -d
```

`minio-init` waits for MinIO to become healthy, then creates the `applypilot` bucket automatically.

### Verify health

```bash
docker compose ps
```

Expected: `postgres`, `redis`, `minio` show `(healthy)`; `minio-init` shows `Exited (0)`; `adminer` is `running`.

```bash
# Postgres
docker compose exec postgres pg_isready -U applypilot -d applypilot      # → accepting connections
# Redis
docker compose exec redis redis-cli ping                                 # → PONG
# MinIO bucket exists
docker compose run --rm minio-init mc ls local                           # → applypilot/
```

### Stop / reset

```bash
docker compose down            # stop, keep data volumes
docker compose down -v         # stop and DELETE all data volumes
```

Named volumes: `applypilot_postgres-data`, `applypilot_redis-data`, `applypilot_minio-data`.

> Postgres is published on host port **5433** (the container's 5432 is remapped to avoid clashing
> with a host-installed PostgreSQL). The connection string in `.env.example` already reflects this.

## Database (Prisma)

Prisma lives in `infra/prisma` (`@applypilot/prisma`) and reads `infra/prisma/.env` for `DATABASE_URL`.
Stage 0 ships a minimal `User` model only; the full schema is added in Stage 1.

```bash
# format the schema
pnpm --filter @applypilot/prisma exec prisma format
# create + apply a migration (dev)
pnpm --filter @applypilot/prisma exec prisma migrate dev --name <name>
# (re)generate the typed client
pnpm --filter @applypilot/prisma exec prisma generate
# seed an idempotent development user (dev@applypilot.local)
pnpm --filter @applypilot/prisma run seed
```

## Shared packages & build

The `packages/*` libraries are framework-free. They expose **source** for type-checking and
bundlers (`types`/`import` → `./src`) and a **built `dist`** for Node/CommonJS runtime consumers
such as the backend (`require`/`main` → `./dist`, built with `tsup`). Build them before running the
backend at runtime:

```bash
pnpm turbo run build        # builds packages (and the backend) in dependency order
```

The backend wires the framework-free `ValidatorRegistry` from `@applypilot/ai-contracts` via
`AiValidationModule`, injectable under the `VALIDATOR_REGISTRY` token. Concrete JSONB schemas are
registered in a later stage.

## Frontend (React + Vite)

The dashboard SPA lives in `apps/frontend` (React 19 + Vite). It depends only on
`@applypilot/shared-types`. Configure the API base URL via `VITE_API_BASE_URL`.

```bash
cp apps/frontend/.env.example apps/frontend/.env   # first time (optional; has a dev fallback)
pnpm --filter frontend dev                          # http://localhost:5173
```

Make sure the backend is running (`pnpm --filter backend dev`, http://localhost:3000) so the Health
page can fetch `GET /api/v1/health`.

## Stage 0 — verification

Full local verification from a clean checkout:

```bash
pnpm install
docker compose up -d                                              # postgres, redis, minio
pnpm --filter @applypilot/prisma exec prisma migrate dev --name init   # first run
pnpm --filter @applypilot/prisma run seed
pnpm turbo run build                                              # build packages + apps
node scripts/check-boundaries.mjs                                 # dependency boundaries
docker compose config --quiet                                    # compose is valid
pnpm turbo run lint typecheck test                               # static + unit gate
pnpm format:check
pnpm --filter backend test:e2e                                   # health e2e (needs DB + Redis)
```

Shorthand quality gate (no Docker/DB): `pnpm verify` runs lint, typecheck, test, build,
format check, and boundary checks. CI (`.github/workflows/ci.yml`) runs the full sequence —
install → prisma generate → migrate → boundaries → compose check → lint → typecheck → test →
build → format check → backend e2e — against Postgres/Redis service containers.

### Definition of Done (Stage 0)

- Monorepo (pnpm + Turbo), strict TypeScript, ESLint/Prettier — all green.
- Docker Compose: Postgres (host `5433`), Redis, MinIO (+ auto-created `applypilot` bucket), Adminer.
- Prisma toolchain: `generate` / `migrate` / `seed` documented and working (minimal `User` model).
- Backend (NestJS): typed zod config (fail-fast), Prisma + Redis lifecycle, global `/api/v1` prefix,
  ValidationPipe, `ApiError` exception filter, `GET /api/v1/health`, worker entrypoint (no processors).
- Validator registry injected via `AiValidationModule`; AI/storage/queue are infra stubs only.
- Frontend (React + Vite): typed API client (+ `ApiError` handling) and a Health smoke page.
- CI + dependency-boundary checks in place.

### Intentionally NOT implemented in Stage 0

Auth; profile/resumes/vacancies/matching/documents/applications modules; real queue processors or
enqueued jobs; real AI providers (OpenAI/Anthropic) or AWS/S3 business logic; concrete JSONB schemas;
any business endpoint beyond `/health`; any dashboard/auth/business UI. The Prisma schema is the
minimal `User` model only — the full Phase 1 schema arrives in Stage 1.
