/** Stable API error envelope returned by the backend for all failures. */
export interface ApiErrorDetail {
  path: string;
  issue: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    status: number;
    details?: ApiErrorDetail[];
    traceId: string;
  };
}
