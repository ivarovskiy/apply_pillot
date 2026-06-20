import { Injectable } from '@nestjs/common';
import {
  type DocumentContentResumeV1,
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

export interface GenerateResumeInput {
  parsed: ParsedResumeContent;
  normalized: VacancyNormalizedV1;
  analysis: MatchAnalysisV1 | null;
  userClaims: UserClaim[];
  mode: DocumentGenerationMode;
}

type Kind = 'summary' | 'fact' | 'user';
type Candidate = ResumeDocumentClaim & { kind: Kind };

const EDU = /\b(bachelor|master|phd|ph\.d|b\.?sc|m\.?sc|university|college|degree|diploma)\b/i;
const CERT = /\b(certified|certificate|certification|credential)\b/i;

/**
 * Deterministic, no-AI resume document generator. It only ever:
 *  - surfaces VERIFIED facts already extracted from the resume (evidence-backed),
 *  - safely rewords a verified summary as INFERRED_FROM_VERIFIED,
 *  - passes through the user's own manually-entered claims (provenance preserved).
 * It never invents companies, titles, dates, years, certifications, education,
 * projects, or skills, and never converts a missing requirement into a fact.
 * The ClaimPolicyGate then drops anything the chosen mode does not allow.
 */
@Injectable()
export class ResumeDocumentGeneratorStub {
  constructor(private readonly gate: ClaimPolicyGate) {}

  generate(input: GenerateResumeInput): DocumentContentResumeV1 {
    const { parsed, normalized, analysis, userClaims, mode } = input;

    const matchedFactIds = new Set<string>();
    if (analysis) {
      for (const covered of analysis.covered) {
        for (const id of covered.evidenceFactIds) matchedFactIds.add(id);
      }
    }
    const vacancyKeywords = new Set<string>();
    for (const req of normalized.requirements) {
      for (const keyword of req.keywords) vacancyKeywords.add(keyword.toLowerCase());
    }

    const candidates: Candidate[] = [];

    // Verified summary (safe inference over verified facts), first.
    const orderedFacts = [...parsed.facts].sort(
      (a, b) => (matchedFactIds.has(a.id) ? 0 : 1) - (matchedFactIds.has(b.id) ? 0 : 1),
    );
    if (parsed.summary && parsed.summary.trim().length > 0 && orderedFacts.length > 0) {
      candidates.push({
        id: 'tmp-summary',
        text: parsed.summary.trim(),
        provenance: 'INFERRED_FROM_VERIFIED',
        source: 'GENERATOR',
        claimPolicy: 'CAN_USE_IN_APPLICATION',
        evidenceFactIds: orderedFacts.slice(0, 3).map((f) => f.id),
        userClaimId: null,
        requirementId: null,
        kind: 'summary',
      });
    }

    // Verified resume facts (matched-to-vacancy first), evidence-backed.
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

    // User's own manually-entered claims (provenance preserved, never relabelled).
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
    allowed.forEach((claim, i) => {
      claim.id = `claim-${i + 1}`;
    });

    let itemSeq = 0;
    const item = (claim: Candidate) => ({
      id: `item-${(itemSeq += 1)}`,
      text: claim.text,
      claimIds: [claim.id],
    });

    const facts = allowed.filter((c) => c.kind === 'fact');
    const isSkill = (text: string) =>
      text
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .some((tok) => vacancyKeywords.has(tok));

    const sections = [] as DocumentContentResumeV1['sections'];
    const push = (id: string, title: string, claims: Candidate[]) => {
      if (claims.length > 0) sections.push({ id, title, items: claims.map(item) });
    };

    push(
      'summary',
      'Summary',
      allowed.filter((c) => c.kind === 'summary'),
    );
    push(
      'skills',
      'Skills',
      facts.filter((c) => !EDU.test(c.text) && !CERT.test(c.text) && isSkill(c.text)),
    );
    push(
      'experience',
      'Experience',
      facts.filter((c) => !EDU.test(c.text) && !CERT.test(c.text) && !isSkill(c.text)),
    );
    push(
      'education',
      'Education',
      facts.filter((c) => EDU.test(c.text)),
    );
    push(
      'certifications',
      'Certifications',
      facts.filter((c) => !EDU.test(c.text) && CERT.test(c.text)),
    );
    push(
      'additional',
      'Additional User Claims',
      allowed.filter((c) => c.kind === 'user'),
    );

    const submittable =
      isSubmittableMode(mode) && allowed.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION');

    const claims: ResumeDocumentClaim[] = allowed.map((c) => ({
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
      type: 'RESUME',
      generationMode: mode,
      submittable,
      sections,
      claims,
    };
  }
}
