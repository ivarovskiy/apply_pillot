import { z } from 'zod';

/**
 * Match-related enum stubs. The numeric score is NOT an enum — it is the
 * authoritative MatchResult.score column. These describe how a requirement
 * was matched (used by the deterministic matching engine in Phase 1).
 */
export const MatchMethod = z.enum(['EXACT', 'NORMALIZED', 'STRUCTURED_RULE', 'EMBEDDING', 'NONE']);
export type MatchMethod = z.infer<typeof MatchMethod>;
