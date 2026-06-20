# UI Redesign Plan (Stage 8G)

Goal: turn the technically-working MVP frontend into a polished, modern SaaS
product with complete Ukrainian localization, safe enum display, and a hardened
light/dark theme — no backend/domain changes.

## Audit — raw / default UI

- Auth pages: plain card, generic inputs — needs a premium SaaS entry point.
- App shell: cramped nav, weak hierarchy — needs branded shell + toolbar.
- Overview: cards exist but read like a list — needs a dashboard composition.
- Profile/Resumes/Vacancies/Matches/Documents/Applications: generic admin forms,
  flat lists, raw selects/radios.

## Audit — untranslated strings (examples observed)

- "Import vacancy", "Generate document", "Match setup", upload/parse/approve/render
  /download actions, section headings, helper text, placeholders, filter labels.

## Audit — raw enum values shown to users

| Surface | Enum |
| --- | --- |
| Documents | `DocumentType` (RESUME/COVER_LETTER), `DocumentGenerationMode` (STRICT_VERIFIED, AGGRESSIVE_GROUNDED, USER_CONTROLLED_UNVERIFIED, ASPIRATIONAL_DRAFT), `DocumentVersionStatus`, `VerificationStatus`, `ClaimProvenance`, `ClaimPolicy` |
| Matches | `MatchRecommendationPriority` (HIGH/MEDIUM/LOW), `MatchRecommendationClaimPolicy` |
| Resumes | resume status (UPLOADED/PARSING/PARSED/PARSE_FAILED) |
| Applications | `ApplicationStatus`, `ApplicationEventType` |
| Jobs | job status (QUEUED/ACTIVE/COMPLETED/FAILED) |

## Solution

1. **Enum display layer** — `src/lib/i18n/display.ts`: `enumLabel(t, kind, value)`
   maps every enum value to a localized label (uk + en) via `enum.<kind>.<VALUE>`
   dictionary keys, plus `enumTone(kind, value)` for badge colour. The raw enum is
   never rendered; payloads/contracts are untouched.
2. **Design system** — token-based CSS (light + dark) with components: AppShell,
   AuthLayout, Button/Input/Textarea/Select/FormField, Card, PageHeader,
   SectionHeader, EmptyState, ErrorBanner, LoadingBlock, StatusBadge (localized),
   DataTable styles, MetricCard/StepCard, Callout, Pill, ThemeToggle, LanguageToggle.
3. **i18n completion** — every visible string moves to `t(...)`; Ukrainian default,
   English second; English dictionary values keep test-stable wording where tests
   assert text, otherwise human-readable labels (tests updated accordingly).
4. **Theme hardening** — intentional dark palette (not an invert), no flash (inline
   pre-paint script), no layout shift, accessible contrast.

## Page redesign targets

Auth (premium split/centered), App shell (branded top bar + pill nav + toolbar),
Overview (welcome + workflow step cards + status metric cards + next action),
Profile (sectioned workspace), Resumes (upload + status cards), Vacancies (intake
with localized import + requirements groups), Matches (analysis workspace + score
+ recommendations with claim-policy pills), Documents (generation workspace with
localized type/mode + submittable/needs-review/blocked states), Applications
(tracker with timeline + snapshot + manual-submission note).

## Tests

Update assertions that changed from raw enums/English to localized display labels
using roles/labels; never remove meaningful assertions. Provider-less test renders
use the English dictionary, so non-changed strings stay stable.
