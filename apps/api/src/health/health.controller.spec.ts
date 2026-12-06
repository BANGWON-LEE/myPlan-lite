import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { afterEach, describe, it, vi } from 'vitest'
import { AppModule } from '../app.module'
import { PrismaService } from '../database/prisma.service'
import { HealthController } from './health.controller'
import { HealthService } from './health.service'

describe('HealthController', () => {
  let app: INestApplication | undefined

  afterEach(async () => {
    await app?.close()
  })

  it('returns api liveness', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleRef.createNestApplication()
    await app.init()

    await request(app.getHttpServer())
      .get('/health/live')
      .expect(200)
      .expect({ status: 'ok', service: 'api' })
  })

  it('returns readiness when the database is available', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: { $queryRawUnsafe: vi.fn().mockResolvedValue([{ '?column?': 1 }]) },
        },
      ],
    }).compile()

    app = moduleRef.createNestApplication()
    await app.init()

    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200)
      .expect({ status: 'ok', checks: { database: 'ok' } })
  })

  it('returns 503 readiness when the database is unavailable', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: { $queryRawUnsafe: vi.fn().mockRejectedValue(new Error('offline')) },
        },
      ],
    }).compile()

    app = moduleRef.createNestApplication()
    await app.init()

    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503)
      .expect({
        status: 'unavailable',
        checks: { database: 'unavailable' },
      })
  })
})
