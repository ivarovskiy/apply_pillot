# MVP QA & Release-Readiness Checklist

Phase 1 MVP: aggregate-free, single-user flow from profile → resume → vacancy →
match → documents → application tracking. Use this checklist to produce
MVP demo / release evidence and to confirm the build is release-ready.

---

## 1. Prerequisites

- Node.js ≥ 20.11, pnpm 9 (`corepack enable`)
- Docker Desktop (Compose v2+) running
- Backing services up: Postgres (host `5433`), Redis, MinIO (+ `applypilot` bucket)
- Migrations applied (`prisma migrate deploy`)
- Four processes running:
  - API — `http://localhost:3000/api/v1` (`pnpm --filter backend dev`)
  - Worker — `pnpm --filter backend worker:dev`
  - Frontend — `http://localhost:5173` (`pnpm --filter frontend dev`)
  - Docker services — `docker compose up -d`

See the root `README.md` → **Run locally (MVP)** for the full sequence.

---

## 2. Automated verification commands

Run from the repo root; all must pass.

```bash
pnpm install
docker compose up -d
pnpm --filter @applypilot/prisma exec prisma generate
pnpm --filter backend lint
pnpm --filter backend typecheck
pnpm --filter backend test
pnpm --filter backend test:e2e          # needs Postgres + Redis up
pnpm --filter frontend lint
pnpm --filter frontend typecheck
pnpm --filter frontend test
pnpm --filter frontend build
pnpm turbo run lint typecheck test build
pnpm format:check
pnpm check:boundaries
docker compose config --quiet
```

Latest local result (this checkout):

| Gate                                   | Result                              |
| -------------------------------------- | ----------------------------------- |
| `turbo run lint typecheck test build`  | 22/22 tasks pass                    |
| backend unit (`backend test`)          | 36 suites / 176 tests pass          |
| frontend (`frontend test`)             | 18 files / 149 tests pass           |
| `format:check`                         | clean                               |
| `check:boundaries`                     | OK                                  |
| `docker compose config --quiet`        | valid                               |
| `backend test:e2e`                     | run on a host with the Docker stack |

> `test:e2e` requires a live Postgres + Redis; run it on a machine with the Docker
> engine running.

---

## 3. Manual QA checklist (fresh user)

Follow `apps/frontend/DEMO_FLOW.md`. Tick each:

- [ ] Register a new user; land on `/app/overview`.
- [ ] Log out and back in; session persists across reload (token refresh works).
- [ ] Overview cards reflect current data; **Next recommended step** updates as you progress.
- [ ] Complete profile (headline, location, summary, a skill/experience).
- [ ] Upload a PDF/DOCX resume (bytes go straight to MinIO via the presigned PUT).
- [ ] Parse the resume; status UPLOADED → PARSING → PARSED; parsed summary shows.
- [ ] Import a vacancy (paste text).
- [ ] Extract requirements; normalized summary (counts, must-have/optional) shows.
- [ ] Run match analysis; score, coverage, missing requirements, recommendations show.
- [ ] Generate a resume document; approve it (verified versions only).
- [ ] Render DOCX; download DOCX (opens the presigned URL).
- [ ] Generate a cover letter; approve; render; download.
- [ ] Create an application linking the approved resume (+ optional cover) versions.
- [ ] Move the application to SUBMITTED (manual tracking only — nothing is sent externally).
- [ ] Verify `appliedAt` is set.
- [ ] Verify the `submissionSnapshot` (exact version ids + content/snapshot hashes).
- [ ] Verify the event timeline (CREATED / DOCUMENTS_LINKED / SUBMITTED).
- [ ] Log out; confirm `/app/*` routes redirect to `/login`.

Cross-cutting checks:

- [ ] Active nav link is highlighted on each page.
- [ ] Empty states show helpful CTAs to the previous step.
- [ ] Loading placeholders appear while data loads.
- [ ] API errors render as consistent error banners (e.g. invalid transition, docs not approved).
- [ ] Non-submittable/unverified document versions keep their review warning and cannot be approved.

---

## 4. Screenshot checklist (product / stakeholder demo evidence)

Capture, in order (for release evidence or a stakeholder demo):

1. Login / Register screen
2. Overview dashboard (status cards + next step)
3. Profile page (completed)
4. Resume upload + list + parsed summary
5. Vacancy import + requirements summary
6. Match score / coverage / recommendations
7. Documents generation form
8. Resume document preview (with verification status)
9. Cover letter preview
10. Render/download result (DOCX opened)
11. Applications list + detail
12. Application timeline + submissionSnapshot
13. Test command results (`turbo run ... test`, frontend/backend counts)
14. Docker services running (`docker compose ps`) — optional but useful

---

## 5. Known limitations (intentional for the MVP)

- No external job-board integrations.
- No auto-apply.
- No browser automation.
- No real email submission — SUBMITTED is **manual tracking only**.
- No PDF rendering yet (DOCX + HTML only).
- No frontend editing of parsed resume content (read-only parsed view).
- URL vacancy import is metadata-only (paste the description text for extraction).
- AI providers exist only behind backend flags where already implemented; the
  frontend never calls AI providers directly.
- User-controlled unverified claims are manual and clearly labeled; nothing is
  fabricated automatically.
- Non-submittable documents keep their review warnings; approval gates are enforced
  server-side.

---

## 6. Intentionally out of scope (Phase 2+)

- Job aggregation / scraping pipelines.
- Automated application submission to external systems.
- Multi-user / org features, billing, notifications.
- A design system (Tailwind/shadcn) — the MVP uses plain CSS.
- Analytics dashboards beyond simple Overview status counts.
- Anything that would weaken anti-fabrication, provenance/claim-policy, document
  approval, or application-transition rules.
