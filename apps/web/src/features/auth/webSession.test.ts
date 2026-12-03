import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('exchanges login once, renews access near expiry and clears it on logout', async () => {
  const replaceState = vi.fn()
  const fetchSession = vi.fn()
    .mockResolvedValueOnce(Response.json({ accessToken: 'first', expiresIn: 1, user: { id: 'user' } }))
    .mockResolvedValueOnce(Response.json({ accessToken: 'rotated', expiresIn: 900, user: { id: 'user' } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal('window', {
    location: { hash: '#login=google', pathname: '/', search: '' },
    history: { replaceState },
  })
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('fetch', fetchSession)
  const session = await import('./webSession')

  await Promise.all([session.initializeWebSession(), session.initializeWebSession()])
  expect(fetchSession).toHaveBeenCalledTimes(1)
  expect(fetchSession).toHaveBeenNthCalledWith(1,
    expect.stringMatching(/\/api\/auth\/exchange$/), { method: 'POST', credentials: 'include' },
  )
  expect(replaceState).toHaveBeenCalledWith(undefined, '', '/')
  expect(await session.getAccessToken()).toBe('rotated')
  expect(fetchSession).toHaveBeenNthCalledWith(2,
    expect.stringMatching(/\/api\/auth\/refresh$/), { method: 'POST', credentials: 'include' },
  )
  await session.logOutWebSession()
  expect(session.useWebSession.getState()).toMatchObject({ accessToken: null, user: null })
})
