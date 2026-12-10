import type { NextApiRequest, NextApiResponse } from 'next'
import { afterEach, expect, it, vi } from 'vitest'
import { handleTossCors } from './tossCors'

afterEach(() => vi.unstubAllEnvs())

it.each([
  ['https://my-plan.private-apps.tossmini.com', 204],
  ['https://unknown.example', 403],
])('responds to the walking API preflight from %s', (origin, status) => {
  vi.stubEnv('TOSS_WEBVIEW_ORIGINS', 'https://my-plan.apps.tossmini.com, https://my-plan.private-apps.tossmini.com')
  const req = { method: 'OPTIONS', headers: { origin } } as NextApiRequest
  const end = vi.fn()
  const setHeader = vi.fn()
  const sendStatus = vi.fn(() => ({ end }))
  const res = { setHeader, status: sendStatus } as unknown as NextApiResponse

  expect(handleTossCors(req, res, 'POST')).toBe(true)
  expect(sendStatus).toHaveBeenCalledWith(status)
  expect(end).toHaveBeenCalledOnce()
  if (status === 204) {
    expect(setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', origin)
    expect(setHeader).toHaveBeenCalledWith('Access-Control-Allow-Headers', 'Content-Type')
  } else {
    expect(setHeader).not.toHaveBeenCalledWith('Access-Control-Allow-Origin', expect.anything())
  }
})
