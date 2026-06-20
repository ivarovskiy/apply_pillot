export interface RawUsage {
  tokensIn: number;
  tokensOut: number;
}

/** Cost is integer micros (BigInt) to avoid aggregation overflow. */
export interface Usage extends RawUsage {
  costMicros: bigint;
  latencyMs: number;
}
