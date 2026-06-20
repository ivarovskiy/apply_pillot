/** Normalized client-side error carrying the backend ApiError envelope fields. */
export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}
