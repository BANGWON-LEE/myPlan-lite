import { randomBytes } from 'node:crypto'
import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { OAuth2Client } from 'google-auth-library'
import { PrismaService } from '../../database/prisma.service'

@Injectable()
export class GoogleService {
  private readonly oauthClient = new OAuth2Client()

  constructor(private readonly prisma: PrismaService) {}

  async findOrCreateUser(providerUserId: string): Promise<string> {
    const identity = { provider: 'google', providerUserId }
    const where = { provider_providerUserId: identity }
    const select = { userId: true } as const

    try {
      // 첫 로그인에서는 사용자와 Google 계정 연결을 한 번의 중첩 쓰기로 저장한다.
      const account = await this.prisma.socialAccount.upsert({
        where,
        update: {},
        create: { ...identity, user: { create: {} } },
        select,
      })
      return account.userId
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error
      }

      // 같은 Google 계정의 첫 로그인이 동시에 들어오면 먼저 저장된 연결을 읽는다.
      const account = await this.prisma.socialAccount.findUniqueOrThrow({
        where,
        select,
      })
      return account.userId
    }
  }

  private getConfig(): { clientId: string; redirectUri: string } {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim()
    if (!clientId || !redirectUri) {
      throw new ServiceUnavailableException('Google login is not configured')
    }

    return { clientId, redirectUri }
  }

  start(): { url: string; state: string } {
    const { clientId, redirectUri } = this.getConfig()
    const state = randomBytes(32).toString('base64url')
    const authorizationUrl = new URL(
      'https://accounts.google.com/o/oauth2/v2/auth',
    )
    authorizationUrl.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
    }).toString()

    return { url: authorizationUrl.toString(), state }
  }

  async verifyAuthorizationCode(code: string): Promise<string> {
    const { clientId, redirectUri } = this.getConfig()
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
    if (!clientSecret) {
      throw new ServiceUnavailableException('Google login is not configured')
    }

    try {
      // 시작 요청과 동일한 콜백 주소 및 서버의 Client Secret으로 코드를 교환한다.
      const exchangeClient = new OAuth2Client(
        clientId,
        clientSecret,
        redirectUri,
      )
      const { tokens } = await exchangeClient.getToken(code)
      if (tokens.id_token) {
        // Google 라이브러리가 서명, 발급자, 만료 시각과 토큰의 대상 앱을 검증한다.
        const ticket = await this.oauthClient.verifyIdToken({
          idToken: tokens.id_token,
          audience: clientId,
        })
        const subject = ticket.getPayload()?.sub
        if (subject) return subject
      }
    } catch {
      throw new BadGatewayException('Google authorization verification failed')
    }
    throw new BadGatewayException('Google authorization verification failed')
  }
}
