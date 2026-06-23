# Stage 8N — Frontend Operator Smoke Test (Real Browser)

> **Status: runbook only — NOT yet executed.** A real browser smoke test must be run
> by the operator on a Docker-capable machine. The Stage 8M redesign is **not**
> visually/operator-approved until this checklist is completed and the findings are
> recorded below. Nothing in the build environment ran a browser.

This validates the Stage 8M redesigned frontend across the full Phase 1 journey
(themes, i18n, accessibility, dialogs/toasts, responsive layout) without changing any
backend, schema, or domain/safety behavior.

Pair with [`PHASE_1_HANDOFF.md`](PHASE_1_HANDOFF.md) and
[`LIVE_E2E_RUNBOOK.md`](LIVE_E2E_RUNBOOK.md).

---

## 1. Prerequisites

- Node + pnpm installed; repo dependencies installed (`pnpm install`).
- **Docker engine running** (Postgres + Redis + MinIO).
- Root `.env` present (copy from `.env.example`); `apps/frontend/.env` optional
  (`VITE_API_BASE_URL=http://localhost:3000/api/v1`).
- A modern Chromium/Firefox browser with DevTools.

## 2. Local startup commands

```bash
pnpm install
cp .env.example .env                                           # first time only
docker compose up -d                                           # Postgres :5433, Redis, MinIO (+ bucket)
pnpm --filter @applypilot/prisma exec prisma generate
# Database / migration reminder: apply migrations BEFORE starting the API/worker.
# Stage 8K added the MatchResult.deletedAt migration — required for match archive.
pnpm --filter @applypilot/prisma exec prisma migrate deploy    # (or `migrate dev` on a fresh DB)
pnpm turbo run build
```

Then start the **three processes** (separate terminals):

| Process         | Command                              | URL / note                         |
| --------------- | ------------------------------------ | ---------------------------------- |
| Docker services | `docker compose up -d`               | Postgres `5433`, Redis, MinIO      |
| Backend API     | `pnpm --filter backend dev`          | http://localhost:3000/api/v1       |
| Worker          | `pnpm --filter backend worker:dev`   | runs parse/extract/match/generate  |
| Frontend        | `pnpm --filter frontend dev`         | http://localhost:5173 (Vite)       |

The **worker is required** — parse/extract/match/generate jobs stay pending without it.

## 3. Test account setup

- Open http://localhost:5173 with a **fresh user** (incognito recommended).
- Register a new account (e.g. `smoke+<date>@test.local` / a ≥8-char password).
- Keep DevTools **Console** open throughout and watch for errors/warnings.
- Storage keys used by the UI: `applypilot.theme` (`light|dark|system`),
  `applypilot.locale` (`uk|en`). Clear them to reset theme/language between runs.

---

## 4. Manual checklist

Record each row: **P** (pass) / **F** (fail) / **N/A**, with a note. Default UI
language is **Ukrainian** — verify Ukrainian first, then switch to English.

### 4.1 Auth

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| A1 | Register | Lands on `/app` authenticated; user email shown in sidebar | | |
| A2 | Logout | Returns to `/login` | | |
| A3 | Login | Lands on `/app` | | |
| A4 | Visit `/app/*` while logged out | Redirected to login | | |
| A5 | Visit `/login` while logged in | Redirected to app | | |
| A6 | Ukrainian default | Auth shows Увійти / Електронна пошта / Пароль / Створити акаунт | | |
| A7 | Switch to English | Auth shows Log in / Email / Password / Create account | | |
| A8 | Trust statement | "never invents jobs, skills, or dates" (uk equivalent) visible on auth aside | | |
| A9 | Theme light/dark/system | Toggle updates immediately; reload keeps choice; no flash (FOUC) | | |

### 4.2 Shell / accessibility

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| S1 | Sidebar nav | All 7 links present; active link highlighted | | |
| S2 | Topbar (mobile) | Hamburger opens/closes the drawer; scrim closes it | | |
| S3 | Skip-to-content | Tab from page load reveals "Skip to content"; activating it focuses main | | |
| S4 | Keyboard focus | Visible focus ring on links/buttons/inputs via Tab | | |
| S5 | Nav label | Sidebar nav has a localized accessible name (not hardcoded "Main") | | |
| S6 | Toast region | Action toasts appear bottom-right and auto-dismiss | | |
| S7 | One h1 per page | Each workspace has a single page `<h1>`; no duplicate-name headings | | |

### 4.3 Overview

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| O1 | Dashboard loads | Skeleton → content (no bare "Loading…") | | |
| O2 | Current user | Email shown in sidebar | | |
| O3 | Journey / progress | Stepper reflects completed/current steps | | |
| O4 | Next-best-action | One clear recommended next step + CTA | | |
| O5 | Status cards link | Each card opens the correct workspace | | |
| O6 | Honest Phase-1 note | "You add vacancies manually… never auto-applies" (uk) visible | | |

### 4.4 Profile

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| P1 | Add/update basic info | Save shows "Profile saved." | | |
| P2 | Add skill | Skill appears as a chip | | |
| P3 | Delete skill | In-app **ConfirmDialog** (NOT native confirm) → confirm → removed → toast | | |
| P4 | Add / delete experience | Entry card adds; delete via ConfirmDialog → toast | | |
| P5 | Add / delete education | As above | | |
| P6 | Add / delete certification | As above | | |
| P7 | No native confirm | No browser `confirm()` popup anywhere | | |

### 4.5 Resumes

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| R1 | Upload resume (PDF/DOCX) | "Uploaded …"; appears in list | | |
| R2 | Parse | Status moves UPLOADED → PARSING → PARSED (localized labels, no raw enum) | | |
| R3 | Parsed summary | Skills/experience/education/cert counts + name shown | | |
| R4 | Archive | ConfirmDialog ("Confirm archive") → removed → toast | | |
| R5 | No native confirm | None | | |

### 4.6 Vacancies

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| V1 | Manual paste import | Vacancy card appears | | |
| V2 | URL (metadata only) | URL stored; extraction explains metadata-only honestly | | |
| V3 | Extract requirements | Status updates; requirements summary appears | | |
| V4 | Must-have vs nice-to-have | Two localized groups with requirement texts | | |
| V5 | Archive | ConfirmDialog → removed → toast | | |
| V6 | Honest Phase-1 note | Manual-intake callout; **no** aggregation/scraping/sync/auto-apply wording | | |

### 4.7 Matches

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| M1 | Select resume + vacancy | Selectors populated (parsed resume, normalized vacancy) | | |
| M2 | Analyze match | Score card with score / 100 + label | | |
| M3 | Covered / missing | Two grouped lists; missing must-have highlighted | | |
| M4 | Recommendations | Cards with localized priority + claim-policy pills | | |
| M5 | Archive match | ConfirmDialog → removed from previous matches → toast | | |
| M6 | No claim fabrication | Recommendations are advisory only; no button turns them into verified claims | | |

### 4.8 Documents

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| D1 | Generate resume / cover letter | Version panel appears (prereqs: parsed resume + match) | | |
| D2 | Preview | Resume sections / cover paragraphs render | | |
| D3 | Render | "Rendered as DOCX." | | |
| D4 | Download | Opens presigned URL in new tab (rendered versions only) | | |
| D5 | Approval gate | Verified version approves; **not-verified cannot be approved** | | |
| D6 | Safety states | review-warning / approve-warning visible for needs-review/blocked; **not softened** | | |
| D7 | Archive | ConfirmDialog → removed → toast | | |
| D8 | No silent approval | Unverified/unverified-claim version is never silently approvable | | |

### 4.9 Applications

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| AP1 | Create from approved versions | Only APPROVED versions selectable; created + listed | | |
| AP2 | DRAFT → READY → SUBMITTED | Status select offers only valid next status; updates succeed | | |
| AP3 | Invalid transition blocked | Disallowed transition shows a clear error | | |
| AP4 | Timeline | CREATED / DOCUMENTS_LINKED / SUBMITTED readable (localized) | | |
| AP5 | submissionSnapshot | Version ids + content/snapshot hashes readable after submit | | |
| AP6 | Manual-submission note | "Submitting only records that you applied manually…" visible | | |
| AP7 | Archive | ConfirmDialog → removed → toast | | |
| AP8 | No auto-apply/email | Nothing sent externally; no email/auto-apply UI | | |

### 4.10 Responsive / visual

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| RV1 | Desktop (~1280px) | Sidebar + workspace layout intact | | |
| RV2 | Tablet (~800px) | Sidebar collapses to drawer + topbar | | |
| RV3 | Mobile (~390px) | Single-column cards; tables collapse to block rows | | |
| RV4 | Light theme | Readable contrast everywhere | | |
| RV5 | Dark theme | Designed palette (not inverted); readable contrast | | |
| RV6 | System theme | Follows OS; updates live on OS change | | |
| RV7 | Dialogs | Centered, focus-trapped, Esc closes, overlay click cancels | | |
| RV8 | Toasts | Bottom-right, stack, auto-dismiss | | |
| RV9 | Loading states | Skeletons (not bare text) | | |
| RV10 | Empty states | Friendly + a CTA to the next step | | |
| RV11 | Error states | Localized message + Retry (e.g. stop the API and retry) | | |

### 4.11 Localization

| # | Check | Expected | Result | Note |
|---|-------|----------|:------:|------|
| L1 | Ukrainian default | No obvious English leaks on the main surfaces | | |
| L2 | English mode | Full English parity | | |
| L3 | No raw enums | No SCREAMING_SNAKE values shown to the user | | |
| L4 | Zod validation copy | Messages like "Invalid email" may still be English — **record as i18n debt**, not a blocker unless in core polished UI | | |

---

## 5. Findings log

Record each issue with a severity. Severities: **blocker** / **high** / **medium** /
**low** / **visual-polish** / **i18n-debt**.

| ID | Area | Severity | Description | Repro | Screenshot |
|----|------|----------|-------------|-------|------------|
| F-1 | | | | | |
| F-2 | | | | | |

## 6. Result summary (operator to fill)

- Overall: ☐ PASS ☐ PASS-WITH-FINDINGS ☐ FAIL
- Blockers: ____
- High: ____ · Medium: ____ · Low: ____ · Visual-polish: ____ · i18n-debt: ____
- Tester / date: ____________________
- Browser / OS: ____________________

## 7. Known acceptable exceptions

- **Shared Zod validation messages** (e.g. "Invalid email") are still English in
  Ukrainian mode — pre-existing **i18n debt**, not a blocker unless surfaced in core
  polished UI.
- **PDF rendering** is not supported (DOCX + HTML only) — by design.
- **URL vacancy import is metadata-only** — by design (Phase 1 manual intake).

## 8. After the smoke test

- **Passes clean** → recommend **Stage 8O: Phase 1 UI sign-off docs**.
- **Findings exist** → recommend **Stage 8M.7: visual/UX fixes** (frontend-only),
  scoped to the recorded findings.
- **Deployment prep** only if the operator explicitly approves it later.
