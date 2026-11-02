export type HealthStatus = 'ok' | 'unavailable'

export interface LiveHealthResponse {
  status: 'ok'
  service: 'api'
}

export interface ReadyHealthResponse {
  status: HealthStatus
  checks: {
    database: HealthStatus
  }
}

export function isHealthStatus(value: unknown): value is HealthStatus {
  return value === 'ok' || value === 'unavailable'
}
