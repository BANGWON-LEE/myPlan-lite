import { Injectable } from '@nestjs/common'
import type { ReadyHealthResponse } from '@my-plan/contracts'
import { PrismaService } from '../database/prisma.service'

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async ready(): Promise<ReadyHealthResponse> {
    try {
      await this.prisma.$queryRawUnsafe('SELECT 1')

      return { status: 'ok', checks: { database: 'ok' } }
    } catch {
      return {
        status: 'unavailable',
        checks: { database: 'unavailable' },
      }
    }
  }
}
