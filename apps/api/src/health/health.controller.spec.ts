import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { afterEach, describe, it } from 'vitest'
import { AppModule } from '../app.module'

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
})
