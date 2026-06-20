import { z } from 'zod';
import type { VacancyRequirementType } from '../vacancy/vacancy';

export const AnalyzeMatchSchema = z.object({
  vacancyId: z.string().uuid(),
  resumeId: z.string().uuid(),
});
export type AnalyzeMatchDto = z.infer<typeof AnalyzeMatchSchema>;

export interface MatchRequirementAnalysis {
  requirementId: string;
  requirementText: string;
  type: VacancyRequirementType;
  mustHave: boolean;
  weight: number;
  coverage: number;
  evidenceFactIds: string[];
  matchedKeywords: string[];
}

export interface MatchCovered {
  requirementId: string;
  evidenceFactIds: string[];
  strength: number;
}

export interface MatchMissing {
  requirementId: string;
  text: string;
}

export type MatchRecommendationType =
  | 'ADD_EVIDENCE'
  | 'STRENGTHEN_EVIDENCE'
  | 'LEARN_SKILL'
  | 'BUILD_PORTFOLIO_PROJECT'
  | 'PREPARE_FOR_INTERVIEW'
  | 'OPTIONAL_IMPROVEMENT'
  | 'ASPIRATIONAL_ONLY';
export type MatchRecommendationPriority = 'HIGH' | 'MEDIUM' | 'LOW';

/**
 * Whether the content a recommendation refers to may appear in a FINAL, submitted
 * application document. This is an anti-fabrication gate, not a styling hint:
 *
 *  - CAN_USE_IN_APPLICATION — backed by real, already-present evidence.
 *  - NEEDS_USER_EVIDENCE    — only usable once the user supplies real evidence.
 *  - LEARNING_ONLY          — coaching (learn/build/interview); never a resume claim.
 *  - ASPIRATIONAL_ONLY      — draft-only; hard-blocked from final documents.
 *
 * Only CAN_USE_IN_APPLICATION is application-usable as-is. The deterministic match
 * engine never emits CAN_USE_IN_APPLICATION recommendations (it only describes gaps).
 */
export type MatchRecommendationClaimPolicy =
  | 'CAN_USE_IN_APPLICATION'
  | 'NEEDS_USER_EVIDENCE'
  | 'LEARNING_ONLY'
  | 'ASPIRATIONAL_ONLY';

/** Single source of truth for the final-document gate. */
export function canUseClaimInApplication(policy: MatchRecommendationClaimPolicy): boolean {
  return policy === 'CAN_USE_IN_APPLICATION';
}

export interface MatchRecommendation {
  id: string;
  type: MatchRecommendationType;
  priority: MatchRecommendationPriority;
  claimPolicy: MatchRecommendationClaimPolicy;
  requirementId: string;
  text: string;
  reason: string;
  missingKeywords: string[];
  matchedKeywords: string[];
}

export interface MatchAnalysisV1 {
  schemaVersion: 1;
  requirements: MatchRequirementAnalysis[];
  covered: MatchCovered[];
  missing: MatchMissing[];
  // One entry per requirement type that appears in the vacancy (average coverage of
  // that type). Types absent from the vacancy are omitted, not zero-filled.
  subScores: Record<string, number>;
  recommendations: MatchRecommendation[];
}

export interface MatchResultDto {
  id: string;
  vacancyId: string;
  resumeId: string | null;
  score: number;
  scoringVersion: string;
  embeddingModel: string;
  isDegraded: boolean;
  degradedReason: string | null;
  analysis: MatchAnalysisV1;
  createdAt: string;
}
