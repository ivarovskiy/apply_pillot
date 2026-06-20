import type {
  MatchRecommendationClaimPolicy,
  MatchRecommendationPriority,
} from '@applypilot/shared-types';

/** Display-only score interpretation key (does not change the score itself). */
export function scoreLabelKey(score: number): 'strong' | 'good' | 'partial' | 'weak' {
  if (score >= 80) return 'strong';
  if (score >= 60) return 'good';
  if (score >= 40) return 'partial';
  return 'weak';
}

export const PRIORITY_RANK: Record<MatchRecommendationPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

/** Human label for a recommendation's claim policy — keeps non-application content clearly marked. */
export function claimPolicyLabel(policy: MatchRecommendationClaimPolicy): string {
  switch (policy) {
    case 'CAN_USE_IN_APPLICATION':
      return 'Application-safe claim';
    case 'NEEDS_USER_EVIDENCE':
      return 'Needs your evidence';
    case 'LEARNING_ONLY':
      return 'Learning / coaching only';
    case 'ASPIRATIONAL_ONLY':
      return 'Aspirational draft only';
  }
}
