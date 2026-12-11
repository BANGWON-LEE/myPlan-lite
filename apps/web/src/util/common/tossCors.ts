import type { NextApiRequest, NextApiResponse } from 'next'

export function handleTossCors(
  req: NextApiRequest,
  res: NextApiResponse,
  method: 'GET' | 'POST',
) {
  const origin = req.headers?.origin
  const allowedOrigins = process.env.TOSS_WEBVIEW_ORIGINS?.split(',').map(value => value.trim()) ?? []
  res.setHeader('Vary', 'Origin')
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Methods', `${method}, OPTIONS`)
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }
  if (req.method !== 'OPTIONS') return false

  res.status(origin && allowedOrigins.includes(origin) ? 204 : 403).end()
  return true
}
