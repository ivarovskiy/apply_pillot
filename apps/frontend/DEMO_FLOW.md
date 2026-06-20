# ApplyPilot — MVP Demo Flow

A manual, end-to-end walkthrough of the Phase 1 MVP. No secrets are required;
use throwaway credentials. Run the backend stack first.

## Prerequisites

- Backend API at `http://localhost:3000/api/v1`
- Docker stack up (`docker compose up -d --wait`): Postgres, Redis, MinIO
- Worker process running (so parse/extract/match jobs complete)
- Frontend at `http://localhost:5173` (`pnpm --filter frontend dev`)

## Demo path

1. **Register / login** — open the app, register a new user (e.g.
   `demo+<random>@example.test` / a 10+ char password). You land on `/app/overview`.
2. **Overview** — the command center shows status cards and a **Next recommended
   step**. Follow the CTA as you progress.
3. **Complete profile** — go to **Profile**, add a headline, location, summary,
   and a skill/experience. Save.
4. **Upload a resume** — go to **Resumes**, choose a small PDF or DOCX, click
   **Upload** (bytes go straight to storage via the presigned URL).
5. **Parse the resume** — click **Parse**; status moves UPLOADED → PARSING →
   PARSED, then a parsed summary appears.
6. **Import a vacancy** — go to **Vacancies**, paste a job description (≥ 20
   chars), click **Import vacancy**.
7. **Extract requirements** — click **Extract requirements**; wait for the
   normalized requirements summary (counts + must-have/optional).
8. **Run match analysis** — go to **Matches**, select the parsed resume and the
   normalized vacancy, click **Analyze match**.
9. **Review score & recommendations** — see the score (with a label), covered vs
   missing requirements, and deterministic recommendations (HIGH first). Note the
   claim-policy labels (e.g. "Learning / coaching only").
10. **Generate a resume document** — go to **Documents**, type RESUME, mode
    `AGGRESSIVE_GROUNDED`, pick the resume/vacancy/match, click **Generate**.
11. **Approve the resume document** — in the version panel, click **Approve**
    (verified versions only).
12. **Render & download DOCX** — choose DOCX, **Render**, then **Download** (opens
    the presigned URL in a new tab).
13. **Generate a cover letter** — switch type to COVER_LETTER, **Generate**.
14. **Approve / render / download the cover letter** — same as the resume.
15. **Create an application** — go to **Applications**, pick the vacancy and the
    approved resume version (optional approved cover letter), add a note,
    **Create application** (it appears as READY).
16. **Move to SUBMITTED** — open the application, set status to **SUBMITTED** with
    a note. This is **manual tracking only — nothing is sent externally**.
17. **Confirm timeline & snapshot** — the detail panel shows `appliedAt` and a
    **submissionSnapshot** (exact version ids + content/snapshot hashes); the
    timeline shows CREATED / DOCUMENTS_LINKED / SUBMITTED. Optionally advance to
    INTERVIEW and watch the timeline update.

## Reset / logout

- Log out and confirm protected routes (e.g. `/app/overview`) redirect to
  `/login`.
- For a clean run, register a fresh user (data is per-user).
