/** Supplied by the calling domain service for tracking, quota and caching. */
export interface AiCallContext {
  userId?: string;
  refType?: string;
  refId?: string;
  idempotencyKey?: string;
  traceId: string;
}
