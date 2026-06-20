/** Backend health report returned by GET /api/v1/health. */
export interface HealthDto {
  status: 'ok' | 'degraded';
  db: 'ok' | 'down';
  redis: 'ok' | 'down';
  version: string;
}
