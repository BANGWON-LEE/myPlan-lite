export const exchangeCookie = 'myplan_exchange'
export const refreshCookie = 'myplan_refresh'
const tokenPattern = /^[\w-]{43}$/

export function readSessionCookie(header: string | undefined, name: string): string | undefined {
  const prefix = `${name}=`
  const matchingCookies = header?.split(';').map(cookie => cookie.trim())
    .filter(cookie => cookie.startsWith(prefix))
  if (matchingCookies?.length !== 1) return undefined

  const value = matchingCookies[0].slice(prefix.length)
  return tokenPattern.test(value) ? value : undefined
}

export function sessionCookie(name: string, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${name}=${value}; Path=/api/auth; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`
}
