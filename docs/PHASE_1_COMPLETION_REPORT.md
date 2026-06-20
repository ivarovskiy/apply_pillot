# Phase 1 Completion Report

## Executive summary

ApplyPilot Phase 1 (MVP) is **functionally complete and operator-verified**. It
delivers a single-user, end-to-end flow: a user registers, builds a profile,
uploads and parses a resume, imports a vacancy and extracts its requirements, runs
a deterministic match analysis, generates and approves tailored resume/cover-letter
documents (with provenance and verification gates), renders and downloads them as
DOCX, and tracks the resulting job application through an auditable status
lifecycle. Every active entity (profile children, resumes, vacancies, matches,
documents, applications) has safe delete/archive controls. The build passes the
full automated gate (lint, typecheck, unit tests, build, formatting, dependency
boundaries, compose validity), and **live operator verification — including backend
e2e on a Docker-capable machine — has been completed** (see "Live operator
verification" below). The remaining gap is **frontend product-grade visual design
quality**, not core functionality.

All AI-adjacent behavior is deterministic and anti-fabrication-safe: document
generation is a deterministic stub, the frontend never calls AI providers directly,
and unverified user claims are manual and clearly labeled.

## Completed stages (Stage 0 → Stage 8K)

- **Stage 0** — Monorepo (pnpm + Turbo), strict TypeScript, ESLint/Prettier, Docker
  Compose (Postgres/Redis/MinIO/Adminer), Prisma toolchain, NestJS skeleton with
  `/api/v1/health`, worker entrypoint, typed frontend API client, CI + boundary checks.
- **Stage 1–2** — Domain schema (Prisma), auth (register/login/refresh/logout, JWT),
  user + profile modules.
- **Stage 3** — Resume upload (presigned PUT to storage) and parsing (queued job).
- **Stage 4** — Vacancy import and requirement extraction (normalized schema, queued job).
- **Stage 5** — Match analysis (deterministic scoring, coverage, recommendations).
- **Stage 6A–6E** — Documents: provenance/claim policy, deterministic resume and cover
  letter generation stubs, rendering (HTML/DOCX) and download foundation, review markers.
- **Stage 7A** — Applications tracker backend slice (Application/ApplicationEvent,
  status transitions, submission snapshot).
- **Stage 7B–7H** — Frontend MVP: auth UI + protected shell, Profile, Resumes,
  Vacancies, Matching, Documents, Applications tracker UI.
- **Stage 8A** — MVP polish: Overview command center, next-step logic, cross-page CTAs,
  shared UI components, demo flow doc.
- **Stage 8B** — Final QA + stabilization; one a11y fix; run instructions; QA checklist.
- **Stage 8C** — Release-prep cleanup; live E2E operator runbook; release checklist.
- **Stage 8D** — Phase 1 closure & handoff package (this report, handoff, limitations).
- **Stage 8E** — Live e2e failure-path stabilization (hermetic BullMQ keyspace; the
  invalid-output fail-closed tests pass on a clean run). _Operator-verified._
- **Stage 8F** — CORS fix so the frontend (`:5173`) can call the API (`:3000`); first UI pass.
- **Stage 8G–8H** — Design-system, light/dark theme, Ukrainian i18n + enum display mapping,
  and a frontend UX restructure (sidebar cockpit shell, workspace pages).
- **Stage 8I** — Deterministic data-quality stabilization: structured resume parsing and
  section-aware vacancy must-have/optional classification (no AI, no fabrication).
- **Stage 8J** — Application status transition fix (`DRAFT → READY → SUBMITTED`) plus
  delete/archive controls for profile children, resumes, vacancies, applications.
- **Stage 8K** — Archive controls for **matches** (soft delete + restore-on-reanalysis)
  and **generated documents** (archive-only; immutable versions preserved). _Operator-verified._

## Implemented user flow (end-to-end)

`auth → profile → resumes → vacancies → matches → documents → applications → overview → QA docs`

Each step is wired to real backend endpoints and exercised by automated tests. The
Overview page summarizes progress with status cards and a single "next recommended
step" CTA.

## Backend capabilities

NestJS (Clean Architecture; controllers thin, services hold logic, repository
pattern, DTO validation, `ApiError` envelope). Feature modules:

- `auth` — register / login / refresh (token-in-body) / logout / me; JWT guard.
- `users`, `profile` — profile, skills, experience, education, certifications.
- `resumes` — create upload (presigned), list/get, parse (queued), parse status.
- `vacancies` — import (paste/metadata), list/get, extract requirements (queued).
- `matching` — analyze match (queued), list/get, latest-for-vacancy; deterministic scoring.
- `documents` — generate resume / cover letter (deterministic), versions, approve,
  render (HTML/DOCX), download (presigned); provenance + verification gates.
- `applications` — create, list/get, status transition, events; submission snapshot.
- `jobs` — generic job status for polling; `health` — liveness.

Queued work (parse / extract / match / generate) runs in a separate **worker**
process over Redis. Storage is S3-compatible (MinIO locally).

## Frontend capabilities

React 19 + Vite + React Router with a token-based **internal design system**
(CSS variables, light/dark/system theme) and **Ukrainian-default i18n** (English
second; backend enums rendered via display mapping, never raw). A protected sidebar
"cockpit" app shell with route guards (`ProtectedRoute` / `PublicOnlyRoute`), active
nav, theme + language toggles, and a shared `TokenStore` with transparent
refresh-on-401. Pages: Login, Register, Overview, Profile, Resumes, Vacancies,
Matches, Documents, Applications — each a workspace with header, status/empty/error
states, confirmed delete/archive controls, and a `loading | ready | error` pattern
with polling cancelled on unmount. The frontend depends only on
`@applypilot/shared-types`. (Visual design quality is still being hardened —
see Stage 8M recommendation.)

## Document / provenance / approval model

Documents are generated as immutable **versions**. Each version carries a
verification status and an unverified-claim count. A version can be **approved only
when verified** with no unresolved unverified claims (gate enforced server-side).
Rendering produces an HTML/DOCX artifact and may mark a version needs-review;
download requires a rendered artifact (`fileKey`). Approved versions are what an
application links to, captured exactly in the submission snapshot.

## Anti-fabrication boundaries

- Document generation is a **deterministic stub** — no LLM invention of experience.
- The **frontend never calls AI providers directly**; AI sits behind backend flags
  where implemented.
- **User-controlled unverified claims are manual and clearly labeled**; nothing is
  fabricated automatically, and there is no recommendations-to-claims automation.
- **Non-submittable / unverified documents keep their review warnings** and cannot
  be approved.
- Provenance/claim-policy rules and approval gates are enforced in the backend.

## Application tracker behavior

An application links a vacancy with exact **approved** resume (+ optional cover
letter) document versions. Status changes follow server-enforced transition rules;
**SUBMITTED is manual tracking only — nothing is sent externally**. On submission
the backend records `appliedAt` and an immutable **submissionSnapshot** (version ids
+ content/snapshot hashes). Every change appends to an ordered, immutable event
timeline (CREATED / DOCUMENTS_LINKED / SUBMITTED / status changes).

## Render / download behavior

Render targets **DOCX and HTML** (no PDF yet). Download returns a presigned URL
opened via `window.open(..., 'noopener,noreferrer')`; it is blocked until the
version is rendered (`DOCUMENT_NOT_RENDERED`).

## Cleanup / archive controls

Every active entity can be removed from the active workspace with a confirmed,
ownership-checked action that preserves immutable history:

- **Profile children** (skills / experience / education / certifications) — hard
  delete; links are editable via the basic-profile form.
- **Resumes** — soft delete (`deletedAt`); hidden from lists/selectors; match /
  document / application references preserved.
- **Vacancies** — per-user archive (`UserVacancy.state → ARCHIVED`); the canonical,
  possibly-shared vacancy and all references are untouched.
- **Matches** — soft delete (`deletedAt`); re-running the identical analysis restores it.
- **Generated documents** — **archive-only** (`deletedAt` on the series); immutable
  `DocumentVersion` rows and submitted-application snapshots are never touched.
- **Applications** — soft delete / archive; SUBMITTED is never hard-deleted; the
  event timeline and submission snapshot stay coherent.

## Deterministic data quality

Resume parsing extracts structured **skills / experience / education /
certifications / summary** from common section headings (EN + UK) using only the
user's own text — no fabricated companies, dates or levels. Vacancy extraction is
section-aware and classifies requirements **must-have vs optional** from section +
wording (e.g. "required", "strong", "experience with", "N+ years"; "is a plus" and
"nice to have" stay optional), routing responsibilities/benefits out of the
requirements list. Match analysis then produces a meaningful score with
covered/missing requirements. All deterministic — no AI, no fabrication.

## Tests & verification status

- `pnpm turbo run lint typecheck test build` → **22/22 tasks pass**.
- Backend unit: **197 tests pass**.
- Frontend: **159 tests pass**.
- `pnpm format:check` clean · `pnpm check:boundaries` OK · `docker compose config --quiet` valid.

## Live operator verification — completed

Live verification on a Docker-capable machine has been **completed and accepted**:

- **`pnpm --filter backend test:e2e` passed**; the database migration
  (`MatchResult.deletedAt`, Stage 8K) was applied successfully.
- Manual browser flow verified end-to-end: register/login → complete profile →
  upload + parse resume (meaningful structured summary) → import + extract vacancy
  (meaningful must-have/optional) → run match (meaningful score + covered/missing) →
  generate / approve / render / download resume and cover letter → create
  application → **`DRAFT → READY → SUBMITTED`** → coherent timeline + readable
  `submissionSnapshot`.
- Cleanup/archive controls verified for profile children, resumes, vacancies,
  matches, documents and applications (items leave active lists/selectors; archived
  document series do not corrupt application history or immutable versions).
- Browser console showed no critical runtime errors.

See [`PHASE_1_FUNCTIONAL_SIGNOFF.md`](PHASE_1_FUNCTIONAL_SIGNOFF.md),
[`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md) and
[`RELEASE_PREP_CHECKLIST.md`](RELEASE_PREP_CHECKLIST.md).

## Known limitations

See [`PHASE_1_LIMITATIONS.md`](PHASE_1_LIMITATIONS.md) for the full list. Highlights:
**frontend product-grade visual/UX design is not yet approved** (the primary
remaining pre-release item — recommended as Stage 8M); no production deployment yet;
no external job-board integrations; no auto-apply; no browser automation; no real
email submission; no PDF rendering yet; URL vacancy import is metadata-only; the
frontend does not call AI directly; document generation is a deterministic stub;
unverified user claims are manual and labeled; non-submittable documents keep review
warnings.

## Out of scope (Phase 2+)

Job aggregation / scraping; automated external submission (auto-apply); browser
automation; multi-user / org features, billing, notifications; a design system
(Tailwind/shadcn); analytics beyond Overview status counts; anything that would
weaken anti-fabrication, provenance/claim-policy, approval, or transition rules.

## Recommended next step

Phase 1 functional verification is complete. The recommended next step is a focused
**UI/product polish sprint — Stage 8M: full product-grade UI/UX redesign** — to
close the one remaining gap (visual/UX design quality). Deployment preparation and
Phase 2 planning remain out of scope until that is approved; **do not start Phase 2
yet.**
