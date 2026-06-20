import type {
  MatchAnalysisV1,
  MatchRecommendation,
  MatchRecommendationPriority,
  MatchRecommendationType,
  MatchRequirementAnalysis,
  ParsedResumeContent,
  VacancyNormalizedV1,
  VacancyRequirementType,
} from '@applypilot/shared-types';

export const SCORING_VERSION = 'scoring@v1';
export const EMBEDDING_MODEL = 'none';

/** Locked scoring@v1 constants. KEYWORD_CAP is reserved for a future keyword sub-dimension. */
export const MATCH_SCORING = {
  K_MUST: 2,
  P_MISS: 0.6,
  GATE_FLOOR: 0.15,
  KEYWORD_CAP: 0.15,
  TAU_MET: 0.7,
} as const;

const STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'of',
  'to',
  'a',
  'an',
  'in',
  'on',
  'or',
  'as',
  'at',
  'by',
  'is',
  'are',
  'years',
  'year',
  'experience',
  'must',
  'have',
  'knowledge',
  'using',
]);

const REQUIREMENT_TYPES: VacancyRequirementType[] = [
  'SKILL',
  'EXPERIENCE',
  'EDUCATION',
  'CERTIFICATION',
  'LANGUAGE',
  'RESPONSIBILITY',
  'OTHER',
];

interface EvidenceUnit {
  id: string;
  tokens: Set<string>;
}

/** Lowercase, split on non-token characters; keep digits, +, #, . (so `c++`, `node.js` survive). */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length > 1);
}

function compact(parts: Array<string | null | undefined>): string {
  return parts.filter((p): p is string => Boolean(p)).join(' ');
}

/**
 * Identifiable evidence units drawn from the parsed resume. Each resume fact keeps
 * its own id; skills/experience/education/certifications get stable synthetic ids so
 * covered requirements can always point back to concrete evidence.
 */
export function buildEvidence(parsed: ParsedResumeContent): EvidenceUnit[] {
  const units: EvidenceUnit[] = [];
  for (const fact of parsed.facts) {
    units.push({ id: fact.id, tokens: new Set(tokenize(fact.text)) });
  }
  parsed.skills.forEach((skill, i) => {
    units.push({
      id: `skill-${i + 1}`,
      tokens: new Set(tokenize(compact([skill.name, skill.category, skill.level]))),
    });
  });
  parsed.experience.forEach((exp, i) => {
    units.push({
      id: `exp-${i + 1}`,
      tokens: new Set(tokenize(compact([exp.title, exp.company, ...exp.bullets]))),
    });
  });
  parsed.education.forEach((edu, i) => {
    units.push({
      id: `edu-${i + 1}`,
      tokens: new Set(tokenize(compact([edu.institution, edu.degree, edu.field]))),
    });
  });
  parsed.certifications.forEach((cert, i) => {
    units.push({
      id: `cert-${i + 1}`,
      tokens: new Set(tokenize(compact([cert.name, cert.issuer]))),
    });
  });
  return units.filter((u) => u.tokens.size > 0);
}

/** Matching tokens for a requirement: explicit keywords, else salient tokens from the text. */
function requirementKeywords(text: string, keywords: string[]): string[] {
  const explicit = keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (explicit.length > 0) return [...new Set(explicit)];
  return [...new Set(tokenize(text).filter((t) => !STOPWORDS.has(t)))];
}

function round(value: number, decimals = 4): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/**
 * Pure, deterministic resume→vacancy matcher. No AI, no embeddings, no network.
 * Coverage per requirement = fraction of its keywords found verbatim in resume evidence.
 */
export function analyzeMatch(
  parsed: ParsedResumeContent,
  normalized: VacancyNormalizedV1,
): { score: number; analysis: MatchAnalysisV1 } {
  const evidence = buildEvidence(parsed);
  const requirements: MatchRequirementAnalysis[] = [];
  // Effective keyword list per requirement (parallel to `requirements`), so
  // recommendations can report which keywords were missing without re-deriving them.
  const keywordsPerReq: string[][] = [];

  for (const req of normalized.requirements) {
    const keywords = requirementKeywords(req.text, req.keywords);
    const matchedKeywords: string[] = [];
    const evidenceIds = new Set<string>();

    for (const keyword of keywords) {
      const parts = tokenize(keyword);
      if (parts.length === 0) continue;
      let matched = false;
      for (const unit of evidence) {
        if (parts.every((p) => unit.tokens.has(p))) {
          evidenceIds.add(unit.id);
          matched = true;
        }
      }
      if (matched) matchedKeywords.push(keyword);
    }

    const coverage = keywords.length > 0 ? round(matchedKeywords.length / keywords.length) : 0;
    requirements.push({
      requirementId: req.id,
      requirementText: req.text,
      type: req.type,
      mustHave: req.mustHave,
      weight: req.weight,
      coverage,
      evidenceFactIds: [...evidenceIds].sort(),
      matchedKeywords: matchedKeywords.sort(),
    });
    keywordsPerReq.push(keywords);
  }

  // Weighted coverage C.
  let weightedSum = 0;
  let weightTotal = 0;
  for (const r of requirements) {
    const effectiveWeight = r.weight * (r.mustHave ? MATCH_SCORING.K_MUST : 1);
    weightedSum += effectiveWeight * r.coverage;
    weightTotal += effectiveWeight;
  }
  const C = weightTotal > 0 ? weightedSum / weightTotal : 0;

  // Must-have gate.
  const mustHaves = requirements.filter((r) => r.mustHave);
  const unmetMustHaves = mustHaves.filter((r) => r.coverage < MATCH_SCORING.TAU_MET).length;
  const gate =
    mustHaves.length === 0
      ? 1
      : Math.max(
          MATCH_SCORING.GATE_FLOOR,
          1 - MATCH_SCORING.P_MISS * (unmetMustHaves / mustHaves.length),
        );

  const score = Math.round(100 * C * gate);

  const covered = requirements
    .filter((r) => r.coverage > 0)
    .map((r) => ({
      requirementId: r.requirementId,
      evidenceFactIds: r.evidenceFactIds,
      strength: r.coverage,
    }));
  const missing = requirements
    .filter((r) => r.coverage === 0)
    .map((r) => ({ requirementId: r.requirementId, text: r.requirementText }));

  // Only types actually present in the vacancy get a sub-score (no zero-filling).
  const subScores: Record<string, number> = {};
  for (const type of REQUIREMENT_TYPES) {
    const ofType = requirements.filter((r) => r.type === type);
    if (ofType.length === 0) continue;
    const avg = ofType.reduce((sum, r) => sum + r.coverage, 0) / ofType.length;
    subScores[type.toLowerCase()] = round(avg);
  }

  const recommendations = buildRecommendations(requirements, keywordsPerReq);

  const analysis: MatchAnalysisV1 = {
    schemaVersion: 1,
    requirements,
    covered,
    missing,
    subScores,
    recommendations,
  };

  return { score, analysis };
}

const PRIORITY_RANK: Record<MatchRecommendationPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const TYPE_RANK: Record<MatchRecommendationType, number> = {
  ADD_EVIDENCE: 0,
  STRENGTHEN_EVIDENCE: 1,
  BUILD_PORTFOLIO_PROJECT: 2,
  LEARN_SKILL: 3,
  PREPARE_FOR_INTERVIEW: 4,
  OPTIONAL_IMPROVEMENT: 5,
  ASPIRATIONAL_ONLY: 6,
};

type RecCore = Omit<MatchRecommendation, 'id'>;
type Draft = { index: number; rec: RecCore };

/** Gap that needs real, verifiable evidence: build a project (skills/experience) or study (education/cert/language). */
function gapCoachingType(type: VacancyRequirementType): MatchRecommendationType {
  return type === 'EDUCATION' || type === 'CERTIFICATION' || type === 'LANGUAGE'
    ? 'LEARN_SKILL'
    : 'BUILD_PORTFOLIO_PROJECT';
}

function coachingText(type: MatchRecommendationType, requirementText: string): string {
  switch (type) {
    case 'BUILD_PORTFOLIO_PROJECT':
      return `Build a small portfolio project that uses "${requirementText}" to create real, verifiable evidence for this requirement.`;
    case 'LEARN_SKILL':
      return `Complete focused learning for "${requirementText}" (course or certification) and add it to your resume only once genuinely earned.`;
    case 'PREPARE_FOR_INTERVIEW':
      return `Prepare to discuss "${requirementText}" in interviews: study the fundamentals and answer honestly about your current level.`;
    default:
      return requirementText;
  }
}

/**
 * Deterministic, evidence-grounded recommendations. No external knowledge, no AI,
 * and never fabrication: every recommendation points back to one requirement and
 * either asks for the user's REAL evidence or coaches them toward creating it.
 *
 * Per requirement (coverage c, τ_met threshold):
 *  - c ≥ τ_met                  → none
 *  - 0 < c < τ_met (partial)    → STRENGTHEN_EVIDENCE (MEDIUM, NEEDS_USER_EVIDENCE)
 *  - c = 0 & must-have          → ADD_EVIDENCE (HIGH, NEEDS_USER_EVIDENCE)
 *                                 + gap coaching (MEDIUM, LEARNING_ONLY)
 *                                 + PREPARE_FOR_INTERVIEW (MEDIUM, LEARNING_ONLY)
 *  - c = 0 & optional           → gap coaching (LOW, LEARNING_ONLY)
 *                                 + OPTIONAL_IMPROVEMENT (LOW, NEEDS_USER_EVIDENCE)
 *
 * The engine never emits CAN_USE_IN_APPLICATION: it only describes gaps, so nothing
 * it produces is directly usable as a factual claim in a submitted document.
 * Sorted by priority → requirement order → type, so ids (rec-1, rec-2, …) are stable.
 */
export function buildRecommendations(
  requirements: MatchRequirementAnalysis[],
  keywordsPerReq: string[][],
): MatchRecommendation[] {
  const drafts: Draft[] = [];

  requirements.forEach((req, index) => {
    if (req.coverage >= MATCH_SCORING.TAU_MET) return;

    const keywords = keywordsPerReq[index] ?? [];
    const matched = new Set(req.matchedKeywords);
    const missingKeywords = keywords.filter((k) => !matched.has(k)).sort();
    const matchedKeywords = [...req.matchedKeywords].sort();
    const coveragePct = Math.round(req.coverage * 100);

    const push = (rec: Omit<RecCore, 'requirementId' | 'missingKeywords' | 'matchedKeywords'>) =>
      drafts.push({
        index,
        rec: { ...rec, requirementId: req.requirementId, missingKeywords, matchedKeywords },
      });

    if (req.coverage > 0) {
      // Partial coverage: real evidence exists — ask the user to strengthen it.
      push({
        type: 'STRENGTHEN_EVIDENCE',
        priority: 'MEDIUM',
        claimPolicy: 'NEEDS_USER_EVIDENCE',
        text: `Strengthen your existing evidence for "${req.requirementText}" (matched: ${
          matchedKeywords.join(', ') || '—'
        }; still missing: ${missingKeywords.join(', ') || '—'}).`,
        reason: `Only partial evidence was found (coverage ${coveragePct}%). Add more of your real experience; do not claim what you have not done.`,
      });
      return;
    }

    const coaching = gapCoachingType(req.type);

    if (req.mustHave) {
      // Missing must-have: high-priority ask for real evidence + a path to create it.
      push({
        type: 'ADD_EVIDENCE',
        priority: 'HIGH',
        claimPolicy: 'NEEDS_USER_EVIDENCE',
        text: `If you have real, hands-on experience with "${req.requirementText}", add specific evidence (a role, project, or measurable outcome). Do not claim experience you do not have.`,
        reason:
          'This is a must-have requirement and no matching evidence was found in your resume.',
      });
      push({
        type: coaching,
        priority: 'MEDIUM',
        claimPolicy: 'LEARNING_ONLY',
        text: coachingText(coaching, req.requirementText),
        reason:
          'You currently lack verifiable evidence for this must-have. This is coaching only and cannot be used as a resume claim until you have built real evidence.',
      });
      push({
        type: 'PREPARE_FOR_INTERVIEW',
        priority: 'MEDIUM',
        claimPolicy: 'LEARNING_ONLY',
        text: coachingText('PREPARE_FOR_INTERVIEW', req.requirementText),
        reason: 'Interview preparation only; not a resume claim.',
      });
      return;
    }

    // Optional, no evidence: low-priority coaching + an honest optional ask.
    push({
      type: coaching,
      priority: 'LOW',
      claimPolicy: 'LEARNING_ONLY',
      text: coachingText(coaching, req.requirementText),
      reason:
        'Optional requirement with no matching evidence. Coaching only; not usable as a resume claim until backed by real evidence.',
    });
    push({
      type: 'OPTIONAL_IMPROVEMENT',
      priority: 'LOW',
      claimPolicy: 'NEEDS_USER_EVIDENCE',
      text: `Optionally add your real evidence for "${req.requirementText}" to improve this match.`,
      reason: 'This optional requirement has no matching evidence in your resume.',
    });
  });

  drafts.sort(
    (a, b) =>
      PRIORITY_RANK[a.rec.priority] - PRIORITY_RANK[b.rec.priority] ||
      a.index - b.index ||
      TYPE_RANK[a.rec.type] - TYPE_RANK[b.rec.type],
  );

  return drafts.map((draft, i) => ({ id: `rec-${i + 1}`, ...draft.rec }));
}
