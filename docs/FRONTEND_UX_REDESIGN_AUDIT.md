# Frontend UX Redesign Audit & Plan (Stage 8M)

> **Stage 8M — full product-grade UI/UX redesign from scratch.** This document is
> **planning only**; no UI is implemented in this step. Implementation is a separate,
> explicitly-requested task.
>
> **Hard scope boundaries (unchanged from the stage brief).** Frontend / UI / UX
> only. Do **not** change backend, API, or business logic; do **not** change the
> Prisma schema; do **not** change auth / match / document / application rules; do
> **not** weaken claim provenance or document-approval safety; do **not** start Phase
> 2, deployment, vacancy aggregation, scraping, job-board integrations, auto-apply,
> browser automation, real email submission, or fake-experience generation.
>
> **Honest starting point.** The frontend is already functional and was given a first
> design pass in Stages 8G ([`UI_REDESIGN_PLAN.md`](UI_REDESIGN_PLAN.md)) and 8H (see
> Appendix A below): there is a token-based light/dark/system theme, a sidebar
> "cockpit" shell, an enum display layer, ~780 i18n keys, and a shared component set
> (`WorkspaceHeader`, `Stepper`, `StatCard`, `Callout`, `Chip`, `StatusBadge`,
> `EmptyState`, `ErrorBanner`, `LoadingBlock`, …). Stage 8M is therefore an
> **elevation to product-grade quality and a structural rebuild of the styling/
> component layer**, not a green-field from nothing. This audit reflects the **current
> (post-8H) reality**, not the original raw MVP.

---

## 1. Current UI problems

Grounded in the current code (`apps/frontend/src/styles.css`, `components/`, `pages/`,
`features/`, `lib/i18n`, `lib/theme`):

**Styling architecture**

- **One 1,185-line global stylesheet** ([`styles.css`](../apps/frontend/src/styles.css))
  with **global element selectors** — `button {…}`, `form div {…}`, `table {…}`,
  `section {…}`, `input/select/textarea {…}`. This is fragile: every `<button>` is a
  primary button by default, form layout is driven by `form div`, and markup is
  coupled to the global cascade via stringly-typed class names. It does not scale to a
  product-grade surface and is collision-prone.
- **Ad-hoc spacing & type scale**: dozens of hardcoded rem values (`0.55rem`,
  `1.15rem`, `1.75rem`, …). Only `--space: 1rem` exists as a token and is barely used.
  No typographic scale, elevation scale, z-index scale, or motion tokens.
- **Two overlapping header components** (`PageHeader` and `WorkspaceHeader`) used
  inconsistently across pages.

**Interaction & feedback**

- **Destructive confirms use the native `window.confirm`** (`ConfirmButton`) — not
  on-brand, not styleable, not fully accessible, and jarring.
- **No feedback/toast system**: archive/delete/approve actions succeed silently and
  rely on a list refresh; the user gets no confirmation of success or failure surface.
- **Loading is bare text** ("Loading…") — no skeletons; full-page loaders replace the
  whole workspace instead of loading sections in place.

**Accessibility**

- Hamburger is a literal `☰` glyph; the menu scrim is a bare `<button>`; some state is
  carried by **color alone** (badges) without an icon/text affordance.
- **No skip-to-content link**; `<nav aria-label="Main">` is hardcoded English.
- The `<html lang>` attribute is **not switched** when the language toggle changes,
  so assistive tech and the document language fall out of sync with the UI.
- Theme is applied in a React effect after mount → **possible theme flash (FOUC)** on
  first paint.

**i18n gaps (concrete leaks despite ~780 keys)**

- Hardcoded `"Loading…"` in [`ProtectedRoute`](../apps/frontend/src/routes/ProtectedRoute.tsx),
  [`PublicOnlyRoute`](../apps/frontend/src/routes/PublicOnlyRoute.tsx),
  [`DocumentsPage`](../apps/frontend/src/pages/DocumentsPage.tsx),
  [`ApplicationsPage`](../apps/frontend/src/pages/ApplicationsPage.tsx), and as the
  `LoadingBlock` default.
- English error fallbacks routed to the user: `"Failed to load profile/resumes/
  vacancies/match data/documents/applications"`, `"Failed to generate document"`.
- Hardcoded `aria-label="Main"` in the shell.

**Visual maturity**

- Matches and Applications render as **admin-style tables**; on mobile they collapse to
  block stacks that **drop the column headers** (no per-cell labels).
- Empty states are generic boxes; no illustration, weak hierarchy.
- Dark mode is functional but the palette/elevation is utilitarian rather than designed.

**Net:** the app *works* and is themable and localized, but it reads as a competent
internal tool rather than a polished, trustworthy consumer product. The fragile global
stylesheet is the main structural blocker to leveling up.

## 2. Target product experience

ApplyPilot should feel like a **calm, confident, AI-assisted job-application
cockpit** — trustworthy (because it never fabricates), guided (the
profile → resume → vacancy → match → documents → application journey is always
legible), and polished (consistent spacing, type, motion, and state handling).

Experience principles:

- **Guided, not empty** — every surface tells the user the one next best action.
- **Trust by design** — provenance, verification, and "manual-only submission" are
  surfaced clearly; safety states (needs-review, blocked-approval) are visually
  unmistakable. No redesign may soften these signals.
- **Consistent system** — one spacing/type/color/motion language, one set of
  primitives, one pattern for loading/empty/error.
- **Calm density** — information-rich without clutter; generous whitespace, clear
  hierarchy, restrained color used for meaning.
- **Bilingual-first** — Ukrainian default, English parity, zero leaked literals,
  correct document `lang`.
- **Accessible** — WCAG AA contrast, full keyboard paths, visible focus, reduced-motion
  support, color never the sole signal.

## 3. New information architecture

Keep the proven journey IA (it tests well and matches the domain) and sharpen it:

- **Primary nav (sidebar cockpit):** Overview · Profile · Resumes · Vacancies ·
  Matches · Documents · Applications — unchanged set, restyled. Add a **persistent
  "next step" affordance** and a compact journey-progress indicator.
- **Page anatomy (standardized):** every workspace = `WorkspaceHeader` (title +
  subtitle + primary action) → optional guidance `Callout`/`Stepper` → primary work
  area composed of `Panel`/`Card` blocks → secondary/list area with consistent
  loading/empty/error states.
- **Detail interactions:** prefer in-place panels and accessible dialogs over native
  prompts; selection/detail (match result, document version, application detail) read
  as side panels or focused cards rather than raw stacked sections.
- **Global regions:** skip-link → sidebar (nav + brand + user + theme/lang) → topbar
  (mobile) → workspace → toast region (new, polite live region).

No routes are added or removed; this is a presentation/composition change only.

## 4. Page-by-page redesign plan

For each page: **frontend-only** restyle/compose; same data, same API calls, same
data-testids and accessible roles/labels that tests depend on (e.g.
`current-user-email`, `match-score`, `recommendations-list`).

- **Auth (Login/Register)** — premium split layout: value proposition + trust
  statement on one side, focused auth card on the other; language/theme controls;
  inline validation; Ukrainian default. (`AuthLayout` already exists — restyle.)
- **Overview** — true dashboard: greeting, journey **Stepper**, single **next-action**
  callout, status **StatCards** (profile/resume/vacancy/match/documents/applications),
  each linking to its workspace. Replace ad-hoc hero with a designed header.
- **Profile** — completeness summary + sectioned cards (basic info, skills as chips,
  experience/education/certifications as entry cards) with in-place add/edit/remove and
  accessible confirm dialogs.
- **Resumes** — upload panel + resume cards with status badges; parsed-summary panel
  showing structured skills/experience/education/certifications; clear PARSING/PARSED/
  FAILED states.
- **Vacancies** — manual-intake workspace: a **Phase-1 explanation callout** (manual
  import now; aggregation is Phase 2, not built — see §9), paste/URL-metadata method
  cards, import form, vacancy cards, grouped requirements with must-have vs optional
  emphasis (localized, no raw enums).
- **Matches** — analysis workspace: prerequisites callout, resume×vacancy selector,
  **score card** with plain-language explanation, covered vs missing requirement
  columns, recommendation cards with localized priority/claim-policy. Reframe the raw
  table as richer cards while keeping the `match-score` / `recommendations-list` hooks.
- **Documents** — document studio: generation panel (localized type/mode), document
  cards with version list, version preview panel, **approval/verification state made
  visually unmistakable**, render/download actions, and a prominent **non-submittable /
  needs-review / blocked** callout. Approval gates and provenance copy must remain
  exactly as strict.
- **Applications** — tracker: create-from-approved-versions card, application cards,
  **status pipeline** (DRAFT → READY → SUBMITTED → …), event **Timeline**, readable
  **submission snapshot**, and the **manual-submission** note. Archive control retained.

## 5. Component system plan

Replace the global-selector stylesheet with an explicit, layered component system.
**Approach decision to confirm at implementation:** CSS Modules (component-scoped,
zero runtime, fits the current plain-CSS + Vite setup and keeps the frontend's
`@applypilot/shared-types`-only boundary) layered over a **tokens stylesheet**;
global element selectors are reduced to resets + token defaults only.

- **Foundation:** `tokens.css` — color (semantic + state), spacing scale, type scale,
  radius, elevation/shadow, z-index, motion/duration, focus ring. Light/dark via
  `:root[data-theme]`.
- **Primitives:** `Button` (primary/secondary/ghost/danger + size + loading),
  `Input`/`Textarea`/`Select`/`Field` (label, hint, error, required), `Badge`/`Pill`,
  `Chip`, `Card`, `Panel`, `Callout`, `Skeleton`, `Spinner`, `Dialog`/`Modal`
  (accessible, focus-trapped — replaces `window.confirm`), `Tooltip`, `Toast` +
  toast provider (new), `Icon`.
- **Patterns:** `AppShell` (sidebar + topbar + workspace + skip-link + toast region),
  `WorkspaceHeader` (consolidate `PageHeader`/`WorkspaceHeader` into one),
  `Stepper`, `StatCard`, `DataTable`/responsive list, `Timeline`, `EmptyState`,
  `ErrorState` (with retry), `LoadingState`/skeletons, `ConfirmDialog`,
  `StatusBadge` (localized + iconified), `ThemeToggle`, `LanguageToggle`.
- **Migration:** introduce tokens + primitives first, then migrate page-by-page,
  keeping every existing test green (roles/labels/testids preserved). Net deletion of
  brittle global selectors as components absorb them.

## 6. i18n completion plan

Goal: **zero leaked user-facing English literals**, Ukrainian default with full English
parity, and correct document language.

- Replace hardcoded literals: route `Loading…` (routes, pages, `LoadingBlock` default),
  the `"Failed to load …"` / `"Failed to generate …"` error fallbacks, and
  `aria-label="Main"` through `t()` with new keys (uk + en).
- **Switch `<html lang>`** when the active language changes (a11y + correctness).
- Keep the **enum display layer** (`enumLabel`/`enumTone`) the single source for backend
  enums; never render raw enum values; never send localized labels as payloads.
- Keep English dictionary values **test-stable** where tests assert visible text
  (provider-less renders fall back to English); update assertions to roles/labels only
  where copy intentionally changes.
- Add a **lint/grep guard** (script or test) that scans JSX for visible English string
  literals (outside brand names, file names, and `data-*`) so leaks can't regress.

## 7. Light / dark / system theme plan

Build on the existing `ThemeProvider` (light/dark/system, persisted, OS-following —
keep it) and harden:

- **No flash (FOUC):** add a tiny **pre-paint inline script** in `index.html` that sets
  `data-theme` from storage/OS before first paint, so the React effect only syncs
  afterward.
- **Token depth:** expand semantic tokens — surface levels, borders, elevation, focus,
  and state colors (ok/info/warn/danger/neutral) — designed per mode, not an inversion.
- **Contrast:** target WCAG AA for text and UI; verify badges/callouts/score visuals in
  both modes; ensure **color is never the only signal** (pair with icon/label).
- **Motion:** add motion tokens and honor `prefers-reduced-motion` (disable non-essential
  transitions/animations).
- **Toggle:** keep light/dark/**system** options; reflect resolved theme on `<html>`;
  ensure no layout shift on switch.

## 8. Empty / error / loading states plan

Standardize three states on **every async surface**, applied **per section** (so partial
data still renders) rather than replacing the whole page:

- **Loading** — `Skeleton` placeholders that match the eventual layout (cards, table
  rows, panels); a `Spinner` only for inline/button-level waits. Retire bare
  "Loading…" text.
- **Empty** — `EmptyState` with a short explanation and a **primary CTA** to the next
  step in the journey (e.g. "No resumes yet → Upload résumé"). Localized, friendly,
  never a blank box.
- **Error** — `ErrorState` with a **localized** message (backend `ApiError` message when
  present, localized fallback otherwise) and a **Retry** action; non-blocking where
  possible. Action failures (archive/approve/etc.) surface via **Toast** instead of
  failing silently.

Consistency: one component per state, one set of tokens, identical placement in the page
anatomy from §3.

## 9. Vacancy intake — Phase 1 manual vs Phase 2 aggregation (explicit)

- **Phase 1 (now): manual vacancy intake.** The user **pastes the job description text**
  (or stores **URL metadata only**); the backend deterministically extracts and
  classifies requirements. There is **no aggregation, scraping, or job-board
  integration**, and Stage 8M must not add any.
- **Phase 2 (future, not built): automatic aggregation** from job boards/sources *may*
  be added later.
- **UX implication:** the Vacancies page states this honestly via a callout and labels
  the feature **"manual vacancy import"**, so it never reads like a broken aggregator,
  while the IA leaves conceptual room (a future "Sources" notion) without implying it
  exists today. This is presentation only — no aggregation behavior is implied or built.

---

## Success criteria (for the later implementation step)

- Cohesive product-grade visual system (tokens + primitives + patterns); the global
  `styles.css` god-file is decomposed into scoped, token-driven styles.
- No leaked English literals; `<html lang>` tracks the language; enum display intact.
- Light/dark/system with no flash, AA contrast, reduced-motion support.
- Uniform loading(skeleton)/empty(CTA)/error(retry) on every async surface; toast
  feedback for actions; accessible in-app confirm dialogs replace `window.confirm`.
- **All existing tests still pass** (roles/labels/testids preserved); automated gate
  green (`lint typecheck test build`, `format:check`, `check:boundaries`,
  `docker compose config --quiet`).
- **No backend/schema/rule/provenance/approval changes; no Phase 2 work.**

## Out of scope for Stage 8M

Backend/API/domain changes; Prisma schema changes; any change to auth/match/document/
application/approval/provenance rules; Phase 2; deployment; vacancy aggregation;
scraping; job-board integrations; auto-apply; browser automation; real email
submission; LLM runtime generation; fake-experience generation.

## Recommended sequence (when implementation is approved)

1. Tokens + theme hardening (no-flash, scales, reduced-motion).
2. Primitives (Button/Field/Card/Dialog/Toast/Skeleton) + replace `window.confirm`.
3. Shell (skip-link, localized nav, `<html lang>`, toast region).
4. Page-by-page migration (Overview → Profile → Resumes → Vacancies → Matches →
   Documents → Applications), keeping tests green each step.
5. i18n leak sweep + guard; loading/empty/error standardization.
6. Full automated gate + accessibility/contrast pass.

---

## Appendix A — superseded Stage 8H audit (historical)

The prior Stage 8H audit (which planned the cockpit shell, Stepper, StatCards, and i18n
restructure that are now **already implemented**) is retained here for history. Its
"current problems" describe the **pre-8H** state, not today's.

- **Problems (pre-8H):** raw admin-like `heading + form/list` pages; flat pill nav;
  incomplete Ukrainian i18n (Profile, summaries, helper text); technical enum leakage
  (e.g. `SKILL`); weak hierarchy (no hero/stepper); no guided flow; empty pages; dark
  mode read like an admin panel.
- **Target:** AI-assisted job-application cockpit; guided profile → resume → vacancy →
  match → documents → application; each page a focused workspace with hero, primary
  action, and contextual guidance.
- **IA:** persistent sidebar cockpit; per-page `WorkspaceHeader`; cards/panels over raw
  forms.
- **Plan / components / i18n / vacancy model:** see Stages 8G
  [`UI_REDESIGN_PLAN.md`](UI_REDESIGN_PLAN.md) and 8H — delivered: cockpit shell,
  `WorkspaceHeader`, `Stepper`, `StatCard`, `Callout`, `Chip`, enum display layer,
  light/dark/system theme, and the bulk of Ukrainian i18n. Stage 8M builds on top of
  this delivered foundation.
