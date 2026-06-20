# Phase 1 Limitations

Intentional limitations of the ApplyPilot MVP. These are deliberate Phase 1 scope
boundaries, not defects.

## Release / operations

- **Frontend product-grade visual/UX design is not yet approved** — Phase 1 is
  functionally complete and operator-verified, but the visual/UX polish is the one
  remaining pre-release item (recommended as a dedicated **Stage 8M** redesign
  sprint). This is a design-quality gap, not a functional defect.
- **No production deployment yet** — local-only run (Docker Compose + dev processes).
- **Live backend e2e requires a Docker-capable machine** — the e2e suite and the live
  browser run need Postgres + Redis + MinIO. This run has been **completed and
  accepted by the operator** (see
  [`PHASE_1_FUNCTIONAL_SIGNOFF.md`](PHASE_1_FUNCTIONAL_SIGNOFF.md)); re-running it
  remains a Docker-dependent step (see [`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md)).

## Product scope

- **No external job-board integrations.**
- **No auto-apply.**
- **No browser automation.**
- **No real email submission** — SUBMITTED is manual tracking only; nothing is sent
  externally.
- **No PDF rendering yet** — documents render to DOCX and HTML only.
- **URL vacancy import is metadata-only** — paste the job description text to extract
  requirements.

## AI / anti-fabrication

- **The frontend does not call AI directly** — AI sits behind backend flags where
  implemented.
- **Document generation is a deterministic stub** — no LLM invention of experience.
- **User-controlled unverified claims are manual and clearly labeled** — nothing is
  fabricated automatically; there is no recommendations-to-claims automation.
- **Non-submittable documents keep their review warnings** and cannot be approved
  until verified.

## Out of scope (Phase 2+)

Job aggregation / scraping; automated external submission; multi-user / org features,
billing, notifications; a design system (Tailwind/shadcn); analytics beyond Overview
status counts; anything weakening anti-fabrication, provenance/claim-policy,
document-approval, or application-transition rules.
