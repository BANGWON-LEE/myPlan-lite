import { describe, expect, it, vi } from 'vitest'
import { PrismaService } from '../database/prisma.service'
import { HealthService } from './health.service'

describe('HealthService', () => {
  it('returns ready when database query succeeds', async () => {
    const prisma = {
      $queryRawUnsafe: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as PrismaService
    const service = new HealthService(prisma)

    await expect(service.ready()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'ok' },
    })
  })

  it('returns unavailable when database query fails', async () => {
    const prisma = {
      $queryRawUnsafe: vi.fn().mockRejectedValue(new Error('offline')),
    } as unknown as PrismaService
    const service = new HealthService(prisma)

    await expect(service.ready()).resolves.toEqual({
      status: 'unavailable',
      checks: { database: 'unavailable' },
    })
  })
})
