import {
  Controller,
  ForbiddenException,
  Header,
  Headers,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common'
import { exchangeCookie, readSessionCookie, refreshCookie, sessionCookie } from './session.cookies'
import { SessionService } from './session.service'

interface CookieResponse {
  setHeader(name: string, value: string | string[]): void
}

function assertWebOrigin(origin: string | undefined): void {
  const frontend = new URL(process.env.FRONTEND_URL ?? 'http://localhost:3000')
  if (origin !== frontend.origin) throw new ForbiddenException('Invalid auth request origin')
}

@Controller('auth')
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  @Post('exchange')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async exchange(
    @Headers('origin') origin: string | undefined,
    @Headers('cookie') cookies: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    assertWebOrigin(origin)
    const code = readSessionCookie(cookies, exchangeCookie)
    if (!code) throw new UnauthorizedException('Missing login code')

    const session = await this.sessions.exchange(code)
    response.setHeader('Set-Cookie', [
      sessionCookie(exchangeCookie, '', 0),
      sessionCookie(refreshCookie, session.refreshToken, session.maxAge),
    ])
    return session.body
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Headers('origin') origin: string | undefined,
    @Headers('cookie') cookies: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    assertWebOrigin(origin)
    const token = readSessionCookie(cookies, refreshCookie)
    if (!token) throw new UnauthorizedException('Missing refresh token')

    const session = await this.sessions.refresh(token)
    response.setHeader('Set-Cookie', sessionCookie(refreshCookie, session.refreshToken, session.maxAge))
    return session.body
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Headers('origin') origin: string | undefined,
    @Headers('cookie') cookies: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    assertWebOrigin(origin)
    await this.sessions.logout(readSessionCookie(cookies, refreshCookie))
    response.setHeader('Set-Cookie', sessionCookie(refreshCookie, '', 0))
  }
}
