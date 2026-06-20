/** Base envelope every persisted JSONB blob must carry. */
export interface JsonBlob {
  schemaVersion: number;
}

/** Registered JSONB schema keys (concrete schemas land in Phase 1). */
export type SchemaKey =
  | 'source-snapshot'
  | 'vacancy-normalized'
  | 'resume-parsed'
  | 'match-analysis'
  | 'document-content-resume'
  | 'document-content-cover'
  | 'document-content-cover-letter'
  | 'unverified-claims'
  | 'model-info'
  | 'ai-provider-data'
  | 'application-submission-snapshot'
  | 'job-payload'
  | 'job-result'
  | 'metadata';

export interface SchemaId {
  key: SchemaKey;
  version: number;
}
