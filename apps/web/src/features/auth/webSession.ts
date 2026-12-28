import axios, { type AxiosResponse } from 'axios'
import { create } from 'zustand'

export const apiOrigin = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '')

interface SessionResponse {
  accessToken: string
  expiresIn: number
  user: { id: string }
}

interface WebSession {
  ready: boolean
  accessToken: string | null
  expiresAt: number
  user: SessionResponse['user'] | null
}

export const useWebSession = create<WebSession>(() => ({
  ready: false,
  accessToken: null,
  expiresAt: 0,
  user: null,
}))

let initialization: Promise<void> | undefined

async function withSessionLock<T>(run: () => Promise<T>): Promise<T> {
  // 탭이 여러 개 열려 있어도 같은 refresh 쿠키가 동시에 사용되지 않게 한다.
  return navigator.locks ? navigator.locks.request('myplan-web-session', run) : run()
}

function requestSession(action: 'exchange' | 'refresh' | 'logout') {
  return axios.post<SessionResponse>(`${apiOrigin}/api/auth/${action}`, undefined, {
    withCredentials: true,
    validateStatus: () => true,
  })
}

async function updateSession(response: AxiosResponse<SessionResponse>): Promise<string | null> {
  if (response.status === 401) {
    clearSession()
    return null
  }
  if (response.status < 200 || response.status >= 300) throw new Error('로그인 상태를 확인하지 못했어요.')

  const session = response.data
  useWebSession.setState({
    ready: true,
    accessToken: session.accessToken,
    expiresAt: Date.now() + session.expiresIn * 1000,
    user: session.user,
  })
  return session.accessToken
}

function clearSession(): void {
  useWebSession.setState({ ready: true, accessToken: null, expiresAt: 0, user: null })
}

export function initializeWebSession(): Promise<void> {
  initialization ??= withSessionLock(async () => {
    if (window.location.hash === '#login=google') {
      const exchange = await requestSession('exchange')
      await updateSession(exchange)
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      if (exchange.status >= 200 && exchange.status < 300) return
    }

    // 새로고침으로 access token이 사라졌다면 쿠키로 새 토큰을 받아온다.
    await updateSession(await requestSession('refresh'))
  }).catch(error => {
    initialization = undefined
    clearSession()
    throw error
  })
  return initialization
}

export async function getAccessToken(): Promise<string | null> {
  await initializeWebSession()
  return withSessionLock(async () => {
    const { accessToken, expiresAt } = useWebSession.getState()
    if (!accessToken) return null
    if (expiresAt - Date.now() > 30_000) return accessToken
    return updateSession(await requestSession('refresh'))
  })
}

export async function logOutWebSession(): Promise<void> {
  await withSessionLock(async () => {
    const response = await requestSession('logout')
    if (response.status < 200 || response.status >= 300) throw new Error('로그아웃하지 못했어요.')
    clearSession()
  })
}
