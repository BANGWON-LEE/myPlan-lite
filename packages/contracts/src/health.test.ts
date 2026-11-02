import { describe, expect, it } from 'vitest'
import { isHealthStatus } from './health'

describe('isHealthStatus', () => {
  it('accepts supported health statuses', () => {
    expect(isHealthStatus('ok')).toBe(true)
    expect(isHealthStatus('unavailable')).toBe(true)
  })

  it('rejects unknown health statuses', () => {
    expect(isHealthStatus('degraded')).toBe(false)
    expect(isHealthStatus(null)).toBe(false)
    expect(isHealthStatus(1)).toBe(false)
  })
})
