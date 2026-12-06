import { createHash, randomBytes } from 'node:crypto'
import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import { SignJWT } from 'jose'
import { PrismaService } from '../../database/prisma.service'

export const exchangeLifetime = 60
const accessLifetime = 15 * 60
const refreshLifetime = 30 * 24 * 60 * 60

function randomToken(): string {
  return randomBytes(32).toString('base64url')
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async createExchangeCode(userId: string): Promise<string> {
    const code = randomToken()
    await this.prisma.authExchangeCode.create({
      data: { hash: hashToken(code), userId, expiresAt: new Date(Date.now() + exchangeLifetime * 1000) },
    })
    return code
  }

  async exchange(code: string) {
    const hash = hashToken(code)
    return this.prisma.$transaction(async transaction => {
      const pending = await transaction.authExchangeCode.findUnique({ where: { hash } })
      const consumed = await transaction.authExchangeCode.deleteMany({
        where: { hash, expiresAt: { gt: new Date() } },
      })
      if (!pending || consumed.count !== 1) throw new UnauthorizedException('Invalid login code')

      // 코드 소비와 세션 생성을 같은 트랜잭션에서 처리해 코드가 두 번 사용되는 것을 막는다.
      const refreshToken = randomToken()
      const session = await transaction.refreshSession.create({
        data: {
          tokenHash: hashToken(refreshToken),
          userId: pending.userId,
          expiresAt: new Date(Date.now() + refreshLifetime * 1000),
        },
      })
      return this.issueAccess(session, refreshToken)
    })
  }

  async refresh(token: string) {
    const tokenHash = hashToken(token)
    return this.prisma.$transaction(async transaction => {
      const session = await transaction.refreshSession.findUnique({ where: { tokenHash } })
      if (!session) throw new UnauthorizedException('Invalid refresh token')

      const refreshToken = randomToken()
      // 조건부 갱신으로 하나의 refresh token이 두 요청에서 동시에 사용되지 않게 한다.
      const rotated = await transaction.refreshSession.updateMany({
        where: { id: session.id, tokenHash, expiresAt: { gt: new Date() } },
        data: { tokenHash: hashToken(refreshToken) },
      })
      if (rotated.count !== 1) throw new UnauthorizedException('Invalid refresh token')
      return this.issueAccess(session, refreshToken)
    })
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.prisma.refreshSession.deleteMany({ where: { tokenHash: hashToken(token) } })
    }
  }

  private async issueAccess(
    session: { id: string; userId: string; expiresAt: Date },
    refreshToken: string,
  ) {
    const key = Buffer.from(process.env.AUTH_ACCESS_TOKEN_SECRET ?? '', 'base64url')
    if (key.length < 32) throw new ServiceUnavailableException('Auth signing key is not configured')

    const accessToken = await new SignJWT({ sid: session.id })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer('myplan-api')
      .setAudience('myplan')
      .setSubject(session.userId)
      .setJti(randomToken())
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) + accessLifetime)
      .sign(key)

    return {
      body: { accessToken, expiresIn: accessLifetime, user: { id: session.userId } },
      refreshToken,
      maxAge: Math.max(0, Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000)),
    }
  }
}
