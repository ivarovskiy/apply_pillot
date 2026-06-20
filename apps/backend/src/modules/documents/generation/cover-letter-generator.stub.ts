import { Injectable } from '@nestjs/common';
import {
  type DocumentContentCoverLetterV1,
  type DocumentGenerationMode,
  type MatchAnalysisV1,
  type ParsedResumeContent,
  type ResumeDocumentClaim,
  type VacancyNormalizedV1,
  claimPolicyForProvenance,
  isSubmittableMode,
} from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';
import { ClaimPolicyGate } from './claim-policy.gate';

export interface GenerateCoverLetterInput {
  parsed: ParsedResumeContent;
  normalized: VacancyNormalizedV1;
  analysis: MatchAnalysisV1 | null;
  userClaims: UserClaim[];
  mode: DocumentGenerationMode;
}

type Kind = 'fact' | 'user';
type Candidate = ResumeDocumentClaim & { kind: Kind };

const MAX_HIGHLIGHTS = 4;

/**
 * Deterministic, no-AI cover letter generator. It highlights only evidence-backed
 * matched facts (and the user's own claims when the mode allows), preserving each
 * claim's provenance. It never invents companies, titles, dates, durations,
 * certifications, education, projects, metrics, or skills, and never turns a missing
 * requirement into a fact. The ClaimPolicyGate drops anything the mode disallows.
 */
@Injectable()
export class CoverLetterGeneratorStub {
  constructor(private readonly gate: ClaimPolicyGate) {}

  generate(input: GenerateCoverLetterInput): DocumentContentCoverLetterV1 {
    const { parsed, normalized, analysis, userClaims, mode } = input;

    const matchedFactIds = new Set<string>();
    if (analysis) {
      for (const covered of analysis.covered) {
        for (const id of covered.evidenceFactIds) matchedFactIds.add(id);
      }
    }

    const orderedFacts = [...parsed.facts].sort(
      (a, b) => (matchedFactIds.has(a.id) ? 0 : 1) - (matchedFactIds.has(b.id) ? 0 : 1),
    );

    const candidates: Candidate[] = [];
    for (const fact of orderedFacts) {
      candidates.push({
        id: `tmp-fact-${fact.id}`,
        text: fact.text,
        provenance: 'VERIFIED',
        source: 'RESUME_EXTRACTION',
        claimPolicy: 'CAN_USE_IN_APPLICATION',
        evidenceFactIds: [fact.id],
        userClaimId: null,
        requirementId: null,
        kind: 'fact',
      });
    }
    for (const uc of userClaims) {
      candidates.push({
        id: `tmp-user-${uc.id}`,
        text: uc.text,
        provenance: uc.provenance,
        source: 'USER_INPUT',
        claimPolicy: claimPolicyForProvenance(uc.provenance),
        evidenceFactIds: uc.evidenceFactIds,
        userClaimId: uc.id,
        requirementId: uc.requirementId,
        kind: 'user',
      });
    }

    const { allowed } = this.gate.admit(candidates, mode);

    const highlights = allowed.filter((c) => c.kind === 'fact').slice(0, MAX_HIGHLIGHTS);
    const userHighlights = allowed.filter((c) => c.kind === 'user');

    // Final claim list = only the claims actually referenced by paragraphs.
    const referenced = [...highlights, ...userHighlights];
    referenced.forEach((claim, i) => {
      claim.id = `claim-${i + 1}`;
    });

    const role = normalized.title;
    const company = normalized.company;

    const opening = `I am writing to express my interest${role ? ` in the ${role} role` : ' in this role'}${
      company ? ` at ${company}` : ''
    }.`;
    const fit =
      highlights.length > 0
        ? `My background offers directly relevant, evidence-backed experience, including: ${highlights
            .map((c) => c.text)
            .join('; ')}.`
        : 'My background offers directly relevant experience for this role.';
    const closing =
      'Thank you for considering my application. I would welcome the opportunity to discuss how my experience matches your needs.';

    const paragraphs: DocumentContentCoverLetterV1['paragraphs'] = [
      { id: 'opening', text: opening, claimIds: [] },
      { id: 'fit', text: fit, claimIds: highlights.map((c) => c.id) },
    ];
    if (userHighlights.length > 0) {
      paragraphs.push({
        id: 'additional',
        text: `In addition, I would highlight: ${userHighlights.map((c) => c.text).join('; ')}.`,
        claimIds: userHighlights.map((c) => c.id),
      });
    }
    paragraphs.push({ id: 'closing', text: closing, claimIds: [] });

    const submittable =
      isSubmittableMode(mode) &&
      referenced.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION');

    const claims: ResumeDocumentClaim[] = referenced.map((c) => ({
      id: c.id,
      text: c.text,
      provenance: c.provenance,
      source: c.source,
      claimPolicy: c.claimPolicy,
      evidenceFactIds: c.evidenceFactIds,
      userClaimId: c.userClaimId,
      requirementId: c.requirementId,
    }));

    return {
      schemaVersion: 1,
      type: 'COVER_LETTER',
      generationMode: mode,
      submittable,
      recipient: { company, role },
      paragraphs,
      claims,
    };
  }
}
