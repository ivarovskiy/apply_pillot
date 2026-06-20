/** Minimal HTTP shapes so the filter/controller don't depend on express types. */
export interface HttpResponseLike {
  status(code: number): HttpResponseLike;
  json(body: unknown): void;
}

export interface HttpRequestLike {
  method: string;
  url: string;
}
