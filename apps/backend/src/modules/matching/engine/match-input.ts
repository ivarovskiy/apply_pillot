import { hashCanonical } from '@applypilot/ai-contracts';
import type { ParsedResumeContent, VacancyNormalizedV1 } from '@applypilot/shared-types';
import { EMBEDDING_MODEL, SCORING_VERSION } from './match-engine';

export interface MatchInputParts {
  userId: string;
  resumeId: string;
  parsedContent: ParsedResumeContent;
  vacancyId: string;
  normalized: VacancyNormalizedV1;
}

/**
 * Deterministic identity of a match request. Same user + resume content + vacancy
 * content + scoring/embedding versions always hash to the same value, so repeat
 * analyses dedupe to a single MatchResult row (MatchResult.inputHash is unique).
 */
export function computeMatchInputHash(parts: MatchInputParts): string {
  return hashCanonical({
    userId: parts.userId,
    resumeId: parts.resumeId,
    resumeHash: hashCanonical(parts.parsedContent),
    vacancyId: parts.vacancyId,
    vacancyHash: hashCanonical(parts.normalized),
    scoringVersion: SCORING_VERSION,
    embeddingModel: EMBEDDING_MODEL,
  });
}
