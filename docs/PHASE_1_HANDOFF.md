# Phase 1 Handoff

Practical handoff for running, demoing, and verifying the ApplyPilot MVP. For the
full narrative see [`PHASE_1_COMPLETION_REPORT.md`](PHASE_1_COMPLETION_REPORT.md).

> **Status:** Phase 1 is functionally complete and **operator-verified** (backend
> e2e passed; the Stage 8K migration was applied). The remaining gap is frontend
> product-grade visual design (recommended as Stage 8M).

## Where to start reading

1. This file — run + verify quickly.
2. [`PHASE_1_FUNCTIONAL_SIGNOFF.md`](PHASE_1_FUNCTIONAL_SIGNOFF.md) — the accepted functional sign-off.
3. [`../apps/frontend/DEMO_FLOW.md`](../apps/frontend/DEMO_FLOW.md) — the demo path.
4. [`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md) — detailed live run + troubleshooting.
5. [`RELEASE_PREP_CHECKLIST.md`](RELEASE_PREP_CHECKLIST.md) — release sign-off.
6. [`MVP_QA_CHECKLIST.md`](MVP_QA_CHECKLIST.md) — QA checklist + screenshot list.

## How to run locally (quick)

```bash
pnpm install
cp .env.example .env                                   # first time
docker compose up -d                                   # Postgres, Redis, MinIO (+ bucket)
pnpm --filter @applypilot/prisma exec prisma generate
pnpm --filter @applypilot/prisma exec prisma migrate dev      # first run / new DB
pnpm turbo run build
# then start the three processes below
```

> **Apply migrations before running after Stage 8K.** Stage 8K added a migration
> (`MatchResult.deletedAt`). On an existing database run
> `pnpm --filter @applypilot/prisma exec prisma migrate deploy` (or `migrate dev`)
> **before** starting the API/worker, or match archive will fail.

## Required running processes

| Process         | Command                              | URL / note                         |
| --------------- | ------------------------------------ | ---------------------------------- |
| Docker services | `docker compose up -d`               | Postgres `5433`, Redis, MinIO      |
| Backend API     | `pnpm --filter backend dev`          | http://localhost:3000/api/v1       |
| Worker          | `pnpm --filter backend worker:dev`   | runs parse/extract/match/generate  |
| Frontend        | `pnpm --filter frontend dev`         | http://localhost:5173              |

The **worker is required** — queued jobs stay pending without it.

## Important commands

```bash
# Automated gate (no Docker engine needed for these)
pnpm turbo run lint typecheck test build
pnpm format:check
pnpm check:boundaries
docker compose config --quiet

# Live, Docker-dependent
pnpm --filter backend test:e2e            # backend e2e (needs Postgres + Redis up)
pnpm --filter frontend test               # frontend unit/component tests
```

## Important environment variables

- Root `.env` (from `.env.example`): `DATABASE_URL` (Postgres on host **5433**),
  Redis URL, MinIO/S3 credentials + bucket, JWT secrets.
- `apps/frontend/.env` (optional; dev fallback exists):
  `VITE_API_BASE_URL=http://localhost:3000/api/v1`.
- Only `*.env.example` files are tracked; never commit real secrets.

## How to execute the demo flow

Open http://localhost:5173 with a **fresh user** and follow
[`../apps/frontend/DEMO_FLOW.md`](../apps/frontend/DEMO_FLOW.md):
register/login → profile → upload+parse resume → import+extract vacancy → run match
→ generate/approve/render/download resume → same for cover letter → create
application → **`DRAFT → READY → SUBMITTED`** → verify `appliedAt`,
`submissionSnapshot`, and the event timeline → logout and confirm `/app/*` redirects
to `/login`.

## How to verify cleanup / archive controls

Every active entity has a confirmed delete/archive action that preserves immutable
history:

- **Profile** — delete a skill/experience/education/certification (hard delete).
- **Resumes / Vacancies / Matches / Documents / Applications** — Archive removes the
  item from the active list/selectors. Archived **document** series keep their
  immutable versions and any submitted-application snapshot readable; archiving a
  **match** can be undone by re-running the identical analysis.

## How to verify jobs are working

- Watch the **worker** terminal: parse/extract/match/generate jobs should move to
  `COMPLETED`.
- A resume reaches status `PARSED`; a vacancy shows a normalized requirements
  summary; a match shows a numeric score with recommendations.
- If items stay `queued`/`PENDING`, the worker is not running — start
  `pnpm --filter backend worker:dev`.

## How to verify storage / downloads

- `docker compose run --rm minio-init mc ls local` → shows the `applypilot` bucket.
- Resume upload PUTs straight to storage via a presigned URL; the object appears in
  the bucket (browse the MinIO console at http://localhost:9001).
- For a document version: **Render** (DOCX) first, then **Download** opens the
  presigned URL. Download is blocked until a rendered `fileKey` exists.

## How to reset the dev environment safely

```bash
# Re-apply migrations + reseed (drops data; interactive confirm)
pnpm --filter @applypilot/prisma exec prisma migrate reset

# Full wipe including Docker volumes (Postgres/Redis/MinIO data)
docker compose down -v && docker compose up -d
pnpm --filter @applypilot/prisma exec prisma migrate deploy
```

## Troubleshooting

- Live run issues and a failure/fix table → [`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md) §11.
- Release sign-off and service/storage/worker checks → [`RELEASE_PREP_CHECKLIST.md`](RELEASE_PREP_CHECKLIST.md).
