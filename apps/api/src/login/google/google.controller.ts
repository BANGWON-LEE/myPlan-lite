import { createHash, timingSafeEqual } from 'node:crypto'
import { BadRequestException, Controller, Get, Header, Headers, Query, Redirect, Res } from '@nestjs/common'
import { exchangeCookie, sessionCookie } from '../session/session.cookies'
import { exchangeLifetime, SessionService } from '../session/session.service'
import { GoogleService } from './google.service'

interface CookieResponse {
  setHeader(name: string, value: string | string[]): void
}

const stateCookie = 'google_oauth_state'
const statePattern = /^[\w-]{43}$/

function hashState(state: string): string {
  return createHash('sha256').update(state).digest('base64url')
}

function googleStateCookie(hash: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${stateCookie}=${hash}; Path=/api/auth/google/callback; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`
}

@Controller('auth/google')
export class GoogleController {
  constructor(
    private readonly googleService: GoogleService,
    private readonly sessions: SessionService,
  ) {}

  @Get('start')
  @Header('Cache-Control', 'no-store')
  @Redirect()
  start(@Res({ passthrough: true }) response: CookieResponse): { url: string } {
    // Google로 보낼 URL에는 새 state 원본을 담고, 브라우저 쿠키에는 비교에 쓸 해시를 저장한다.
    const { url, state } = this.googleService.start()
    response.setHeader('Set-Cookie', googleStateCookie(hashState(state), 600))

    // NestJS가 302 응답을 만들어 브라우저를 Google 인증 화면으로 이동시킨다.
    return { url }
  }

  @Get('callback')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Redirect()
  async callback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Headers('cookie') cookieHeader: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<{ url: string }> {
    const prefix = `${stateCookie}=`
    const savedHash = cookieHeader?.split(';').map(cookie => cookie.trim())
      .find(cookie => cookie.startsWith(prefix))?.slice(prefix.length)

    // 브라우저 쿠키를 만료시키고, Google이 돌려준 state의 해시로 시작 요청과 일치하는지 확인한다.
    const clearState = googleStateCookie('', 0)
    response.setHeader('Set-Cookie', clearState)
    if (
      typeof state !== 'string' || !statePattern.test(state) ||
      !savedHash || !statePattern.test(savedHash) ||
      !timingSafeEqual(Buffer.from(hashState(state)), Buffer.from(savedHash))
    ) {
      throw new BadRequestException('Invalid or expired Google login state')
    }

    if (error !== undefined || typeof code !== 'string' || !code.trim()) {
      throw new BadRequestException('Google login did not return an authorization code')
    }

    // 검증된 Google 계정 식별자로 기존 myPlan 사용자를 찾거나 첫 로그인 사용자를 만든다.
    const subject = await this.googleService.verifyAuthorizationCode(code)
    const userId = await this.googleService.findOrCreateUser(subject)

    // 일회용 교환 코드는 HttpOnly 쿠키로 전달하고 홈에는 교환을 시작할 표시만 붙인다.
    const exchangeCode = await this.sessions.createExchangeCode(userId)
    response.setHeader('Set-Cookie', [clearState, sessionCookie(exchangeCookie, exchangeCode, exchangeLifetime)])
    return { url: new URL('/#login=google', process.env.FRONTEND_URL ?? 'http://localhost:3000').href }
  }
}
