# Release Prep Checklist

Sign-off checklist for an ApplyPilot MVP demo/release build. Pair this with
[`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md) (how to run it live) and
[`MVP_QA_CHECKLIST.md`](MVP_QA_CHECKLIST.md) (detailed QA + screenshots).

> **Operator status (Phase 1 functional sign-off — accepted).** Backend e2e was
> **verified by the operator** and the Stage 8K migration (`MatchResult.deletedAt`)
> applied successfully; the live functional flow (`DRAFT → READY → SUBMITTED`,
> coherent timeline, readable `submissionSnapshot`) and the cleanup/archive controls
> across all entities were verified; no critical console errors. See
> [`PHASE_1_FUNCTIONAL_SIGNOFF.md`](PHASE_1_FUNCTIONAL_SIGNOFF.md). **Remaining
> pre-release risk: frontend product-grade visual/UX design is not yet approved**
> (recommended as a dedicated Stage 8M sprint) — this is a design-quality gap, not a
> functional one.

---

## 1. Automated gates

Run from the repo root; all must pass.

- [ ] `pnpm install` clean
- [ ] `pnpm turbo run lint`
- [ ] `pnpm turbo run typecheck`
- [ ] `pnpm turbo run test` (frontend + backend unit)
- [ ] `pnpm turbo run build`
- [ ] `pnpm format:check`
- [ ] `pnpm check:boundaries`
- [ ] `docker compose config --quiet`

## 2. Live E2E verification (Docker required) — operator-verified ✅

- [x] `docker compose up -d` → services `(healthy)`, `minio-init` `Exited (0)`
- [x] `pnpm --filter @applypilot/prisma exec prisma generate`
- [x] `pnpm --filter @applypilot/prisma exec prisma migrate deploy` — **apply the
      Stage 8K migration (`MatchResult.deletedAt`) before running**
- [x] API up at `http://localhost:3000/api/v1` (`/health` → ok)
- [x] Worker running (`pnpm --filter backend worker:dev`)
- [x] Frontend up at `http://localhost:5173`
- [x] `pnpm --filter backend test:e2e` green

## 3. Manual demo verification (fresh user) — operator-verified ✅

- [x] Register / login; protected routes gated
- [x] Complete profile
- [x] Upload + parse resume (reaches PARSED; meaningful structured summary)
- [x] Import vacancy + extract requirements (meaningful must-have / optional split)
- [x] Run match (meaningful score + covered / missing requirements)
- [x] Generate / approve / render / download resume (DOCX)
- [x] Generate / approve / render / download cover letter
- [x] Create application with approved versions
- [x] `DRAFT → READY → SUBMITTED`; `appliedAt` set
- [x] `submissionSnapshot` shows version ids + content/snapshot hashes
- [x] Event timeline shows CREATED / DOCUMENTS_LINKED / SUBMITTED
- [x] Logout; `/app/*` redirects to `/login`

## 3b. Cleanup / archive controls (fresh user) — operator-verified ✅

- [x] Profile child delete (skill / experience / education / certification)
- [x] Resume archive → leaves active lists/selectors
- [x] Vacancy archive → leaves active lists/selectors
- [x] Match archive → leaves previous matches (re-analysis restores)
- [x] Document archive → leaves active document list; immutable versions preserved
- [x] Application archive → submission history kept; timeline stays coherent
- [x] Archived document series do not corrupt application history or versions
- [x] No critical browser console runtime errors

## 4. Environment variables

- [ ] Root `.env` present (copied from `.env.example`)
- [ ] `apps/frontend/.env` `VITE_API_BASE_URL` → `http://localhost:3000/api/v1`
- [ ] `DATABASE_URL` reflects Postgres host port **5433**
- [ ] No secrets committed; only `.env.example` files are tracked

## 5. Docker services

- [ ] `docker compose ps` → postgres / redis / minio `(healthy)`, adminer `running`
- [ ] `docker compose exec postgres pg_isready ...` → accepting connections
- [ ] `docker compose exec redis redis-cli ping` → PONG

## 6. Storage / MinIO

- [ ] `applypilot` bucket exists (`docker compose run --rm minio-init mc ls local`)
- [ ] Resume upload PUTs straight to storage (presigned URL); object appears in bucket
- [ ] Rendered document `fileKey` resolves to a downloadable object

## 7. Worker

- [ ] Worker process running and consuming the queue
- [ ] Parse / extract / match / generate jobs reach `COMPLETED`
- [ ] Failed jobs surface a clear error in the UI (negative-path check)

## 8. Known limitations (intentional)

- No external job-board integrations; no auto-apply; no browser automation.
- No real email submission — SUBMITTED is manual tracking only.
- No PDF rendering yet (DOCX + HTML only).
- No frontend editing of parsed resume content (read-only).
- URL vacancy import is metadata-only (paste text for extraction).
- AI providers only behind backend flags where implemented; frontend never calls AI directly.
- Unverified user claims are manual and clearly labeled; nothing fabricated automatically.
- Document approval gates and application-transition rules are enforced server-side.

## 9. Out of scope (Phase 2+)

- Job aggregation / scraping.
- Automated external submission.
- Multi-user / org, billing, notifications.
- Design system (Tailwind/shadcn).
- Analytics beyond Overview status counts.

## 10. Final approval

- [x] All automated gates green (§1)
- [x] Live e2e verified on a Docker-capable machine (§2) — **operator-verified**
- [x] Manual demo completed end-to-end (§3)
- [x] Cleanup / archive controls verified (§3b)
- [ ] Demo evidence screenshots captured (see `MVP_QA_CHECKLIST.md` §4)
- [ ] Known limitations acknowledged by stakeholders (§8)
- [ ] **Frontend product-grade visual/UX design approved** — _open; recommended as
      Stage 8M. This is the remaining pre-release risk; functional behavior is signed off._
- [ ] Sign-off: ******\_\_\_\_****** (name / date)
