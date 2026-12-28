import axios from 'axios'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('axios', () => ({ default: { post: vi.fn() } }))

afterEach(() => {
  vi.mocked(axios.post).mockReset()
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('exchanges login once, renews access near expiry and clears it on logout', async () => {
  const replaceState = vi.fn()
  const postSession = vi.mocked(axios.post)
    .mockResolvedValueOnce({ status: 200, data: { accessToken: 'first', expiresIn: 1, user: { id: 'user' } } })
    .mockResolvedValueOnce({ status: 200, data: { accessToken: 'rotated', expiresIn: 900, user: { id: 'user' } } })
    .mockResolvedValueOnce({ status: 204 })
  vi.stubGlobal('window', {
    location: { hash: '#login=google', pathname: '/', search: '' },
    history: { replaceState },
  })
  vi.stubGlobal('navigator', {})
  const session = await import('./webSession')

  await Promise.all([session.initializeWebSession(), session.initializeWebSession()])
  expect(postSession).toHaveBeenCalledTimes(1)
  expect(postSession).toHaveBeenNthCalledWith(1,
    expect.stringMatching(/\/api\/auth\/exchange$/), undefined, expect.objectContaining({ withCredentials: true }),
  )
  expect(replaceState).toHaveBeenCalledWith(undefined, '', '/')
  expect(await session.getAccessToken()).toBe('rotated')
  expect(postSession).toHaveBeenNthCalledWith(2,
    expect.stringMatching(/\/api\/auth\/refresh$/), undefined, expect.objectContaining({ withCredentials: true }),
  )
  await session.logOutWebSession()
  expect(session.useWebSession.getState()).toMatchObject({ accessToken: null, user: null })
})
