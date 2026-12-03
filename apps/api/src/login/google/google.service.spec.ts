import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Prisma } from '@prisma/client'
import { LoginTicket, OAuth2Client } from 'google-auth-library'
import request from 'supertest'
import { afterEach, expect, it, vi } from 'vitest'
import { DatabaseModule } from '../../database/database.module'
import { PrismaService } from '../../database/prisma.service'
import { GoogleModule } from './google.module'
import { GoogleService } from './google.service'

let app: INestApplication | undefined

const upsertSocialAccount = vi.fn()
const findSocialAccount = vi.fn()
const prisma = {
  authExchangeCode: { create: vi.fn() },
  socialAccount: { upsert: upsertSocialAccount, findUniqueOrThrow: findSocialAccount },
}

function googleTestingModule() {
  return Test.createTestingModule({ imports: [DatabaseModule, GoogleModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
}

afterEach(async () => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  upsertSocialAccount.mockReset()
  findSocialAccount.mockReset()
  prisma.authExchangeCode.create.mockReset()
  await app?.close()
})

it('creates a Google authorization URL with a fresh state for each request', async () => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client')
  vi.stubEnv('GOOGLE_REDIRECT_URI', 'http://localhost:4000/api/auth/google/callback')

  const moduleRef = await googleTestingModule().compile()
  const service = moduleRef.get(GoogleService)
  const { url, state } = service.start()
  const redirect = new URL(url)

  expect(redirect.origin + redirect.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
  expect(Object.fromEntries(redirect.searchParams)).toEqual({
    client_id: 'test-client',
    redirect_uri: 'http://localhost:4000/api/auth/google/callback',
    response_type: 'code',
    scope: 'openid email profile',
    state,
  })
  expect(state).toMatch(/^[\w-]{43}$/)
  expect(service.start().state).not.toBe(state)
})

it('redirects the browser and sets the OAuth state cookie', async () => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client')
  vi.stubEnv('GOOGLE_REDIRECT_URI', 'http://localhost:4000/api/auth/google/callback')
  const moduleRef = await googleTestingModule().compile()
  app = moduleRef.createNestApplication()
  app.setGlobalPrefix('api')
  await app.init()

  await request(app.getHttpServer())
    .get('/api/auth/google/start')
    .expect(302)
    .expect('Cache-Control', 'no-store')
    .expect('Location', /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/)
    .expect('Set-Cookie', /google_oauth_state=.*; Max-Age=600; HttpOnly; SameSite=Lax/)
})

it('rejects a callback without a matching state and clears the state cookie', async () => {
  const moduleRef = await googleTestingModule().compile()
  app = moduleRef.createNestApplication()
  app.setGlobalPrefix('api')
  await app.init()

  await request(app.getHttpServer())
    .get('/api/auth/google/callback')
    .query({ code: 'test-code', state: 'invalid' })
    .expect(400)
    .expect('Set-Cookie', /google_oauth_state=; .*Max-Age=0/)
})

it('redirects to the web home after finding or creating the myPlan user', async () => {
  vi.stubEnv('FRONTEND_URL', 'http://localhost:3000')
  upsertSocialAccount.mockResolvedValue({ userId: 'myplan-user' })
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-secret')
  vi.stubEnv('GOOGLE_REDIRECT_URI', 'http://localhost:4000/api/auth/google/callback')
  const exchange = vi.spyOn(OAuth2Client.prototype, 'getToken').mockImplementation(async () => ({
    tokens: { id_token: 'test-id-token' },
    res: null,
  }))
  const ticket = new LoginTicket()
  vi.spyOn(ticket, 'getPayload').mockReturnValue({
    sub: 'google-user',
    iss: 'https://accounts.google.com',
    aud: 'test-client',
    iat: 1,
    exp: 2,
  })
  const verify = vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockImplementation(async () => ticket)
  const moduleRef = await googleTestingModule().compile()
  app = moduleRef.createNestApplication()
  app.setGlobalPrefix('api')
  await app.init()

  const start = await request(app.getHttpServer()).get('/api/auth/google/start').expect(302)
  const state = new URL(start.headers.location).searchParams.get('state')
  const cookie = start.get('Set-Cookie')?.[0]?.split(';')[0]
  expect(cookie).toBeDefined()

  await request(app.getHttpServer())
    .get('/api/auth/google/callback')
    .set('Cookie', cookie ?? '')
    .query({ state, code: 'test-code' })
    .expect(302)
    .expect('Location', 'http://localhost:3000/#login=google')
    .expect('Set-Cookie', /google_oauth_state=; .*Max-Age=0/)
    .expect('Set-Cookie', /myplan_exchange=[\w-]{43}; .*Max-Age=60; HttpOnly/)

  expect(prisma.authExchangeCode.create).toHaveBeenCalledWith({
    data: { hash: expect.stringMatching(/^[a-f0-9]{64}$/), userId: 'myplan-user', expiresAt: expect.any(Date) },
  })

  expect(upsertSocialAccount).toHaveBeenCalledWith({
    where: { provider_providerUserId: { provider: 'google', providerUserId: 'google-user' } },
    update: {},
    create: { provider: 'google', providerUserId: 'google-user', user: { create: {} } },
    select: { userId: true },
  })
  expect(exchange).toHaveBeenCalledWith('test-code')
  expect(verify).toHaveBeenCalledWith({ idToken: 'test-id-token', audience: 'test-client' })
})

it('reuses the saved user when a concurrent Google login creates the same account', async () => {
  upsertSocialAccount.mockRejectedValue(new Prisma.PrismaClientKnownRequestError(
    'Unique constraint violated',
    { code: 'P2002', clientVersion: 'test' },
  ))
  findSocialAccount.mockResolvedValue({ userId: 'existing-user' })
  const moduleRef = await googleTestingModule().compile()

  await expect(moduleRef.get(GoogleService).findOrCreateUser('google-user'))
    .resolves.toBe('existing-user')
  expect(findSocialAccount).toHaveBeenCalledWith({
    where: { provider_providerUserId: { provider: 'google', providerUserId: 'google-user' } },
    select: { userId: true },
  })
})
