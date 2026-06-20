import { z } from 'zod';

/** Phase 1 job types (extended in P2/P3). Mirrors the DB JobType enum. */
export const JobType = z.enum([
  'PARSE_RESUME',
  'IMPORT_VACANCY',
  'EXTRACT_REQUIREMENTS',
  'ANALYZE_MATCH',
  'GENERATE_RESUME',
  'GENERATE_COVER_LETTER',
  'VERIFY_DOCUMENT',
  'RENDER_DOCUMENT',
]);
export type JobType = z.infer<typeof JobType>;

export const JobStatus = z.enum([
  'QUEUED',
  'ACTIVE',
  'COMPLETED',
  'FAILED',
  'RETRYING',
  'DEAD_LETTER',
]);
export type JobStatus = z.infer<typeof JobStatus>;
