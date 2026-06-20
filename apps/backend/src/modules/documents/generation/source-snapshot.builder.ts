import { Injectable } from '@nestjs/common';
import { hashCanonical } from '@applypilot/ai-contracts';
import type {
  DocumentGenerationMode,
  MatchAnalysisV1,
  ParsedResumeContent,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';

export interface SourceSnapshotInput {
  userId: string;
  resumeId: string;
  vacancyId: string;
  matchResultId: string;
  generationMode: DocumentGenerationMode;
  profile: unknown | null;
  parsedContent: ParsedResumeContent;
  normalized: VacancyNormalizedV1;
  matchAnalysis: MatchAnalysisV1 | null;
  userClaims: UserClaim[];
}

export interface BuiltSnapshot {
  snapshot: Record<string, unknown>;
  snapshotHash: string;
}

/**
 * Deterministic provenance record of everything the generated document drew from.
 * The snapshot hash is computed over the source identities + content hashes only —
 * `createdAt` is intentionally excluded, so the same inputs always hash identically.
 */
@Injectable()
export class SourceSnapshotBuilder {
  build(input: SourceSnapshotInput): BuiltSnapshot {
    const userClaims = [...input.userClaims]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((c) => ({
        id: c.id,
        text: c.text,
        provenance: c.provenance,
        source: c.source,
        evidenceFactIds: c.evidenceFactIds,
        requirementId: c.requirementId,
      }));

    const core = {
      userId: input.userId,
      resumeId: input.resumeId,
      vacancyId: input.vacancyId,
      matchResultId: input.matchResultId,
      generationMode: input.generationMode,
      profileFactsHash: input.profile ? hashCanonical(input.profile) : 'none',
      parsedResumeHash: hashCanonical(input.parsedContent),
      vacancyNormalizedHash: hashCanonical(input.normalized),
      matchAnalysisHash: input.matchAnalysis ? hashCanonical(input.matchAnalysis) : 'none',
      userClaimsHash: hashCanonical(userClaims),
      sourceIds: {
        userId: input.userId,
        resumeId: input.resumeId,
        vacancyId: input.vacancyId,
        matchResultId: input.matchResultId,
        userClaimIds: userClaims.map((c) => c.id),
      },
    };

    const snapshotHash = hashCanonical(core);
    return { snapshot: { ...core, createdAt: new Date().toISOString() }, snapshotHash };
  }
}
